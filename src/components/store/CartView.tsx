import { useEffect, useState } from 'react';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store/useStore';
import type { StoreSettings } from '../../types';
import { formatINR } from '../../lib/utils';
import { Button, Input, SafeImage } from '../ui';

export function CartView({ settings }: { settings: StoreSettings }) {
  const { cart, updateCartQty, removeFromCart, clearCart, couponCode, setCouponCode, navigate } = useStore();
  const [couponDraft, setCouponDraft] = useState(couponCode);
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
    if (cart.length === 0) {
      setQuote(null);
      return;
    }
    const ctrl = new AbortController();
    fetch('/api/pricing/quote', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        items: cart.map((i) => ({ productId: i.productId, unitPrice: i.price, quantity: i.quantity })),
        couponCode: couponCode || undefined,
        deliveryMethod: 'standard',
        freeShippingThreshold: settings.freeShippingThreshold,
        flatShippingCharge: settings.flatShippingCharge,
        gstRate: settings.gstRate,
      }),
    })
      .then((r) => r.json())
      .then((data) => setQuote(data))
      .catch(() => {});
    return () => ctrl.abort();
  }, [cart, couponCode, settings]);

  const subtotal = quote?.subtotal ?? cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const discount = quote?.discount ?? 0;
  const shipping = quote?.shipping ?? (subtotal - discount >= settings.freeShippingThreshold ? 0 : settings.flatShippingCharge);
  const total = quote?.total ?? Math.max(0, subtotal - discount + shipping);

  if (cart.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24 text-center">
        <ShoppingBag className="mx-auto h-12 w-12 text-neutral-300 dark:text-neutral-700 mb-5" />
        <h1 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
          Your shopping bag is empty
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          Explore our latest smartphones, ultrabooks, consoles, and audio gear.
        </p>
        <Button variant="primary" size="lg" className="mt-8" onClick={() => navigate({ page: 'catalog' })}>
          Continue shopping
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex items-end justify-between pb-6 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <h1 className="font-display text-3xl font-semibold text-neutral-950 dark:text-white">
            Shopping bag
          </h1>
          <p className="mt-1 text-sm text-neutral-500 tabular-nums">
            {cart.reduce((s, i) => s + i.quantity, 0)} item(s) ready for checkout
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            clearCart();
            toast.message('Shopping bag cleared');
          }}
          className="text-xs font-medium text-neutral-500 hover:text-red-600 cursor-pointer"
        >
          Clear bag
        </button>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-8 divide-y divide-neutral-200 dark:divide-neutral-800">
          {cart.map((item) => (
            <div key={item.key} className="py-6 flex gap-5">
              <SafeImage
                src={item.image}
                alt={item.name}
                className="h-24 w-28 sm:h-28 sm:w-32 rounded-xl object-cover bg-neutral-100 dark:bg-neutral-900 shrink-0 cursor-pointer"
              />
              <div className="flex flex-1 flex-col justify-between min-w-0">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-xs text-neutral-500">{item.brand} · {item.sku}</div>
                    <button
                      type="button"
                      onClick={() => navigate({ page: 'product', productId: item.productId })}
                      className="mt-0.5 text-base font-semibold text-neutral-950 dark:text-white hover:text-[#0066FF] text-left cursor-pointer"
                    >
                      {item.name}
                    </button>
                    {item.variantLabel && (
                      <div className="mt-1 text-xs text-neutral-500">{item.variantLabel}</div>
                    )}
                  </div>
                  <div className="text-right tabular-nums shrink-0">
                    <div className="text-base font-semibold text-neutral-950 dark:text-white">
                      {formatINR(item.price * item.quantity)}
                    </div>
                    <div className="text-xs text-neutral-500">{formatINR(item.price)} each</div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <div className="inline-flex h-9 items-center rounded-lg border border-neutral-200 dark:border-neutral-800">
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.key, item.quantity - 1)}
                      className="px-2.5 h-full text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 cursor-pointer"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-xs font-semibold tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQty(item.key, item.quantity + 1)}
                      className="px-2.5 h-full text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.key)}
                    className="inline-flex items-center gap-1.5 text-xs text-neutral-500 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <aside className="lg:col-span-4">
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-5 lg:sticky lg:top-24">
            <h2 className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
              Order summary
            </h2>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setCouponCode(couponDraft.trim().toUpperCase());
              }}
              className="flex gap-2"
            >
              <Input
                value={couponDraft}
                onChange={(e) => setCouponDraft(e.target.value.toUpperCase())}
                placeholder="VOLTRA10 / SAVE2500"
                className="h-9 text-xs font-mono"
              />
              <Button type="submit" variant="outline" size="sm">Apply</Button>
            </form>
            {quote?.couponError && <p className="text-xs text-red-600">{quote.couponError}</p>}
            {quote?.appliedCoupon && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400">
                Applied <strong>{quote.appliedCoupon}</strong> (-{formatINR(discount)})
              </p>
            )}

            <dl className="space-y-2.5 text-sm tabular-nums border-t border-neutral-200 dark:border-neutral-800 pt-4">
              <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                <dt>Subtotal</dt>
                <dd>{formatINR(subtotal)}</dd>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <dt>Coupon discount</dt>
                  <dd>-{formatINR(discount)}</dd>
                </div>
              )}
              <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                <dt>Insured shipping</dt>
                <dd>{shipping === 0 ? 'Free' : formatINR(shipping)}</dd>
              </div>
              {quote && (
                <div className="flex justify-between text-xs text-neutral-500">
                  <dt>Included GST ({settings.gstRate}%)</dt>
                  <dd>{formatINR(quote.gst)}</dd>
                </div>
              )}
              <div className="flex justify-between border-t border-neutral-200 dark:border-neutral-800 pt-3 text-base font-semibold text-neutral-950 dark:text-white">
                <dt>Total payable</dt>
                <dd>{formatINR(total)}</dd>
              </div>
            </dl>

            <Button variant="primary" size="lg" className="w-full" onClick={() => navigate({ page: 'checkout' })}>
              Proceed to checkout
            </Button>
            <p className="text-xs text-neutral-500 text-center">
              Protected server-side pricing & Razorpay verification.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
