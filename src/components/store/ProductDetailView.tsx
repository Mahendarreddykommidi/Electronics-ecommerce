import { useEffect, useMemo, useState } from 'react';
import {
  ChevronRight,
  GitCompare,
  Heart,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Product, Review, UserProfile } from '../../types';
import { useStore } from '../../store/useStore';
import { calcDiscountPercent, cn, formatDateShort, formatINR, generateSafeId } from '../../lib/utils';
import { submitReview, syncWishlistItem } from '../../lib/db';
import { auth } from '../../lib/firebase';
import { Button, Input, RatingStars, SafeImage, Textarea } from '../ui';
import { ProductCard } from './ProductCard';

interface ProductDetailViewProps {
  product: Product;
  allProducts: Product[];
  reviews: Review[];
  user: UserProfile | null;
  onOpenAuth: () => void;
  onReviewAdded: (rev: Review) => void;
}

export function ProductDetailView({
  product,
  allProducts,
  reviews,
  user,
  onOpenAuth,
  onReviewAdded,
}: ProductDetailViewProps) {
  const {
    navigate,
    addToCart,
    wishlist,
    toggleWishlist,
    compareIds,
    toggleCompare,
    recentlyViewed,
    pushRecentlyViewed,
  } = useStore();

  const [activeImage, setActiveImage] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState(product.variants?.[0]?.id || '');
  const [qty, setQty] = useState(1);

  const [pincode, setPincode] = useState('');
  const [pinLoading, setPinLoading] = useState(false);
  const [pinResult, setPinResult] = useState<{
    serviceable: boolean;
    region?: string;
    estimatedDate?: string;
    expressDate?: string;
    codAvailable?: boolean;
    error?: string;
  } | null>(null);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewBody, setReviewBody] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    pushRecentlyViewed(product.id);
    setActiveImage(0);
    setSelectedVariantId(product.variants?.[0]?.id || '');
    setQty(1);
    setPinResult(null);
  }, [product.id]);

  const selectedVariant = product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const unitPrice = product.price + (selectedVariant?.priceDelta || 0);
  const origPrice = Math.max(product.originalPrice + (selectedVariant?.priceDelta || 0), unitPrice);
  const discount = calcDiscountPercent(unitPrice, origPrice);
  const availableStock = selectedVariant?.stock ?? product.stock;
  const isWishlisted = wishlist.includes(product.id);
  const isCompared = compareIds.includes(product.id);

  const productReviews = useMemo(
    () => reviews.filter((r) => r.productId === product.id && r.status === 'approved'),
    [reviews, product.id],
  );

  const related = useMemo(
    () =>
      allProducts
        .filter((p) => p.published && p.id !== product.id && p.category === product.category)
        .slice(0, 4),
    [allProducts, product],
  );

  const bundleAccessory = useMemo(
    () =>
      allProducts.find(
        (p) => p.published && p.id !== product.id && (p.category === 'accessories' || p.category === 'audio'),
      ),
    [allProducts, product.id],
  );

  const recentProducts = useMemo(
    () =>
      recentlyViewed
        .filter((id) => id !== product.id)
        .map((id) => allProducts.find((p) => p.id === id))
        .filter(Boolean)
        .slice(0, 4) as Product[],
    [recentlyViewed, allProducts, product.id],
  );

  const uniqueColors = useMemo(() => {
    const map = new Map<string, string>();
    product.variants.forEach((v) => map.set(v.color, v.colorHex));
    return Array.from(map.entries());
  }, [product.variants]);

  const uniqueStorages = useMemo(() => {
    const set = new Set<string>();
    product.variants.forEach((v) => {
      if (v.storage) set.add(v.storage);
    });
    return Array.from(set);
  }, [product.variants]);

  const handleSelectColor = (color: string) => {
    const match = product.variants.find(
      (v) => v.color === color && (!selectedVariant?.storage || v.storage === selectedVariant.storage),
    ) || product.variants.find((v) => v.color === color);
    if (match) setSelectedVariantId(match.id);
  };

  const handleSelectStorage = (storage: string) => {
    const match = product.variants.find(
      (v) => v.storage === storage && v.color === selectedVariant?.color,
    ) || product.variants.find((v) => v.storage === storage);
    if (match) setSelectedVariantId(match.id);
  };

  const handleAdd = (buyNow = false) => {
    if (availableStock <= 0) {
      toast.error('Selected variant is out of stock.');
      return;
    }
    addToCart(product, {
      variantId: selectedVariant?.id,
      variantLabel: selectedVariant
        ? [selectedVariant.color, selectedVariant.storage].filter(Boolean).join(' · ')
        : undefined,
      unitPrice,
      quantity: qty,
      maxStock: availableStock,
    });
    if (buyNow) {
      navigate({ page: 'checkout' });
    } else {
      toast.success(`Added ${product.name} to bag`);
    }
  };

  const handlePinCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[1-9][0-9]{5}$/.test(pincode.trim())) {
      setPinResult({ serviceable: false, error: 'Enter a valid 6-digit Indian PIN code.' });
      return;
    }
    setPinLoading(true);
    try {
      const res = await fetch('/api/pincode/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pincode: pincode.trim() }),
      });
      const data = await res.json();
      setPinResult(data);
    } catch {
      setPinResult({ serviceable: false, error: 'Unable to check PIN code right now.' });
    } finally {
      setPinLoading(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onOpenAuth();
      return;
    }
    if (reviewBody.trim().length < 5) {
      toast.error('Please write a brief review (at least 5 characters).');
      return;
    }
    setSubmittingReview(true);
    try {
      const rev: Review = {
        id: generateSafeId('rev'),
        productId: product.id,
        productName: product.name,
        userId: user.uid,
        authorName: user.displayName,
        rating: reviewRating,
        title: reviewTitle.trim().slice(0, 120),
        comment: reviewBody.trim().slice(0, 1500),
        status: 'pending',
        verifiedPurchase: true,
        createdAt: new Date().toISOString(),
      };
      await submitReview(rev);
      onReviewAdded(rev);
      setReviewTitle('');
      setReviewBody('');
      toast.success('Thank you! Your review has been submitted for moderation.');
    } catch {
      toast.error('Could not submit review right now.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 pb-28 lg:pb-16">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 mb-8">
        <button type="button" onClick={() => navigate({ page: 'home' })} className="hover:text-neutral-950 dark:hover:text-white cursor-pointer">
          Home
        </button>
        <ChevronRight className="h-3.5 w-3.5" />
        <button
          type="button"
          onClick={() => navigate({ page: 'catalog', category: product.category })}
          className="hover:text-neutral-950 dark:hover:text-white capitalize cursor-pointer"
        >
          {product.category}
        </button>
        <ChevronRight className="h-3.5 w-3.5" />
        <span className="text-neutral-950 dark:text-white font-medium truncate max-w-xs">
          {product.name}
        </span>
      </nav>

      {/* Main Split Gallery + Contiguous Purchase Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
        {/* Left: Sticky Gallery */}
        <div className="lg:col-span-7 lg:sticky lg:top-24 space-y-4">
          <div
            onClick={() => setZoomed((z) => !z)}
            className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-100 cursor-zoom-in dark:border-neutral-800 dark:bg-neutral-900"
          >
            <SafeImage
              src={product.images[activeImage] || product.images[0]}
              alt={product.name}
              fallbackTitle={product.name}
              className={cn(
                'h-full w-full object-cover transition-transform duration-300',
                zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100',
              )}
            />
          </div>
          {product.images.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {product.images.map((img, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    setActiveImage(i);
                    setZoomed(false);
                  }}
                  className={cn(
                    'h-20 w-24 shrink-0 overflow-hidden rounded-lg border-2 transition-colors cursor-pointer',
                    activeImage === i
                      ? 'border-[#0066FF]'
                      : 'border-transparent opacity-70 hover:opacity-100',
                  )}
                >
                  <SafeImage src={img} alt={`${product.name} view ${i + 1}`} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5 space-y-6">
          <div>
            <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
              <span>{product.brand} · SKU {product.sku}</span>
              <span className={availableStock > 0 ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-red-600 font-medium'}>
                {availableStock > 0 ? `${availableStock} in stock` : 'Out of stock'}
              </span>
            </div>
            <h1 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-neutral-950 dark:text-white leading-tight">
              {product.name}
            </h1>
            <div className="mt-3">
              <RatingStars rating={product.rating} count={product.reviewCount + productReviews.length} size="md" />
            </div>
          </div>

          <div className="border-y border-neutral-200 dark:border-neutral-800 py-5">
            <div className="flex items-baseline gap-3 tabular-nums">
              <span className="font-display text-3xl font-semibold text-neutral-950 dark:text-white">
                {formatINR(unitPrice)}
              </span>
              {discount > 0 && (
                <>
                  <span className="text-base text-neutral-400 line-through">
                    {formatINR(origPrice)}
                  </span>
                  <span className="text-sm font-semibold text-[#0066FF]">{discount}% off</span>
                </>
              )}
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              Inclusive of all taxes (18% GST invoice included).
            </p>
          </div>

          {/* Color Variants */}
          {uniqueColors.length > 0 && (
            <div>
              <div className="text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-2.5">
                Finish: <span className="text-neutral-950 dark:text-white font-semibold">{selectedVariant?.color}</span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {uniqueColors.map(([color, hex]) => {
                  const active = selectedVariant?.color === color;
                  return (
                    <button
                      key={color}
                      type="button"
                      onClick={() => handleSelectColor(color)}
                      className={cn(
                        'inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer',
                        active
                          ? 'border-[#0066FF] bg-[#EBF3FF]/60 text-neutral-950 dark:bg-blue-950/30 dark:text-white'
                          : 'border-neutral-200 text-neutral-700 hover:border-neutral-400 dark:border-neutral-800 dark:text-neutral-300',
                      )}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: hex }}
                      />
                      {color}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Storage Variants */}
          {uniqueStorages.length > 0 && (
            <div>
              <div className="text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-2.5">
                Capacity
              </div>
              <div className="flex flex-wrap gap-2.5">
                {uniqueStorages.map((st) => {
                  const active = selectedVariant?.storage === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleSelectStorage(st)}
                      className={cn(
                        'rounded-lg border px-4 py-2 text-xs font-medium transition-colors cursor-pointer',
                        active
                          ? 'border-[#0066FF] bg-[#EBF3FF]/60 text-[#0066FF] dark:bg-blue-950/30 dark:text-blue-400'
                          : 'border-neutral-200 text-neutral-700 hover:border-neutral-400 dark:border-neutral-800 dark:text-neutral-300',
                      )}
                    >
                      {st}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity + CTAs */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3">
              <div className="inline-flex h-12 items-center rounded-lg border border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="px-3 h-full text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-9 text-center text-sm font-semibold tabular-nums">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(availableStock || 1, Math.min(10, q + 1)))}
                  className="px-3 h-full text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <Button
                variant="primary"
                size="lg"
                className="flex-1"
                disabled={availableStock <= 0}
                onClick={() => handleAdd(false)}
              >
                Add to bag
              </Button>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="dark"
                size="lg"
                className="flex-1"
                disabled={availableStock <= 0}
                onClick={() => handleAdd(true)}
              >
                Buy now
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-12 w-12"
                aria-label="Wishlist"
                onClick={() => {
                  const adding = !isWishlisted;
                  toggleWishlist(product.id);
                  if (auth.currentUser) void syncWishlistItem(auth.currentUser.uid, product.id, adding);
                  toast.success(adding ? 'Saved to wishlist' : 'Removed from wishlist');
                }}
              >
                <Heart className={cn('h-5 w-5', isWishlisted && 'fill-red-500 text-red-500')} />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="h-12 w-12"
                aria-label="Compare"
                onClick={() => {
                  const res = toggleCompare(product.id);
                  if (res.limitReached) toast.error('Compare up to 4 items max.');
                  else toast.success(res.added ? 'Added to compare' : 'Removed from compare');
                }}
              >
                <GitCompare className={cn('h-5 w-5', isCompared && 'text-[#0066FF]')} />
              </Button>
            </div>
          </div>

          {/* Delivery PIN code checker */}
          <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-neutral-950 dark:text-white">
              <MapPin className="h-4 w-4 text-[#0066FF]" />
              Check delivery availability
            </div>
            <form onSubmit={handlePinCheck} className="flex gap-2">
              <Input
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit PIN code (e.g. 560001)"
                className="h-9 text-xs tabular-nums"
              />
              <Button type="submit" variant="subtle" size="sm" disabled={pinLoading}>
                {pinLoading ? 'Checking...' : 'Check'}
              </Button>
            </form>
            {pinResult && (
              <div className={cn('text-xs', pinResult.serviceable ? 'text-neutral-700 dark:text-neutral-300' : 'text-red-600')}>
                {pinResult.serviceable ? (
                  <p>
                    Delivery to <strong>{pinResult.region}</strong> by{' '}
                    <strong>{pinResult.estimatedDate}</strong> · Express by {pinResult.expressDate}.{' '}
                    {pinResult.codAvailable ? 'COD eligible.' : 'Prepaid only.'}
                  </p>
                ) : (
                  <p>{pinResult.error}</p>
                )}
              </div>
            )}
          </div>

          {/* Warranty & Return summary */}
          <div className="space-y-2.5 text-xs text-neutral-600 dark:text-neutral-400 pt-1">
            <div className="flex items-center gap-2.5">
              <Truck className="h-4 w-4 text-neutral-400 shrink-0" />
              <span>Insured tamper-sealed shipping across India</span>
            </div>
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-neutral-400 shrink-0" />
              <span>{product.warranty}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <RotateCcw className="h-4 w-4 text-neutral-400 shrink-0" />
              <span>{product.returnPolicy}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Description & Technical Specifications */}
      <div className="mt-16 grid grid-cols-1 lg:grid-cols-12 gap-12 border-t border-neutral-200 dark:border-neutral-800 pt-12">
        <div className="lg:col-span-6 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
            Overview
          </h2>
          <p className="text-sm sm:text-base leading-relaxed text-neutral-600 dark:text-neutral-400">
            {product.description}
          </p>

          {bundleAccessory && (
            <div className="mt-8 rounded-xl border border-neutral-200 dark:border-neutral-800 p-5">
              <h3 className="text-xs font-semibold text-neutral-500 mb-3">
                Frequently bought together
              </h3>
              <div className="flex items-center gap-4">
                <SafeImage
                  src={bundleAccessory.images[0]}
                  alt={bundleAccessory.name}
                  className="h-16 w-16 rounded-lg object-cover bg-neutral-100 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-neutral-950 dark:text-white truncate">
                    {bundleAccessory.name}
                  </div>
                  <div className="text-xs text-neutral-500 tabular-nums">
                    {formatINR(bundleAccessory.price)}
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    addToCart(bundleAccessory);
                    toast.success(`Added ${bundleAccessory.name} to bag`);
                  }}
                >
                  Add
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-6">
          <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white mb-4">
            Technical specifications
          </h2>
          <dl className="divide-y divide-neutral-200 dark:divide-neutral-800 border-y border-neutral-200 dark:border-neutral-800 text-sm">
            {product.specs.map((spec) => (
              <div key={spec.label} className="py-3.5 grid grid-cols-3 gap-4">
                <dt className="text-neutral-500 dark:text-neutral-400">{spec.label}</dt>
                <dd className="col-span-2 font-medium text-neutral-950 dark:text-white">
                  {spec.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* Reviews Section */}
      <div className="mt-16 border-t border-neutral-200 dark:border-neutral-800 pt-12 grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5">
          <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
            Write a review
          </h2>
          <p className="mt-1 text-sm text-neutral-500">
            Share feedback to help other shoppers evaluate build quality and battery life.
          </p>
          <form onSubmit={handleReviewSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-600 dark:text-neutral-400 mb-2">
                Rating
              </label>
              <div className="flex gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className={cn(
                      'text-xl cursor-pointer transition-transform hover:scale-110',
                      star <= reviewRating ? 'text-amber-500' : 'text-neutral-300 dark:text-neutral-700',
                    )}
                    aria-label={`Rate ${star} stars`}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>
            <Input
              value={reviewTitle}
              onChange={(e) => setReviewTitle(e.target.value)}
              placeholder="Headline (optional)"
              maxLength={120}
            />
            <Textarea
              value={reviewBody}
              onChange={(e) => setReviewBody(e.target.value)}
              placeholder="What stood out about this device?"
              maxLength={1500}
              required
            />
            <Button type="submit" variant="dark" disabled={submittingReview}>
              {user ? (submittingReview ? 'Submitting...' : 'Submit review') : 'Sign in to review'}
            </Button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
            Customer reviews ({productReviews.length})
          </h2>
          {productReviews.length === 0 ? (
            <p className="text-sm text-neutral-500 py-6">
              No approved reviews for this product yet. Be the first to share your experience.
            </p>
          ) : (
            <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
              {productReviews.map((rev) => (
                <article key={rev.id} className="py-5 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
                    <span className="font-semibold text-neutral-950 dark:text-white">
                      {rev.authorName}
                      {rev.verifiedPurchase && (
                        <span className="ml-2 font-normal text-emerald-600 dark:text-emerald-400">
                          Verified buyer
                        </span>
                      )}
                    </span>
                    <span className="tabular-nums">{formatDateShort(rev.createdAt)}</span>
                  </div>
                  <div className="text-amber-500 text-xs">{'★'.repeat(rev.rating)}</div>
                  {rev.title && <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">{rev.title}</h3>}
                  <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">{rev.comment}</p>
                  {rev.adminReply && (
                    <div className="mt-3 rounded-lg bg-neutral-50 dark:bg-neutral-900 p-3 text-xs text-neutral-700 dark:text-neutral-300">
                      <span className="font-semibold text-neutral-950 dark:text-white">Voltra Support: </span>
                      {rev.adminReply}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-16 border-t border-neutral-200 dark:border-neutral-800 pt-12">
          <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white mb-6">
            Related products
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed */}
      {recentProducts.length > 0 && (
        <section className="mt-16 border-t border-neutral-200 dark:border-neutral-800 pt-12">
          <h2 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white mb-6">
            Recently viewed
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {recentProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Sticky mobile purchase bar */}
      <div className="fixed bottom-0 left-0 right-0 z-30 border-t border-neutral-200 bg-white/95 backdrop-blur-md px-4 py-2.5 flex items-center justify-between gap-4 lg:hidden dark:border-neutral-800 dark:bg-neutral-950/95">
        <div className="min-w-0 tabular-nums">
          <div className="text-sm font-semibold text-neutral-950 dark:text-white truncate">
            {formatINR(unitPrice)}
          </div>
          <div className="text-[11px] text-neutral-500 truncate">{product.name}</div>
        </div>
        <Button variant="primary" size="md" disabled={availableStock <= 0} onClick={() => handleAdd(true)}>
          Buy now
        </Button>
      </div>
    </div>
  );
}
