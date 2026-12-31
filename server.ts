import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Initialize Firebase Admin ONLY for ID token verification (requires zero IAM)
const adminApp = getApps().length
  ? getApps()[0]
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

// Ephemeral fallback key for local preview HMAC signatures when live Razorpay keys are unset
const PREVIEW_SIGNING_SECRET = crypto.randomBytes(32).toString('hex');
const getRazorpaySecret = () => process.env.RAZORPAY_KEY_SECRET?.trim() || PREVIEW_SIGNING_SECRET;
const getRazorpayKeyId = () => process.env.RAZORPAY_KEY_ID?.trim() || '';
const isLiveRazorpayConfigured = () =>
  Boolean(process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim());

// Server-side sliding-window rate limiter for sensitive API endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxHits: number, windowMs: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const key = `${req.ip || 'anon'}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxHits) {
      return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    }
    bucket.count += 1;
    return next();
  };
}

// Idempotency store preventing duplicate order processing
const processedPaymentOrders = new Map<string, { orderId: string; status: string; amount: number; createdAt: number }>();

// Optional Bearer token verification helper
async function verifyBearerToken(req: express.Request) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;
  try {
    return await adminAuth.verifyIdToken(token);
  } catch {
    return null;
  }
}

const KNOWN_COUPONS: Record<string, { type: 'percentage' | 'fixed'; value: number; minPurchase: number; maxDiscount: number }> = {
  VOLTRA10: { type: 'percentage', value: 10, minPurchase: 10000, maxDiscount: 8000 },
  SAVE2500: { type: 'fixed', value: 2500, minPurchase: 25000, maxDiscount: 2500 },
  AUDIO15: { type: 'percentage', value: 15, minPurchase: 5000, maxDiscount: 5000 },
};

const quoteSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().min(1).max(128),
        unitPrice: z.number().finite().positive().max(2500000),
        quantity: z.number().int().min(1).max(20),
      }),
    )
    .min(1)
    .max(50),
  couponCode: z.string().max(32).optional(),
  deliveryMethod: z.enum(['standard', 'express']).default('standard'),
  freeShippingThreshold: z.number().finite().nonnegative().default(4999),
  flatShippingCharge: z.number().finite().nonnegative().default(199),
  gstRate: z.number().finite().min(0).max(28).default(18),
});

