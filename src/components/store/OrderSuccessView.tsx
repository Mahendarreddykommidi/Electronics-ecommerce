import { CheckCircle2, Printer } from 'lucide-react';
import type { Order } from '../../types';
import { useStore } from '../../store/useStore';
import { formatDateTime, formatINR } from '../../lib/utils';
import { Button } from '../ui';

export function OrderSuccessView({ order }: { order?: Order }) {
  const { navigate } = useStore();

  if (!order) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600 mb-4" />
        <h1 className="font-display text-2xl font-semibold">Order confirmed</h1>
        <p className="mt-2 text-sm text-neutral-500">
          View your complete order summary and tracking details inside your account dashboard.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Button variant="primary" onClick={() => navigate({ page: 'account', tab: 'orders' })}>
            View orders
          </Button>
          <Button variant="outline" onClick={() => navigate({ page: 'home' })}>
            Return home
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 py-14">
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 p-8 sm:p-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-6">
          <div>
            <div className="inline-flex items-center gap-2 text-sm font-medium text-emerald-600 dark:text-emerald-400 mb-2">
              <CheckCircle2 className="h-5 w-5" />
              Order confirmed
            </div>
            <h1 className="font-display text-3xl font-semibold text-neutral-950 dark:text-white">
              Thank you, {order.customerName.split(' ')[0]}
            </h1>
            <p className="mt-1 text-sm text-neutral-500 font-mono">
              Order {order.orderNumber} · {formatDateTime(order.createdAt)}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => window.print()}>
            <Printer className="h-4 w-4" />
            Print invoice
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
          <div>
            <h2 className="text-xs font-semibold text-neutral-500 mb-2">Shipping address</h2>
            <p className="font-medium text-neutral-950 dark:text-white">{order.shippingAddress.fullName}</p>
            <p className="text-neutral-600 dark:text-neutral-400">{order.shippingAddress.line1}</p>
            {order.shippingAddress.line2 && <p className="text-neutral-600 dark:text-neutral-400">{order.shippingAddress.line2}</p>}
            <p className="text-neutral-600 dark:text-neutral-400">
              {order.shippingAddress.city}, {order.shippingAddress.state} — {order.shippingAddress.pincode}
            </p>
            <p className="text-neutral-500 mt-1 tabular-nums">{order.shippingAddress.phone}</p>
          </div>
          <div>
            <h2 className="text-xs font-semibold text-neutral-500 mb-2">Payment details</h2>
            <p className="capitalize font-medium text-neutral-950 dark:text-white">
              {order.paymentMethod} · {order.paymentStatus}
            </p>
            {order.razorpayPaymentId && (
              <p className="text-xs font-mono text-neutral-500 mt-1">Ref: {order.razorpayPaymentId}</p>
            )}
            <p className="text-xs text-neutral-500 mt-2">
              Estimated dispatch within 24 hours with insured courier tracking.
            </p>
          </div>
        </div>

        <div className="border-t border-neutral-200 dark:border-neutral-800 pt-6">
          <h2 className="text-xs font-semibold text-neutral-500 mb-3">Items ordered</h2>
          <ul className="divide-y divide-neutral-100 dark:divide-neutral-900 text-sm">
            {order.items.map((item, idx) => (
              <li key={idx} className="py-3 flex justify-between gap-4">
                <div>
                  <span className="font-medium">{item.name}</span>
                  <span className="text-neutral-500"> × {item.quantity}</span>
                  {item.variantLabel && <div className="text-xs text-neutral-500">{item.variantLabel}</div>}
                </div>
                <span className="font-semibold tabular-nums">{formatINR(item.lineTotal)}</span>
              </li>
            ))}
          </ul>

          <dl className="mt-4 pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-1.5 text-sm tabular-nums">
            <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
              <dt>Subtotal</dt>
              <dd>{formatINR(order.subtotal)}</dd>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-emerald-600">
                <dt>Discount</dt>
                <dd>-{formatINR(order.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between text-neutral-600 dark:text-neutral-400">
              <dt>Shipping</dt>
              <dd>{order.shipping === 0 ? 'Free' : formatINR(order.shipping)}</dd>
            </div>
            <div className="flex justify-between text-xs text-neutral-500">
              <dt>Included GST</dt>
              <dd>{formatINR(order.gst)}</dd>
            </div>
            <div className="flex justify-between pt-2 text-base font-semibold text-neutral-950 dark:text-white">
              <dt>Total paid</dt>
              <dd>{formatINR(order.total)}</dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <Button variant="primary" onClick={() => navigate({ page: 'account', tab: 'track' })}>
            Track order status
          </Button>
          <Button variant="outline" onClick={() => navigate({ page: 'catalog' })}>
            Continue shopping
          </Button>
        </div>
      </div>
    </div>
  );
}
