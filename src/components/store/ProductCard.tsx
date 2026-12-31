import { useMemo, useState } from 'react';
import { Heart, GitCompare, Plus, Star } from 'lucide-react';
import { toast } from 'sonner';
import type { Product } from '../../types';
import { useStore } from '../../store/useStore';
import { calcDiscountPercent, cn, formatINR } from '../../lib/utils';
import { RatingStars, SafeImage } from '../ui';
import { syncWishlistItem } from '../../lib/db';
import { auth } from '../../lib/firebase';

export function ProductCard({
  product,
  layout = 'grid',
}: {
  product: Product;
  layout?: 'grid' | 'list';
}) {
  const { navigate, addToCart, wishlist, toggleWishlist, compareIds, toggleCompare } = useStore();
  const isWishlisted = wishlist.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const discount = calcDiscountPercent(product.price, product.originalPrice);

  const uniqueColors = useMemo(() => {
    const seen = new Set<string>();
    const list: { color: string; colorHex: string; variantId: string; priceDelta: number; stock: number; label: string }[] = [];
    for (const v of product.variants || []) {
      const key = (v.color || '').toLowerCase();
      if (!key || !v.colorHex || seen.has(key)) continue;
      seen.add(key);
      list.push({
        color: v.color!,
        colorHex: v.colorHex,
        variantId: v.id,
        priceDelta: v.priceDelta || 0,
        stock: v.stock ?? product.stock,
        label: [v.color, v.storage].filter(Boolean).join(' · '),
      });
    }
    return list.slice(0, 4);
  }, [product.variants, product.stock]);

  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const activeSwatch = uniqueColors[selectedColorIdx] || uniqueColors[0];
  const displayPrice = product.price + (activeSwatch?.priceDelta || 0);
  const displayOriginal = product.originalPrice + (activeSwatch?.priceDelta || 0);
  const hasSecondaryImage = Boolean(product.images[1] && product.images[1] !== product.images[0]);

  const handleWishlist = (e: React.MouseEvent) => {
    e.stopPropagation();
    const adding = !isWishlisted;
    toggleWishlist(product.id);
    if (auth.currentUser) {
      void syncWishlistItem(auth.currentUser.uid, product.id, adding);
    }
    toast.success(adding ? `Saved ${product.name} to wishlist` : `Removed from wishlist`);
  };

  const handleCompare = (e: React.MouseEvent) => {
    e.stopPropagation();
    const result = toggleCompare(product.id);
    if (result.limitReached) {
      toast.error('You can compare up to 4 products at a time.');
    } else {
      toast.success(result.added ? `Added to compare list` : `Removed from compare list`);
    }
  };

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (product.stock <= 0) {
      toast.error('This item is currently out of stock.');
      return;
    }
    const chosen = product.variants?.find((v) => v.id === activeSwatch?.variantId) || product.variants?.[0];
    addToCart(product, {
      variantId: chosen?.id,
      variantLabel: chosen
        ? [chosen.color, chosen.storage].filter(Boolean).join(' · ')
        : undefined,
      unitPrice: product.price + (chosen?.priceDelta || 0),
      maxStock: chosen?.stock ?? product.stock,
    });
    toast.success(`Added ${product.name} to bag`);
  };

  if (layout === 'list') {
    return (
      <article
        onClick={() => navigate({ page: 'product', productId: product.id })}
        className="group flex flex-col sm:flex-row gap-6 rounded-2xl border border-neutral-200/80 bg-white p-4 transition-all duration-300 hover:border-neutral-300 hover:shadow-[0_12px_36px_-18px_rgba(0,0,0,0.16)] cursor-pointer dark:border-neutral-800/80 dark:bg-neutral-950 dark:hover:border-neutral-700"
      >
        <div className="relative aspect-[4/3] sm:w-72 shrink-0 overflow-hidden rounded-xl bg-[#F5F5F7] dark:bg-[#141416]">
          <SafeImage
            src={product.images[0]}
            alt={product.name}
            fallbackTitle={product.name}
            className={cn(
              'h-full w-full object-cover transition-all duration-500 ease-out',
              hasSecondaryImage ? 'group-hover:opacity-0 group-hover:scale-105' : 'group-hover:scale-105',
            )}
          />
          {hasSecondaryImage && (
            <SafeImage
              src={product.images[1]}
              alt={`${product.name} alternate view`}
              fallbackTitle={product.name}
              className="absolute inset-0 h-full w-full object-cover opacity-0 scale-105 transition-all duration-500 ease-out group-hover:opacity-100 group-hover:scale-100"
            />
          )}
        </div>

        <div className="flex flex-1 flex-col justify-between min-w-0 py-1.5">
          <div>
            <div className="flex items-center justify-between gap-4 text-[11px] font-medium uppercase tracking-[0.08em] text-neutral-500 dark:text-neutral-400">
              <span>{product.brand} · {product.sku}</span>
              <span className={product.stock > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'}>
                {product.stock > 0 ? 'In stock' : 'Out of stock'}
              </span>
            </div>
            <h3 className="mt-2 font-display text-xl font-semibold tracking-tight text-neutral-950 dark:text-white group-hover:text-[#0066FF] transition-colors">
              {product.name}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-neutral-600 dark:text-neutral-400 line-clamp-2">
              {product.shortTagline || product.description}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <RatingStars rating={product.rating} count={product.reviewCount} />
              {uniqueColors.length > 0 && (
                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                  {uniqueColors.map((sw, idx) => (
                    <button
                      key={sw.color}
                      type="button"
                      title={sw.color}
                      aria-label={`Select ${sw.color}`}
                      onClick={() => setSelectedColorIdx(idx)}
                      className={cn(
                        'h-4 w-4 rounded-full transition-all cursor-pointer ring-offset-2 ring-offset-white dark:ring-offset-neutral-950',
                        idx === selectedColorIdx ? 'ring-1 ring-neutral-950 dark:ring-white scale-105' : 'ring-1 ring-black/10 dark:ring-white/20 hover:scale-110',
                      )}
                      style={{ backgroundColor: sw.colorHex }}
                    />
                  ))}
                  {activeSwatch && (
                    <span className="ml-1 text-xs text-neutral-500 dark:text-neutral-400">
                      {activeSwatch.color}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-neutral-100 dark:border-neutral-900">
            <div className="flex items-baseline gap-2.5 tabular-nums">
              <span className="font-mono text-lg font-semibold text-neutral-950 dark:text-white">
                {formatINR(displayPrice)}
              </span>
              {discount > 0 && (
                <>
                  <span className="font-mono text-xs text-neutral-400 line-through">
                    {formatINR(displayOriginal)}
                  </span>
                  <span className="text-xs font-semibold text-[#0066FF]">{discount}% off</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCompare}
                aria-label="Compare"
                className={cn(
                  'h-10 w-10 inline-flex items-center justify-center rounded-full border border-neutral-200 dark:border-neutral-800 transition-colors cursor-pointer',
                  isCompared ? 'border-[#0066FF] text-[#0066FF]' : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white',
                )}
              >
                <GitCompare className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleWishlist}
                aria-label="Save to wishlist"
                className={cn(
                  'h-10 w-10 inline-flex items-center justify-center rounded-full border border-neutral-200 dark:border-neutral-800 transition-colors cursor-pointer',
                  isWishlisted ? 'text-red-500 border-red-200 dark:border-red-900/50' : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white',
                )}
              >
                <Heart className={cn('h-4 w-4', isWishlisted && 'fill-current')} />
              </button>
              <button
                type="button"
                onClick={handleQuickAdd}
                disabled={product.stock <= 0}
                className="h-10 inline-flex items-center gap-1.5 rounded-full bg-neutral-950 px-5 text-xs font-semibold text-white hover:bg-[#0066FF] disabled:opacity-50 dark:bg-white dark:text-neutral-950 dark:hover:bg-[#0066FF] dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Add to bag
              </button>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      onClick={() => navigate({ page: 'product', productId: product.id })}
      className="group flex flex-col cursor-pointer rounded-2xl bg-white border border-neutral-200/75 p-2.5 transition-all duration-300 ease-out hover:-translate-y-1 hover:border-neutral-300 hover:shadow-[0_18px_40px_-20px_rgba(0,0,0,0.18)] dark:bg-[#0E0E11] dark:border-neutral-800/80 dark:hover:border-neutral-700"
    >
      {/* Studio Image Stage */}
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#F5F5F7] dark:bg-[#17171B]">
        <SafeImage
          src={product.images[0]}
          alt={product.name}
          fallbackTitle={product.name}
          className={cn(
            'h-full w-full object-cover transition-all duration-500 ease-out',
            hasSecondaryImage ? 'group-hover:opacity-0 group-hover:scale-[1.04]' : 'group-hover:scale-[1.05]',
          )}
        />
        {hasSecondaryImage && (
          <SafeImage
            src={product.images[1]}
            alt={`${product.name} alternate view`}
            fallbackTitle={product.name}
            className="absolute inset-0 h-full w-full object-cover opacity-0 scale-[1.04] transition-all duration-500 ease-out group-hover:opacity-100 group-hover:scale-100"
          />
        )}

        {/* Quiet Floating Utility Controls */}
        <div className="absolute right-2.5 top-2.5 flex flex-col gap-1.5 opacity-95 sm:opacity-0 sm:translate-x-1 sm:group-hover:opacity-100 sm:group-hover:translate-x-0 transition-all duration-200">
          <button
            type="button"
            onClick={handleWishlist}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
            className={cn(
              'h-8 w-8 inline-flex items-center justify-center rounded-full bg-white/90 backdrop-blur-md text-neutral-700 hover:bg-white hover:scale-105 shadow-sm cursor-pointer dark:bg-neutral-900/90 dark:text-neutral-200 transition-transform',
              isWishlisted && 'text-red-500 dark:text-red-400',
            )}
          >
            <Heart className={cn('h-4 w-4', isWishlisted && 'fill-current')} />
          </button>
          <button
            type="button"
            onClick={handleCompare}
            aria-label="Compare product"
            className={cn(
              'h-8 w-8 inline-flex items-center justify-center rounded-full bg-white/90 backdrop-blur-md text-neutral-700 hover:bg-white hover:scale-105 shadow-sm cursor-pointer dark:bg-neutral-900/90 dark:text-neutral-200 transition-transform',
              isCompared && 'text-[#0066FF]',
            )}
          >
            <GitCompare className="h-4 w-4" />
          </button>
        </div>

        {/* Subtle bottom-left unboxed photo counter cue on hover when multi-angle exists */}
        {hasSecondaryImage && (
          <div className="pointer-events-none absolute left-3 bottom-2.5 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
            <span className="h-1 w-4 rounded-full bg-white/90 shadow-sm" />
            <span className="h-1 w-1.5 rounded-full bg-white/50 shadow-sm" />
          </div>
        )}
      </div>

      {/* Product Copy & Interactive Finish Swatches */}
      <div className="flex flex-1 flex-col px-2 pt-3.5 pb-1.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
          <span className="uppercase tracking-[0.07em] truncate">{product.brand}</span>
          <span className="inline-flex items-center gap-1 tabular-nums shrink-0 text-neutral-600 dark:text-neutral-300">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {product.rating.toFixed(1)}
            <span className="text-neutral-400">({product.reviewCount})</span>
          </span>
        </div>

        <h3 className="mt-1.5 font-display text-[15.5px] font-semibold tracking-tight leading-snug text-neutral-950 dark:text-white line-clamp-1 group-hover:text-[#0066FF] transition-colors">
          {product.name}
        </h3>

        <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400 line-clamp-1">
          {product.stock === 0
            ? 'Out of stock'
            : product.stock <= 6
              ? `Only ${product.stock} left in stock`
              : product.shortTagline || product.warranty}
        </p>

        {/* Interactive Finish Swatches */}
        <div
          className="mt-3 flex items-center gap-1.5 min-h-[18px]"
          onClick={(e) => e.stopPropagation()}
        >
          {uniqueColors.length > 1 && (
            <>
              {uniqueColors.map((sw, idx) => (
                <button
                  key={sw.color}
                  type="button"
                  title={sw.color}
                  aria-label={`Finish: ${sw.color}`}
                  onClick={() => setSelectedColorIdx(idx)}
                  className={cn(
                    'h-3.5 w-3.5 rounded-full transition-all cursor-pointer ring-offset-2 ring-offset-white dark:ring-offset-[#0E0E11]',
                    idx === selectedColorIdx
                      ? 'ring-1 ring-neutral-950 dark:ring-white'
                      : 'ring-1 ring-black/15 dark:ring-white/20 hover:scale-110',
                  )}
                  style={{ backgroundColor: sw.colorHex }}
                />
              ))}
              {activeSwatch && (
                <span className="ml-1 text-[11px] text-neutral-400 truncate">
                  {activeSwatch.color}
                </span>
              )}
            </>
          )}
        </div>

        {/* Baseline Price & Quick Add */}
        <div className="mt-auto pt-3.5 border-t border-neutral-100 dark:border-neutral-800/70 flex items-center justify-between gap-2">
          <div className="flex flex-col tabular-nums min-w-0">
            <span className="font-mono text-[15px] font-semibold text-neutral-950 dark:text-white tracking-tight">
              {formatINR(displayPrice)}
            </span>
            {discount > 0 ? (
              <span className="text-[11px] text-neutral-400 truncate">
                <span className="font-mono line-through mr-1.5">{formatINR(displayOriginal)}</span>
                <span className="text-[#0066FF] font-semibold">{discount}% off</span>
              </span>
            ) : (
              <span className="text-[11px] text-transparent select-none">—</span>
            )}
          </div>
          <button
            type="button"
            onClick={handleQuickAdd}
            disabled={product.stock <= 0}
            aria-label={`Add ${product.name} to bag`}
            className="inline-flex h-9 items-center gap-1 rounded-full bg-neutral-950 px-3.5 text-xs font-semibold text-white hover:bg-[#0066FF] transition-colors disabled:opacity-40 dark:bg-white dark:text-neutral-950 dark:hover:bg-[#0066FF] dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      </div>
    </article>
  );
}
