import { useEffect, useState } from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '../../store/useStore';
import type { StoreSettings } from '../../types';
import { formatINR } from '../../lib/utils';
import { Button, Input, SafeImage } from '../ui';

export function CartDrawer({ settings }: { settings: StoreSettings }) {
  const {
    cart,
    cartOpen,
    setCartOpen,
    updateCartQty,
    removeFromCart,
    couponCode,
    setCouponCode,
    navigate,
  } = useStore();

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
    setCouponDraft(couponCode);
  }, [couponCode]);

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

  if (!cartOpen) return null;

  const subtotal = quote?.subtotal ?? cart.reduce((s, i) => s + i.price * i.quantity, 0);
  const discount = quote?.discount ?? 0;
  const shipping =
    quote?.shipping ?? (subtotal - discount >= settings.freeShippingThreshold ? 0 : settings.flatShippingCharge);
  const total = quote?.total ?? Math.max(0, subtotal - discount + shipping);

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    setCouponCode(couponDraft.trim().toUpperCase());
    if (couponDraft.trim()) toast.message(`Validating coupon ${couponDraft.trim().toUpperCase()}...`);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setCartOpen(false)} />
      <aside className="relative flex w-full max-w-md flex-col bg-white dark:bg-neutral-950 h-full shadow-2xl border-l border-neutral-200 dark:border-neutral-800">
        <div className="flex items-center justify-between border-b border-neutral-200 px-6 h-16 dark:border-neutral-800">
          <h2 className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
            Shopping bag ({cart.reduce((s, i) => s + i.quantity, 0)})
          </h2>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close bag"
            className="p-2 text-neutral-500 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {cart.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="h-10 w-10 text-neutral-300 dark:text-neutral-700 mb-4" />
              <p className="font-display text-base font-semibold text-neutral-950 dark:text-white">
                Your bag is empty
              </p>
              <p className="mt-1 text-sm text-neutral-500 max-w-xs">
                Add smartphones, laptops, or accessories to review pricing and express shipping.
              </p>
              <Button
                variant="primary"
                className="mt-6"
                onClick={() => {
                  setCartOpen(false);
                  navigate({ page: 'catalog' });
                }}
              >
                Explore catalog
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {cart.map((item) => (
                <li key={item.key} className="flex gap-4 py-4">
                  <SafeImage
                    src={item.image}
                    alt={item.name}
                    className="h-20 w-20 rounded-lg object-cover bg-neutral-100 dark:bg-neutral-900 shrink-0"
                  />
                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-neutral-950 dark:text-white truncate">
                          {item.name}
                        </h3>
                        <button
                          type="button"
                          onClick={() => removeFromCart(item.key)}
                          aria-label={`Remove ${item.name}`}
                          className="text-neutral-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      {item.variantLabel && (
                        <p className="text-xs text-neutral-500 mt-0.5">{item.variantLabel}</p>
                      )}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-md border border-neutral-200 dark:border-neutral-800 h-8">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.key, item.quantity - 1)}
                          className="px-2 text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 cursor-pointer"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.key, item.quantity + 1)}
                          className="px-2 text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 cursor-pointer"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-semibold tabular-nums text-neutral-950 dark:text-white">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {cart.length > 0 && (
          <div className="border-t border-neutral-200 dark:border-neutral-800 p-6 space-y-4 bg-neutral-50/70 dark:bg-neutral-900/30">
            <form onSubmit={handleApplyCoupon} className="flex gap-2">
              <Input
                value={couponDraft}
                onChange={(e) => setCouponDraft(e.target.value.toUpperCase())}
                placeholder="Coupon (e.g. VOLTRA10)"
                className="h-9 text-xs font-mono"
              />
              <Button type="submit" variant="outline" size="sm">
                Apply
              </Button>
            </form>
            {quote?.couponError && (
              <p className="text-xs text-red-600">{quote.couponError}</p>
            )}
            {quote?.appliedCoupon && (
              <p className="text-xs text-emerald-600 dark:text-emerald-400">
                Coupon <strong>{quote.appliedCoupon}</strong> applied (-{formatINR(discount)})
              </p>
            )}

            <dl className="space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                <dt>Subtotal</dt>
                <dd>{formatINR(subtotal)}</dd>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <dt>Discount</dt>
                  <dd>-{formatINR(discount)}</dd>
                </div>
              )}
              <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
                <dt>Shipping</dt>
                <dd>{shipping === 0 ? 'Free' : formatINR(shipping)}</dd>
              </div>
              {quote && (
                <div className="flex justify-between text-xs text-neutral-500">
                  <dt>Included GST ({settings.gstRate}%)</dt>
                  <dd>{formatINR(quote.gst)}</dd>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t border-neutral-200 dark:border-neutral-800 text-base font-semibold text-neutral-950 dark:text-white">
                <dt>Total</dt>
                <dd>{formatINR(total)}</dd>
              </div>
            </dl>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Button variant="outline" onClick={() => navigate({ page: 'cart' })}>
                View cart
              </Button>
              <Button variant="primary" onClick={() => navigate({ page: 'checkout' })}>
                Checkout
              </Button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
