import { useState } from 'react';
import { ChevronDown, Mail, MessageCircle, Phone } from 'lucide-react';
import { toast } from 'sonner';
import type { AppRoute, StoreSettings } from '../../types';
import { cn } from '../../lib/utils';
import { Button, Input, Textarea } from '../ui';

const FAQS = [
  {
    q: 'Are all products covered by official brand warranty in India?',
    a: 'Yes. Every smartphone, laptop, console, tablet, and wearable shipped by Voltra carries a valid GST tax invoice and official manufacturer warranty honored at authorized service centers nationwide.',
  },
  {
    q: 'How fast is shipping and is Cash on Delivery available?',
    a: 'Orders placed before 2:00 PM IST dispatch the same business day. Metro cities (Mumbai, Bengaluru, Delhi NCR, Hyderabad, Pune, Chennai) typically arrive in 1–2 business days. Cash on Delivery is available on eligible PIN codes.',
  },
  {
    q: 'What is your return and replacement policy?',
    a: 'If a product arrives damaged, dead on arrival, or with a verified manufacturing defect, you can initiate a replacement or refund request within 10 days of delivery from your Account Dashboard.',
  },
  {
    q: 'Is Razorpay payment secure?',
    a: 'Yes. Payment orders are calculated server-side and verified with cryptographic HMAC-SHA256 signatures. We support UPI, credit/debit cards, net banking, and leading wallets.',
  },
];

export function SupportView({
  section = 'about',
  settings,
}: {
  section?: Extract<AppRoute, { page: 'support' }>['section'];
  settings: StoreSettings;
}) {
  const [tab, setTab] = useState(section);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const tabs: { id: NonNullable<typeof section>; label: string }[] = [
    { id: 'about', label: 'About Us' },
    { id: 'contact', label: 'Contact' },
    { id: 'faq', label: 'FAQ' },
    { id: 'shipping', label: 'Shipping' },
    { id: 'returns', label: 'Returns' },
    { id: 'privacy', label: 'Privacy' },
    { id: 'terms', label: 'Terms' },
  ];

  const handleContact = (e: React.FormEvent) => {
    e.preventDefault();
    toast.success('Support message received. Our team responds within 4 business hours.');
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap gap-2 pb-8 border-b border-neutral-200 dark:border-neutral-800">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              'rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer',
              tab === t.id
                ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-10 prose dark:prose-invert max-w-none space-y-5 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
        {tab === 'about' && (
          <>
            <h1 className="font-display text-3xl font-semibold text-neutral-950 dark:text-white">
              About {settings.storeName || 'Voltra'}
            </h1>
            <p>
              Voltra is built for discerning technology buyers across India who value genuine hardware, transparent INR pricing, and dependable after-sales support without marketplace clutter.
            </p>
            <p>
              We partner directly with authorized distribution networks for Apple, Samsung, Sony, Dell, HP, Lenovo, ASUS, OnePlus, JBL, and Logitech. Every shipment is tamper-sealed, insured in transit, and accompanied by a downloadable GST invoice.
            </p>
          </>
        )}

        {tab === 'contact' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-10">
            <div className="space-y-5">
              <h1 className="font-display text-3xl font-semibold text-neutral-950 dark:text-white">
                Contact support
              </h1>
              <p>Reach our hardware specialists Monday through Sunday, 9:00 AM – 9:00 PM IST.</p>
              <div className="space-y-3 text-sm">
                <div className="flex items-center gap-3">
                  <Mail className="h-4 w-4 text-[#0066FF]" />
                  <span>{settings.supportEmail}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Phone className="h-4 w-4 text-[#0066FF]" />
                  <span className="tabular-nums">{settings.supportPhone}</span>
                </div>
                <a
                  href={`https://wa.me/${(settings.whatsappNumber || '919820012345').replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-3 text-[#0066FF] hover:underline"
                >
                  <MessageCircle className="h-4 w-4" />
                  Chat on WhatsApp
                </a>
              </div>
            </div>

            <form onSubmit={handleContact} className="space-y-4">
              <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" />
              <Input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email address" />
              <Textarea required value={message} onChange={(e) => setMessage(e.target.value)} placeholder="How can we help with your order or product?" />
              <Button type="submit" variant="primary">Send message</Button>
            </form>
          </div>
        )}

        {tab === 'faq' && (
          <div className="space-y-4">
            <h1 className="font-display text-3xl font-semibold text-neutral-950 dark:text-white mb-6">
              Frequently asked questions
            </h1>
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800 border-y border-neutral-200 dark:border-neutral-800">
              {FAQS.map((item, i) => (
                <div key={i}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="flex w-full items-center justify-between gap-4 py-4 text-left font-medium text-neutral-950 dark:text-white cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown className={cn('h-4 w-4 shrink-0 transition-transform', openFaq === i && 'rotate-180')} />
                  </button>
                  {openFaq === i && (
                    <p className="pb-4 text-sm text-neutral-600 dark:text-neutral-400">{item.a}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === 'shipping' && (
          <>
            <h1 className="font-display text-3xl font-semibold text-neutral-950 dark:text-white">Shipping Policy</h1>
            <p>Orders above ₹{settings.freeShippingThreshold.toLocaleString('en-IN')} ship free nationwide via insured air courier. Standard flat shipping below that threshold is ₹{settings.flatShippingCharge}. Express next-day metro shipping is available at checkout for ₹299.</p>
          </>
        )}

        {tab === 'returns' && (
          <>
            <h1 className="font-display text-3xl font-semibold text-neutral-950 dark:text-white">Return & Refund Policy</h1>
            <p>Damaged, incorrect, or defective electronics qualify for replacement or refund within {settings.returnWindowDays} days of delivery. Approved refunds return to your original payment method within 3–5 business days.</p>
          </>
        )}

        {tab === 'privacy' && (
          <>
            <h1 className="font-display text-3xl font-semibold text-neutral-950 dark:text-white">Privacy Policy</h1>
            <p>We collect only the contact, address, and order details necessary to fulfill purchases, generate GST invoices, and notify you of shipment updates. Customer PII is strictly scoped to your authenticated account.</p>
          </>
        )}

        {tab === 'terms' && (
          <>
            <h1 className="font-display text-3xl font-semibold text-neutral-950 dark:text-white">Terms & Conditions</h1>
            <p>All prices are listed in Indian Rupees (INR) inclusive of applicable GST unless noted otherwise. Pricing, coupon eligibility, and payment signatures are validated server-side before order confirmation.</p>
          </>
        )}
      </div>
    </div>
  );
}
