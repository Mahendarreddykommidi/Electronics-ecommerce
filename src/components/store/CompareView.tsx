import { X } from 'lucide-react';
import type { Product } from '../../types';
import { useStore } from '../../store/useStore';
import { formatINR } from '../../lib/utils';
import { Button, RatingStars, SafeImage } from '../ui';

export function CompareView({ products }: { products: Product[] }) {
  const { compareIds, toggleCompare, clearCompare, addToCart, navigate } = useStore();
  const items = compareIds
    .map((id) => products.find((p) => p.id === id))
    .filter(Boolean) as Product[];

  const specLabels = Array.from(
    new Set(items.flatMap((p) => p.specs.map((s) => s.label))),
  );

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-8 border-b border-neutral-200 dark:border-neutral-800">
        <div>
          <h1 className="font-display text-3xl font-semibold text-neutral-950 dark:text-white">
            Compare hardware
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            Side-by-side specifications for up to four selected products.
          </p>
        </div>
        {items.length > 0 && (
          <Button variant="outline" size="sm" onClick={clearCompare}>
            Clear all
          </Button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="py-20 text-center">
          <p className="text-sm text-neutral-500">
            No products selected yet. Click the compare icon on any product card to evaluate specs side by side.
          </p>
          <Button variant="primary" className="mt-6" onClick={() => navigate({ page: 'catalog' })}>
            Browse catalog
          </Button>
        </div>
      ) : (
        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800">
                <th className="w-48 py-4 text-left text-xs font-semibold text-neutral-500 align-top">
                  Product
                </th>
                {items.map((p) => (
                  <th key={p.id} className="p-4 text-left align-top font-normal">
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => toggleCompare(p.id)}
                        className="absolute right-2 top-2 z-10 rounded-full bg-white/90 p-1 text-neutral-600 hover:text-neutral-950 cursor-pointer dark:bg-neutral-900 dark:text-neutral-300"
                        aria-label={`Remove ${p.name}`}
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                      <div className="aspect-[4/3] w-full overflow-hidden rounded-lg bg-neutral-100 dark:bg-neutral-900 mb-3">
                        <SafeImage src={p.images[0]} alt={p.name} className="h-full w-full object-cover" />
                      </div>
                      <div className="text-xs text-neutral-500">{p.brand}</div>
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'product', productId: p.id })}
                        className="mt-0.5 text-sm font-semibold text-neutral-950 dark:text-white hover:text-[#0066FF] text-left cursor-pointer"
                      >
                        {p.name}
                      </button>
                      <div className="mt-2 font-semibold tabular-nums">{formatINR(p.price)}</div>
                      <Button
                        variant="dark"
                        size="sm"
                        className="mt-3 w-full"
                        onClick={() => addToCart(p)}
                      >
                        Add to bag
                      </Button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
              <tr>
                <td className="py-3.5 text-xs font-medium text-neutral-500">Rating</td>
                {items.map((p) => (
                  <td key={p.id} className="p-3.5">
                    <RatingStars rating={p.rating} count={p.reviewCount} />
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3.5 text-xs font-medium text-neutral-500">Availability</td>
                {items.map((p) => (
                  <td key={p.id} className="p-3.5 tabular-nums">
                    {p.stock > 0 ? `${p.stock} units in stock` : 'Out of stock'}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3.5 text-xs font-medium text-neutral-500">Warranty</td>
                {items.map((p) => (
                  <td key={p.id} className="p-3.5 text-xs text-neutral-600 dark:text-neutral-400">
                    {p.warranty}
                  </td>
                ))}
              </tr>
              {specLabels.map((label) => (
                <tr key={label}>
                  <td className="py-3.5 text-xs font-medium text-neutral-500">{label}</td>
                  {items.map((p) => {
                    const spec = p.specs.find((s) => s.label === label);
                    return (
                      <td key={p.id} className="p-3.5 text-neutral-800 dark:text-neutral-200">
                        {spec?.value || '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
