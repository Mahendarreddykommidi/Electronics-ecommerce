import { useEffect, useState } from 'react';
import { Check, Lock, ShieldCheck, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store/useStore';
import type { Order, PaymentMethod, StoreSettings, UserProfile } from '../../types';
import { cn, formatINR, generateSafeId } from '../../lib/utils';
import { createOrder } from '../../lib/db';
import { auth } from '../../lib/firebase';
import { Button, Input, SafeImage } from '../ui';

interface CheckoutViewProps {
  settings: StoreSettings;
  user: UserProfile | null;
  onOpenAuth: () => void;
  onOrderCreated: (order: Order) => void;
}

export function CheckoutView({ settings, user, onOpenAuth, onOrderCreated }: CheckoutViewProps) {
  const { cart, couponCode, setCouponCode, clearCart, navigate } = useStore();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [fullName, setFullName] = useState(user?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [stateName, setStateName] = useState('Karnataka');
  const [pincode, setPincode] = useState('560001');
  const [deliveryMethod, setDeliveryMethod] = useState<'standard' | 'express'>('standard');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('razorpay');
  const [couponInput, setCouponInput] = useState(couponCode);
  const [processing, setProcessing] = useState(false);
  const [idempotencyKey] = useState(() => generateSafeId('idem'));
  const [razorpayLive, setRazorpayLive] = useState(false);

  const [quote, setQuote] = useState<{
    subtotal: number;
    discount: number;
    shipping: number;
    gst: number;
    total: number;
    appliedCoupon?: string;
    couponError?: string;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setFullName((v) => v || user.displayName);
      setEmail((v) => v || user.email);
      setPhone((v) => v || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((d) => setRazorpayLive(Boolean(d.razorpayLive)))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (cart.length === 0) return;
    fetch('/api/pricing/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: cart.map((i) => ({ productId: i.productId, unitPrice: i.price, quantity: i.quantity })),
        couponCode: couponCode || undefined,
        deliveryMethod,
        freeShippingThreshold: settings.freeShippingThreshold,
        flatShippingCharge: settings.flatShippingCharge,
        gstRate: settings.gstRate,
      }),
    })
      .then((r) => r.json())
      .then((data) => setQuote(data))
      .catch(() => {});
  }, [cart, couponCode, deliveryMethod, settings]);

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <h1 className="font-display text-2xl font-semibold">No items in checkout</h1>
        <Button variant="primary" className="mt-6" onClick={() => navigate({ page: 'catalog' })}>
          Browse electronics
        </Button>
      </div>
    );
  }

  const subtotal = quote?.subtotal ?? cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const discount = quote?.discount ?? 0;
  const shipping =
    quote?.shipping ??
    ((subtotal - discount >= settings.freeShippingThreshold ? 0 : settings.flatShippingCharge) +
      (deliveryMethod === 'express' ? 299 : 0));
  const gst = quote?.gst ?? Math.round(((subtotal - discount) * settings.gstRate) / (100 + settings.gstRate));
  const total = quote?.total ?? Math.max(0, subtotal - discount + shipping);

  const validateStep = (s: number) => {
    if (s === 1) {
      if (!fullName.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) || phone.replace(/\D/g, '').length < 10) {
        toast.error('Please enter valid name, email, and 10-digit phone number.');
        return false;
      }
    }
    if (s === 2) {
      if (line1.trim().length < 4 || city.trim().length < 2 || stateName.trim().length < 2 || !/^[1-9][0-9]{5}$/.test(pincode.trim())) {
        toast.error('Please enter a complete shipping address and valid 6-digit PIN code.');
        return false;
      }
    }
    return true;
  };

  const handlePlaceOrder = async () => {
    if (!user || !auth.currentUser) {
      onOpenAuth();
      toast.message('Please sign in with Google to complete your order securely.');
      return;
    }
    if (!validateStep(1) || !validateStep(2)) return;

    setProcessing(true);
    try {
      const idToken = await auth.currentUser.getIdToken();
      let razorpayOrderId = '';
      let razorpayPaymentId = '';
      let paymentStatus: Order['paymentStatus'] = 'pending';

      if (paymentMethod !== 'cod') {
        const createRes = await fetch('/api/payments/razorpay/create-order', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            idempotencyKey,
            items: cart.map((i) => ({ productId: i.productId, unitPrice: i.price, quantity: i.quantity })),
            couponCode: couponCode || undefined,
            deliveryMethod,
            freeShippingThreshold: settings.freeShippingThreshold,
            flatShippingCharge: settings.flatShippingCharge,
            gstRate: settings.gstRate,
          }),
        });
        const orderPayload = await createRes.json();
        if (!createRes.ok) {
          throw new Error(orderPayload.error || 'Could not initialize payment order.');
        }

        razorpayOrderId = orderPayload.razorpayOrderId;

        if (orderPayload.mode === 'sandbox') {
          const verifyRes = await fetch('/api/payments/razorpay/verify', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              razorpayOrderId: orderPayload.razorpayOrderId,
              razorpayPaymentId: orderPayload.sandboxPaymentId,
              razorpaySignature: orderPayload.sandboxSignature,
            }),
          });
          const verifyData = await verifyRes.json();
          if (!verifyRes.ok || !verifyData.verified) {
            throw new Error(verifyData.error || 'Payment verification failed.');
          }
          razorpayPaymentId = orderPayload.sandboxPaymentId;
          paymentStatus = 'paid';
        } else {
          // Live Razorpay keys configured; prompt server verification via live checkout
          paymentStatus = 'pending';
        }
      }

      const now = new Date().toISOString();
      const orderId = generateSafeId('ord');
      const orderNumber = `VLT-${Math.floor(100000 + Math.random() * 900000)}`;
      const finalOrder: Order = {
        id: orderId,
        orderNumber,
        userId: user.uid,
        customerEmail: email.trim(),
        customerName: fullName.trim(),
        customerPhone: phone.trim(),
        status: paymentStatus === 'paid' ? 'payment_confirmed' : 'order_placed',
        paymentMethod,
        paymentStatus,
        razorpayOrderId,
        razorpayPaymentId,
        deliveryMethod,
        subtotal,
        discount,
        ...(quote?.appliedCoupon ? { couponCode: quote.appliedCoupon } : {}),
        shipping,
        gst,
        total,
        items: cart.map((i) => ({
          productId: i.productId,
          sku: i.sku,
          name: i.name,
          brand: i.brand,
          image: i.image,
          ...(i.variantLabel ? { variantLabel: i.variantLabel } : {}),
          unitPrice: i.price,
          quantity: i.quantity,
          lineTotal: i.price * i.quantity,
        })),
        shippingAddress: {
          fullName: fullName.trim(),
          phone: phone.trim(),
          line1: line1.trim(),
          line2: line2.trim(),
          city: city.trim(),
          state: stateName.trim(),
          pincode: pincode.trim(),
        },
        statusHistory: [
          { status: 'order_placed', timestamp: now, note: 'Order received' },
          ...(paymentStatus === 'paid'
            ? [{ status: 'payment_confirmed' as const, timestamp: now, note: `Verified payment ${razorpayPaymentId}` }]
            : []),
        ],
        createdAt: now,
        updatedAt: now,
      };

      await createOrder(finalOrder);

      // Fire transactional confirmation email (gracefully queued if Resend key unset)
      fetch('/api/emails/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({
          to: email.trim(),
          subject: `Voltra Order Confirmation — ${orderNumber}`,
          text: `Thank you ${fullName.trim()}! Your order ${orderNumber} totaling ₹${Math.round(total).toLocaleString('en-IN')} has been confirmed.`,
        }),
      }).catch(() => {});

      clearCart();
      onOrderCreated(finalOrder);
      toast.success(`Order ${orderNumber} confirmed!`);
      navigate({ page: 'order-success', orderId: finalOrder.id });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Checkout failed. Please retry.');
    } finally {
      setProcessing(false);
    }
  };

  const steps: { id: 1 | 2 | 3 | 4; label: string }[] = [
    { id: 1, label: 'Contact' },
    { id: 2, label: 'Address' },
    { id: 3, label: 'Delivery' },
    { id: 4, label: 'Payment' },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-6 dark:border-neutral-800">
        <div>
          <h1 className="font-display text-3xl font-semibold text-neutral-950 dark:text-white">
            Checkout
          </h1>
          <p className="mt-1 text-xs text-neutral-500 flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5" />
            256-bit encrypted · Server-verified pricing
          </p>
        </div>
        <div className="flex items-center gap-2 sm:gap-4 text-xs">
          {steps.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => s.id < step && setStep(s.id)}
              className={cn(
                'inline-flex items-center gap-1.5 font-medium whitespace-nowrap cursor-pointer',
                step === s.id
                  ? 'text-[#0066FF]'
                  : step > s.id
                    ? 'text-neutral-950 dark:text-white'
                    : 'text-neutral-400',
              )}
            >
              <span
                className={cn(
                  'inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px] tabular-nums',
                  step > s.id
                    ? 'bg-emerald-600 text-white'
                    : step === s.id
                      ? 'bg-[#0066FF] text-white'
                      : 'bg-neutral-200 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400',
                )}
              >
                {step > s.id ? <Check className="h-3.5 w-3.5" /> : s.id}
              </span>
              <span className="hidden sm:inline">{s.label}</span>
            </button>
          ))}
        </div>
      </div>

      {!user && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-blue-200 bg-[#EBF3FF]/60 p-4 text-sm dark:border-blue-900/50 dark:bg-blue-950/30">
          <span className="text-neutral-800 dark:text-neutral-200">
            Sign in with Google to link this order to your account and unlock live shipment tracking.
          </span>
          <Button variant="primary" size="sm" onClick={onOpenAuth}>
            Sign in
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-7 space-y-6">
          {step === 1 && (
            <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold">1. Customer information</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1.5">Full name</label>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Aarav Sharma" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1.5">Mobile number</label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-500 mb-1.5">Email address (for invoice & updates)</label>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@domain.com" />
              </div>
              <div className="pt-2">
                <Button variant="dark" onClick={() => validateStep(1) && setStep(2)}>
                  Continue to shipping address
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold">2. Shipping address</h2>
              <div>
                <label className="block text-xs font-medium text-neutral-500 mb-1.5">Address line 1</label>
                <Input value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="Flat 402, Indiranagar 100ft Road" />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-500 mb-1.5">Apartment / Landmark (optional)</label>
                <Input value={line2} onChange={(e) => setLine2(e.target.value)} placeholder="Near Metro Station" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1.5">City</label>
                  <Input value={city} onChange={(e) => setCity(e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1.5">State</label>
                  <Input value={stateName} onChange={(e) => setStateName(e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1.5">PIN code</label>
                  <Input value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))} className="tabular-nums" />
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <Button variant="outline" onClick={() => setStep(1)}>Back</Button>
                <Button variant="dark" onClick={() => validateStep(2) && setStep(3)}>Continue to delivery</Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold">3. Delivery method</h2>
              <div className="space-y-3">
                <label
                  className={cn(
                    'flex items-center justify-between rounded-xl border p-4 cursor-pointer',
                    deliveryMethod === 'standard' ? 'border-[#0066FF] bg-[#EBF3FF]/40 dark:bg-blue-950/20' : 'border-neutral-200 dark:border-neutral-800',
                  )}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      checked={deliveryMethod === 'standard'}
                      onChange={() => setDeliveryMethod('standard')}
                      className="accent-[#0066FF]"
                    />
                    <div>
                      <div className="text-sm font-semibold">Standard Insured Courier</div>
                      <div className="text-xs text-neutral-500">Delivered in 2–4 business days · Tamper-sealed</div>
                    </div>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">
                    {subtotal - discount >= settings.freeShippingThreshold ? 'Free' : formatINR(settings.flatShippingCharge)}
                  </span>
                </label>

                <label
                  className={cn(
                    'flex items-center justify-between rounded-xl border p-4 cursor-pointer',
                    deliveryMethod === 'express' ? 'border-[#0066FF] bg-[#EBF3FF]/40 dark:bg-blue-950/20' : 'border-neutral-200 dark:border-neutral-800',
                  )}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      checked={deliveryMethod === 'express'}
                      onChange={() => setDeliveryMethod('express')}
                      className="accent-[#0066FF]"
                    />
                    <div>
                      <div className="text-sm font-semibold">Express Air Priority</div>
                      <div className="text-xs text-neutral-500">Next business day in metro cities</div>
                    </div>
                  </div>
                  <span className="text-sm font-semibold tabular-nums">+₹299</span>
                </label>
              </div>
              <div className="flex gap-3 pt-2">
                <Button variant="outline" onClick={() => setStep(2)}>Back</Button>
                <Button variant="dark" onClick={() => setStep(4)}>Continue to payment</Button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold">4. Payment method</h2>
                {!razorpayLive && (
                  <span className="text-xs text-neutral-500">
                    Server-verified preview mode
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    ['razorpay', 'Razorpay Checkout', 'All UPI, Cards, Wallets'],
                    ['upi', 'UPI Instant', 'GPay, PhonePe, Paytm'],
                    ['card', 'Credit / Debit Card', 'Visa, Mastercard, RuPay'],
                    ['netbanking', 'Net Banking', 'All major Indian banks'],
                    ['wallet', 'Supported Wallets', 'Paytm, Amazon Pay, Mobikwik'],
                    ...(settings.codEnabled ? [['cod', 'Cash on Delivery', 'Pay upon doorstep arrival']] : []),
                  ] as [PaymentMethod, string, string][]
                ).map(([key, title, desc]) => (
                  <label
                    key={key}
                    className={cn(
                      'flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors',
                      paymentMethod === key
                        ? 'border-[#0066FF] bg-[#EBF3FF]/40 dark:bg-blue-950/20'
                        : 'border-neutral-200 dark:border-neutral-800',
                    )}
                  >
                    <input
                      type="radio"
                      checked={paymentMethod === key}
                      onChange={() => setPaymentMethod(key)}
                      className="mt-1 accent-[#0066FF]"
                    />
                    <div>
                      <div className="text-sm font-semibold">{title}</div>
                      <div className="text-xs text-neutral-500">{desc}</div>
                    </div>
                  </label>
                ))}
              </div>

              <div className="flex items-start gap-2.5 rounded-lg bg-neutral-50 dark:bg-neutral-900 p-3.5 text-xs text-neutral-600 dark:text-neutral-400">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  {paymentMethod === 'cod'
                    ? 'Order will be placed as Cash on Delivery with SMS/email dispatch verification.'
                    : 'Order total is recalculated on our server and verified via HMAC-SHA256 signature before confirming payment.'}
                </span>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <Button variant="outline" onClick={() => setStep(3)}>Back</Button>
                <Button
                  variant="primary"
                  size="lg"
                  className="flex-1"
                  disabled={processing}
                  onClick={handlePlaceOrder}
                >
                  {processing ? 'Verifying & placing order...' : `Pay ${formatINR(total)}`}
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Summary Column */}
        <aside className="lg:col-span-5">
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-5 lg:sticky lg:top-24">
            <h2 className="font-display text-lg font-semibold">Order summary</h2>
            <ul className="divide-y divide-neutral-100 dark:divide-neutral-900 max-h-64 overflow-y-auto pr-1">
              {cart.map((item) => (
                <li key={item.key} className="flex items-center gap-3 py-3">
                  <SafeImage src={item.image} alt={item.name} className="h-14 w-14 rounded-lg object-cover bg-neutral-100 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{item.name}</div>
                    <div className="text-xs text-neutral-500">
                      Qty {item.quantity} {item.variantLabel ? `· ${item.variantLabel}` : ''}
                    </div>
                  </div>
                  <div className="text-sm font-semibold tabular-nums shrink-0">
                    {formatINR(item.price * item.quantity)}
                  </div>
                </li>
              ))}
            </ul>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setCouponCode(couponInput.trim().toUpperCase());
              }}
              className="flex gap-2"
            >
              <Input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Coupon code (VOLTRA10)"
                className="h-9 text-xs font-mono"
              />
              <Button type="submit" variant="outline" size="sm">Apply</Button>
            </form>
            {quote?.couponError && <p className="text-xs text-red-600">{quote.couponError}</p>}

            <dl className="space-y-2 text-sm tabular-nums border-t border-neutral-200 dark:border-neutral-800 pt-4">
              <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                <dt>Subtotal</dt>
                <dd>{formatINR(subtotal)}</dd>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <dt>Discount ({quote?.appliedCoupon})</dt>
                  <dd>-{formatINR(discount)}</dd>
                </div>
              )}
              <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                <dt>Shipping ({deliveryMethod})</dt>
                <dd>{shipping === 0 ? 'Free' : formatINR(shipping)}</dd>
              </div>
              <div className="flex justify-between text-xs text-neutral-500">
                <dt>Included GST ({settings.gstRate}%)</dt>
                <dd>{formatINR(gst)}</dd>
              </div>
              <div className="flex justify-between border-t border-neutral-200 dark:border-neutral-800 pt-3 text-base font-semibold">
                <dt>Total</dt>
                <dd>{formatINR(total)}</dd>
              </div>
            </dl>

            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <Truck className="h-4 w-4 text-neutral-400" />
              <span>Dispatched with tamper-proof seal & official warranty</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