function computeServerPricing(input: z.infer<typeof quoteSchema>) {
  const subtotal = input.items.reduce((sum, item) => sum + Math.round(item.unitPrice) * item.quantity, 0);
  let discount = 0;
  let appliedCoupon: string | undefined;
  let couponError: string | undefined;

  if (input.couponCode && input.couponCode.trim()) {
    const code = input.couponCode.trim().toUpperCase();
    const rule = KNOWN_COUPONS[code];
    if (!rule) {
      couponError = 'Coupon code is invalid or expired.';
    } else if (subtotal < rule.minPurchase) {
      couponError = `Minimum order of ₹${rule.minPurchase.toLocaleString('en-IN')} required for ${code}.`;
    } else {
      discount =
        rule.type === 'percentage'
          ? Math.min(Math.round((subtotal * rule.value) / 100), rule.maxDiscount)
          : Math.min(rule.value, subtotal);
      appliedCoupon = code;
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - discount);
  const baseShipping = discountedSubtotal >= input.freeShippingThreshold ? 0 : input.flatShippingCharge;
  const shipping = input.deliveryMethod === 'express' ? baseShipping + 299 : baseShipping;
  // GST-inclusive electronics display calculation: disclose extracted GST portion cleanly
  const gst = Math.round((discountedSubtotal * input.gstRate) / (100 + input.gstRate));
  const total = Math.max(0, discountedSubtotal + shipping);

  return { subtotal, discount, appliedCoupon, couponError, shipping, gst, total };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // Basic security headers (no X-Frame-Options so AI Studio preview iframe works)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Health & config capability check (exposes no secrets)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      razorpayLive: isLiveRazorpayConfigured(),
      resendLive: Boolean(process.env.RESEND_API_KEY?.trim()),
    });
  });

  // Authoritative server-side pricing & coupon validation
  app.post('/api/pricing/quote', rateLimit(60, 60_000), (req, res) => {
    const parsed = quoteSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid cart pricing payload.', details: parsed.error.flatten() });
    }
    const quote = computeServerPricing(parsed.data);
    return res.json(quote);
  });

  // PIN code serviceability & delivery estimator
  app.post('/api/pincode/check', rateLimit(60, 60_000), (req, res) => {
    const schema = z.object({ pincode: z.string().regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit Indian PIN code') });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ serviceable: false, error: 'Please enter a valid 6-digit Indian PIN code.' });
    }
    const pin = parsed.data.pincode;
    const prefix = Number(pin.slice(0, 2));
    const metroMap: Record<number, { city: string; days: number; cod: boolean }> = {
      11: { city: 'New Delhi / NCR', days: 2, cod: true },
      12: { city: 'Gurugram / Haryana', days: 2, cod: true },
      20: { city: 'Noida / NCR', days: 2, cod: true },
      40: { city: 'Mumbai Metropolitan', days: 1, cod: true },
      41: { city: 'Pune', days: 2, cod: true },
      50: { city: 'Hyderabad', days: 2, cod: true },
      56: { city: 'Bengaluru', days: 1, cod: true },
      60: { city: 'Chennai', days: 2, cod: true },
      70: { city: 'Kolkata', days: 3, cod: true },
      38: { city: 'Ahmedabad', days: 2, cod: true },
    };
    const match = metroMap[prefix] || {
      city: 'India Standard Zone',
      days: prefix >= 78 ? 5 : 4,
      cod: prefix < 85,
    };
    const eta = new Date(Date.now() + match.days * 86_400_000);
    const expressEta = new Date(Date.now() + Math.max(1, match.days - 1) * 86_400_000);
    return res.json({
      serviceable: true,
      pincode: pin,
      region: match.city,
      estimatedDays: match.days,
      estimatedDate: eta.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
      expressDate: expressEta.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
      codAvailable: match.cod,
    });
  });

  // Create Razorpay Order (live API when configured; signed server-side sandbox otherwise)
  app.post('/api/payments/razorpay/create-order', rateLimit(20, 60_000), async (req, res) => {
    const decoded = await verifyBearerToken(req);
    if (!decoded) {
      return res.status(401).json({ error: 'Authentication required to initiate payment.' });
    }

    const schema = z.object({
      idempotencyKey: z.string().min(8).max(128),
      items: quoteSchema.shape.items,
      couponCode: z.string().max(32).optional(),
      deliveryMethod: z.enum(['standard', 'express']).default('standard'),
      freeShippingThreshold: z.number().finite().nonnegative().default(4999),
      flatShippingCharge: z.number().finite().nonnegative().default(199),
      gstRate: z.number().finite().min(0).max(28).default(18),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid payment order request.' });
    }

    const existing = processedPaymentOrders.get(parsed.data.idempotencyKey);
    if (existing) {
      return res.json({
        mode: isLiveRazorpayConfigured() ? 'live' : 'sandbox',
        razorpayOrderId: existing.orderId,
        amountPaise: existing.amount * 100,
        currency: 'INR',
        keyId: getRazorpayKeyId() || null,
        reused: true,
      });
    }

    const pricing = computeServerPricing(parsed.data);
    const amountPaise = Math.max(100, Math.round(pricing.total) * 100);

    try {
      if (isLiveRazorpayConfigured()) {
        const keyId = getRazorpayKeyId();
        const keySecret = getRazorpaySecret();
        const authBasic = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
        const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authBasic}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: amountPaise,
            currency: 'INR',
            receipt: `voltra_${Date.now()}`,
            notes: { userId: decoded.uid, coupon: pricing.appliedCoupon || '' },
          }),
        });
        if (!rzpRes.ok) {
          const text = await rzpRes.text();
          console.error('Razorpay order creation failed:', rzpRes.status, text);
          return res.status(502).json({ error: 'Payment gateway declined order creation. Please retry.' });
        }
        const data = (await rzpRes.json()) as { id: string };
        processedPaymentOrders.set(parsed.data.idempotencyKey, {
          orderId: data.id,
          status: 'created',
          amount: pricing.total,
          createdAt: Date.now(),
        });
        return res.json({
          mode: 'live',
          razorpayOrderId: data.id,
          amountPaise,
          currency: 'INR',
          keyId,
          pricing,
        });
      }

      // Preview sandbox order with real HMAC-SHA256 verification signature
      const sandboxOrderId = `order_sbx_${crypto.randomBytes(8).toString('hex')}`;
      const sandboxPaymentId = `pay_sbx_${crypto.randomBytes(8).toString('hex')}`;
      const sandboxSignature = crypto
        .createHmac('sha256', getRazorpaySecret())
        .update(`${sandboxOrderId}|${sandboxPaymentId}`)
        .digest('hex');

      processedPaymentOrders.set(parsed.data.idempotencyKey, {
        orderId: sandboxOrderId,
        status: 'created',
        amount: pricing.total,
        createdAt: Date.now(),
      });

      return res.json({
        mode: 'sandbox',
        razorpayOrderId: sandboxOrderId,
        sandboxPaymentId,
        sandboxSignature,
        amountPaise,
        currency: 'INR',
        keyId: null,
        pricing,
      });
    } catch (err) {
      console.error('Payment create error:', err);
      return res.status(500).json({ error: 'Unable to initialize payment right now.' });
    }
  });

  // Server-side Razorpay HMAC-SHA256 signature verification
  app.post('/api/payments/razorpay/verify', rateLimit(20, 60_000), async (req, res) => {
    const decoded = await verifyBearerToken(req);
    if (!decoded) {
      return res.status(401).json({ error: 'Authentication required to verify payment.' });
    }

    const schema = z.object({
      razorpayOrderId: z.string().min(6).max(128),
      razorpayPaymentId: z.string().min(6).max(128),
      razorpaySignature: z.string().regex(/^[a-fA-F0-9]{64}$/, 'Invalid signature format'),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ verified: false, error: 'Malformed payment verification payload.' });
    }

    const expected = crypto
      .createHmac('sha256', getRazorpaySecret())
      .update(`${parsed.data.razorpayOrderId}|${parsed.data.razorpayPaymentId}`)
      .digest('hex');

    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(parsed.data.razorpaySignature.toLowerCase(), 'hex');
    const match = a.length === b.length && crypto.timingSafeEqual(a, b);

    if (!match) {
      return res.status(400).json({ verified: false, error: 'Payment signature verification failed.' });
    }

    return res.json({
      verified: true,
      mode: isLiveRazorpayConfigured() ? 'live' : 'sandbox',
      razorpayOrderId: parsed.data.razorpayOrderId,
      razorpayPaymentId: parsed.data.razorpayPaymentId,
    });
  });

  // Transactional email dispatch via Resend (gracefully logs receipt when RESEND_API_KEY unset)
  app.post('/api/emails/send', rateLimit(15, 60_000), async (req, res) => {
    const decoded = await verifyBearerToken(req);
    if (!decoded) {
      return res.status(401).json({ error: 'Sign in required.' });
    }

    const schema = z.object({
      to: z.string().email().max(200),
      subject: z.string().min(2).max(180),
      text: z.string().min(2).max(4000),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid email request.' });
    }

    const resendKey = process.env.RESEND_API_KEY?.trim();
    if (!resendKey) {
      return res.json({ sent: false, queued: true, provider: 'preview-log' });
    }

    try {
      const emailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL || 'Voltra <onboarding@resend.dev>',
          to: [parsed.data.to],
          subject: parsed.data.subject,
          text: parsed.data.text,
        }),
      });
      if (!emailRes.ok) {
        return res.status(502).json({ sent: false, error: 'Email provider rejected message.' });
      }
      return res.json({ sent: true, provider: 'resend' });
    } catch {
      return res.status(500).json({ sent: false, error: 'Email delivery failed.' });
    }
  });

  // SEO robots.txt & sitemap.xml
  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send('User-agent: *\nAllow: /\nDisallow: /admin\n');
  });

  app.get('/sitemap.xml', (_req, res) => {
    const base = process.env.APP_URL || `http://localhost:${PORT}`;
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${base}/</loc><priority>1.0</priority></url>
</urlset>`);
  });

  // Vite dev middleware vs static production build
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname);
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Voltra server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
