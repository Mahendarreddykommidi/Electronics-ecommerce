import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, FileText, RotateCcw, ShieldCheck, Truck } from 'lucide-react';
import { toast } from 'sonner';
import type { Brand, Category, HeroSlide, Product, StoreSettings } from '../../types';
import { MEDIA, TESTIMONIALS } from '../../data/catalog';
import { useStore } from '../../store/useStore';
import { subscribeNewsletter } from '../../lib/db';
import { cn, formatINR } from '../../lib/utils';
import { HeroCarousel } from './HeroCarousel';
import { ProductCard } from './ProductCard';
import { Button, SafeImage } from '../ui';

interface HomeViewProps {
  products: Product[];
  categories: Category[];
  brands: Brand[];
  heroSlides: HeroSlide[];
  settings: StoreSettings;
}

function useCountdown(targetIso?: string) {
  const [remaining, setRemaining] = useState(() => {
    const target = targetIso ? new Date(targetIso).getTime() : Date.now() + 86_400_000;
    return Math.max(0, target - Date.now());
  });

  useEffect(() => {
    const target = targetIso ? new Date(targetIso).getTime() : Date.now() + 86_400_000;
    const id = setInterval(() => setRemaining(Math.max(0, target - Date.now())), 1000);
    return () => clearInterval(id);
  }, [targetIso]);

  const hours = Math.floor(remaining / 3_600_000);
  const mins = Math.floor((remaining % 3_600_000) / 60_000);
  const secs = Math.floor((remaining % 60_000) / 1000);
  return {
    hours: String(hours).padStart(2, '0'),
    mins: String(mins).padStart(2, '0'),
    secs: String(secs).padStart(2, '0'),
  };
}

export function HomeView({ products, categories, brands, heroSlides, settings }: HomeViewProps) {
  const { navigate } = useStore();
  const [collectionTab, setCollectionTab] = useState<'trending' | 'bestSellers' | 'newArrivals'>('trending');
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useCountdown(settings.dealBannerEndsAt);

  const published = useMemo(() => products.filter((p) => p.published), [products]);

  const displayedProducts = useMemo(() => {
    if (collectionTab === 'bestSellers') return published.filter((p) => p.bestSeller).slice(0, 8);
    if (collectionTab === 'newArrivals') return published.filter((p) => p.newArrival).slice(0, 8);
    return published.filter((p) => p.trending).slice(0, 8);
  }, [published, collectionTab]);

  const featuredSpotlight = useMemo(
    () => published.find((p) => p.id === 'macbook-pro-14-m4') || published[0],
    [published],
  );

  const audioSpotlight = useMemo(
    () => published.find((p) => p.id === 'sony-wh-1000xm5') || published.find((p) => p.category === 'audio'),
    [published],
  );

  const gamingSpotlight = useMemo(
    () => published.find((p) => p.id === 'playstation-5-pro') || published.find((p) => p.category === 'gaming'),
    [published],
  );

  const heroCategories = categories.slice(0, 2);
  const standardCategories = categories.slice(2, 8);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      toast.error('Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      await subscribeNewsletter(email.trim());
      setEmail('');
      toast.success('Subscribed to Voltra product drops and offers.');
    } catch {
      toast.error('Unable to subscribe right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCoupon = () => {
    navigator.clipboard?.writeText('VOLTRA10').catch(() => {});
    setCopied(true);
    toast.success('Coupon code VOLTRA10 copied.');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-white dark:bg-[#09090B]">
      {/* 1. Dynamic 5-Slide Editorial Hero Carousel */}
      <HeroCarousel slides={heroSlides} products={products} />

      {/* 2. Architectural Value Strip */}
      <div className="border-b border-neutral-200/80 dark:border-neutral-800/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4">
          <div className="flex items-center gap-3">
            <Truck className="h-4 w-4 text-[#0066FF] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-neutral-950 dark:text-white truncate">
                Free insured delivery
              </div>
              <div className="text-[11px] text-neutral-500 truncate tabular-nums">
                Orders over {formatINR(settings.freeShippingThreshold)}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-4 w-4 text-[#0066FF] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-neutral-950 dark:text-white truncate">
                Official India warranty
              </div>
              <div className="text-[11px] text-neutral-500 truncate">
                100% authorized stock
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <RotateCcw className="h-4 w-4 text-[#0066FF] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-neutral-950 dark:text-white truncate">
                {settings.returnWindowDays}-day replacement
              </div>
              <div className="text-[11px] text-neutral-500 truncate">
                Hassle-free defect cover
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <FileText className="h-4 w-4 text-[#0066FF] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-neutral-950 dark:text-white truncate">
                GST tax invoicing
              </div>
              <div className="text-[11px] text-neutral-500 truncate">
                Ready for studio claims
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Asymmetric Editorial Category Showcase */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
        <div className="flex items-end justify-between gap-4 mb-10">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0066FF]">
              Collections
            </p>
            <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-neutral-950 dark:text-white">
              Shop by category
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate({ page: 'catalog' })}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-neutral-700 hover:text-[#0066FF] dark:text-neutral-300 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            All hardware <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {/* Two Hero Category Feature Panels */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-5">
          {heroCategories.map((cat, idx) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate({ page: 'catalog', category: cat.id })}
              className="group relative aspect-[16/10] w-full overflow-hidden rounded-3xl bg-[#F5F5F7] dark:bg-[#141416] text-left cursor-pointer"
            >
              <SafeImage
                src={cat.image}
                alt={cat.name}
                fallbackTitle={cat.name}
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-7 sm:p-8 flex items-end justify-between gap-4">
                <div>
                  <span className="font-mono text-[11px] text-white/75 tracking-widest">
                    0{idx + 1} / FLAGSHIP
                  </span>
                  <h3 className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                    {cat.name}
                  </h3>
                  <p className="mt-1.5 text-xs sm:text-sm text-white/80 line-clamp-1 max-w-sm">
                    {cat.description}
                  </p>
                </div>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-neutral-950 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </div>
            </button>
          ))}
        </div>

        {/* Six Compact Studio Category Tiles */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {standardCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate({ page: 'catalog', category: cat.id })}
              className="group text-left rounded-2xl border border-neutral-200/75 bg-white p-2.5 transition-all duration-300 hover:-translate-y-0.5 hover:border-neutral-300 hover:shadow-md dark:border-neutral-800/80 dark:bg-[#0E0E11] dark:hover:border-neutral-700 cursor-pointer"
            >
              <div className="aspect-[4/3] w-full overflow-hidden rounded-xl bg-[#F5F5F7] dark:bg-[#17171B]">
                <SafeImage
                  src={cat.image}
                  alt={cat.name}
                  fallbackTitle={cat.name}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                />
              </div>
              <div className="mt-3 flex items-center justify-between gap-2 px-1 pb-0.5">
                <span className="text-xs sm:text-[13px] font-semibold text-neutral-950 dark:text-white group-hover:text-[#0066FF] transition-colors truncate">
                  {cat.name}
                </span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-neutral-400 group-hover:text-[#0066FF] group-hover:translate-x-0.5 transition-all" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 4. Featured Hardware Gallery (Tabbed) */}
      <section className="border-t border-neutral-200/80 bg-[#FAFAFB] dark:border-neutral-800/80 dark:bg-[#0B0B0E]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0066FF]">
                Curated lineup
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                Featured hardware
              </h2>
              <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
                {published.length} genuine products inspected, sealed, and ready for express dispatch.
              </p>
            </div>

            <div className="inline-flex items-center gap-1 rounded-full bg-neutral-200/70 p-1 dark:bg-neutral-900 self-start">
              {(
                [
                  ['trending', 'Trending'],
                  ['bestSellers', 'Best Sellers'],
                  ['newArrivals', 'New Arrivals'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCollectionTab(key)}
                  className={cn(
                    'rounded-full px-4 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer',
                    collectionTab === key
                      ? 'bg-neutral-950 text-white shadow-sm dark:bg-white dark:text-neutral-950'
                      : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 lg:gap-6">
            {displayedProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          <div className="mt-12 flex justify-center">
            <Button
              variant="outline"
              size="lg"
              className="rounded-full px-7"
              onClick={() => navigate({ page: 'catalog' })}
            >
              Explore all {published.length} products
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      {/* 5. Dual Editorial Spotlight Row */}
      {(audioSpotlight || gamingSpotlight) && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 lg:pt-24">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {audioSpotlight && (
              <div
                onClick={() => navigate({ page: 'product', productId: audioSpotlight.id })}
                className="group relative overflow-hidden rounded-3xl bg-[#F5F5F7] dark:bg-[#141417] border border-neutral-200/70 dark:border-neutral-800/70 cursor-pointer grid grid-cols-1 sm:grid-cols-2 items-stretch min-h-[300px]"
              >
                <div className="flex flex-col justify-between p-8">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0066FF]">
                      Studio Acoustics
                    </span>
                    <h3 className="mt-2 font-display text-2xl sm:text-3xl font-semibold tracking-tight text-neutral-950 dark:text-white leading-tight">
                      {audioSpotlight.name}
                    </h3>
                    <p className="mt-2 text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed line-clamp-2">
                      {audioSpotlight.shortTagline}
                    </p>
                  </div>
                  <div className="mt-6 flex items-center justify-between gap-4">
                    <span className="font-mono text-sm font-semibold text-neutral-950 dark:text-white tabular-nums">
                      From {formatINR(audioSpotlight.price)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0066FF] group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
                      Shop now <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
                <div className="relative min-h-[220px] sm:min-h-full overflow-hidden">
                  <SafeImage
                    src={MEDIA.prodHeadphones}
                    alt={audioSpotlight.name}
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                </div>
              </div>
            )}

            {gamingSpotlight && (
              <div
                onClick={() => navigate({ page: 'product', productId: gamingSpotlight.id })}
                className="group relative overflow-hidden rounded-3xl bg-neutral-950 text-white cursor-pointer grid grid-cols-1 sm:grid-cols-2 items-stretch min-h-[300px]"
              >
                <div className="flex flex-col justify-between p-8">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-400">
                      Next-Gen Play
                    </span>
                    <h3 className="mt-2 font-display text-2xl sm:text-3xl font-semibold tracking-tight leading-tight">
                      {gamingSpotlight.name}
                    </h3>
                    <p className="mt-2 text-xs sm:text-sm text-neutral-300 leading-relaxed line-clamp-2">
                      {gamingSpotlight.shortTagline}
                    </p>
                  </div>
                  <div className="mt-6 flex items-center justify-between gap-4">
                    <span className="font-mono text-sm font-semibold text-white tabular-nums">
                      From {formatINR(gamingSpotlight.price)}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-400 group-hover:translate-x-0.5 transition-transform whitespace-nowrap">
                      Shop now <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
                <div className="relative min-h-[220px] sm:min-h-full overflow-hidden">
                  <SafeImage
                    src={MEDIA.prodGaming}
                    alt={gamingSpotlight.name}
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                  />
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 6. Exclusive Seasonal Campaign Banner */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="relative overflow-hidden rounded-3xl bg-[#0A0A0D] text-white grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center p-8 sm:p-12 lg:p-16 relative z-10">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-400">
              Limited campaign
            </p>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight leading-[1.08] [text-wrap:balance]">
              {settings.dealBannerTitle || 'Year-End Flagship Upgrade'}
            </h2>
            <p className="mt-4 text-sm sm:text-base text-neutral-300 leading-relaxed max-w-md">
              {settings.dealBannerSubtitle ||
                'Save up to ₹24,000 on selected laptops, smartphones, and studio audio with code VOLTRA10.'}
            </p>

            {/* Architectural Countdown Readout */}
            <div className="mt-7 flex items-center gap-6 font-mono tabular-nums">
              {[
                [timer.hours, 'HRS'],
                [timer.mins, 'MIN'],
                [timer.secs, 'SEC'],
              ].map(([val, label]) => (
                <div key={label} className="flex flex-col">
                  <span className="text-2xl sm:text-3xl font-semibold text-white tracking-tight">
                    {val}
                  </span>
                  <span className="text-[10px] tracking-[0.14em] text-neutral-400">{label}</span>
                </div>
              ))}
            </div>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate({ page: 'catalog', dealsOnly: true })}
                className="inline-flex h-12 items-center gap-2 rounded-full bg-[#0066FF] px-7 text-sm font-semibold text-white hover:bg-[#0052CC] transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-[0_8px_24px_-6px_rgba(0,102,255,0.6)]"
              >
                Shop deals
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleCopyCoupon}
                className="inline-flex h-12 items-center gap-2 rounded-full border border-white/20 bg-white/5 px-6 text-sm font-mono text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4 text-neutral-300" />}
                VOLTRA10
              </button>
            </div>

            {featuredSpotlight && (
              <p className="mt-7 text-xs text-neutral-400">
                Featured: {featuredSpotlight.name} ·{' '}
                <span className="font-mono tabular-nums text-neutral-200">
                  {formatINR(featuredSpotlight.price)}
                </span>
              </p>
            )}
          </div>
          <div className="lg:col-span-6 relative min-h-[280px] lg:min-h-full bg-neutral-900 overflow-hidden">
            <SafeImage
              src={MEDIA.prodMacbook}
              alt="Flagship workstation promotion"
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#0A0A0D] to-transparent hidden lg:block" />
          </div>
        </div>
      </section>

      {/* 7. Authorized Brand Partners */}
      <section className="border-t border-neutral-200/80 dark:border-neutral-800/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-8">
            <h2 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-neutral-950 dark:text-white">
              Authorized brand partners
            </h2>
            <span className="text-xs text-neutral-500">Direct manufacturer sourcing · Official India warranty</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {brands.slice(0, 10).map((brand) => (
              <button
                key={brand.id}
                type="button"
                onClick={() => navigate({ page: 'catalog', brand: brand.name })}
                className="group rounded-2xl border border-neutral-200/80 bg-neutral-50/50 py-5 px-4 text-center font-display text-[15px] font-semibold tracking-tight text-neutral-700 hover:border-[#0066FF] hover:bg-white hover:text-[#0066FF] hover:shadow-sm transition-all dark:border-neutral-800 dark:bg-neutral-900/30 dark:text-neutral-300 dark:hover:border-[#0066FF] dark:hover:bg-neutral-900 dark:hover:text-blue-400 cursor-pointer"
              >
                {brand.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Customer Testimonials */}
      <section className="border-t border-neutral-200/80 bg-[#FAFAFB] dark:border-neutral-800/80 dark:bg-[#0B0B0E]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-12">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#0066FF]">
                Verified buyers
              </p>
              <h2 className="mt-2 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                Trusted by creators & engineers
              </h2>
            </div>
            <span className="font-mono text-xs text-neutral-500 tabular-nums">
              4.8 / 5.0 average across verified deliveries
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {TESTIMONIALS.map((item) => (
              <blockquote
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-neutral-200/80 bg-white p-7 dark:border-neutral-800/80 dark:bg-[#0E0E11]"
              >
                <div>
                  <div className="text-amber-400 text-xs tracking-widest mb-5" aria-label={`${item.rating} out of 5 stars`}>
                    {'★'.repeat(item.rating)}
                  </div>
                  <p className="text-[15px] leading-relaxed text-neutral-800 dark:text-neutral-200">
                    “{item.quote}”
                  </p>
                </div>
                <footer className="mt-8 flex items-center gap-3.5 pt-5 border-t border-neutral-100 dark:border-neutral-800/80">
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-neutral-950 font-display text-xs font-semibold text-white dark:bg-white dark:text-neutral-950 shrink-0">
                    {item.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-neutral-950 dark:text-white truncate">
                      {item.name}
                    </div>
                    <div className="text-xs text-neutral-500 truncate">
                      {item.role} · {item.company}
                    </div>
                  </div>
                </footer>
              </blockquote>
            ))}
          </div>
        </div>
      </section>

      {/* 9. Newsletter Subscription Band */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 lg:py-20">
        <div className="rounded-3xl bg-neutral-950 text-white px-8 py-12 sm:px-12 sm:py-14 flex flex-col lg:flex-row lg:items-center justify-between gap-8 dark:bg-neutral-900">
          <div className="max-w-lg">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-400">
              Private list
            </p>
            <h2 className="mt-2 font-display text-2xl sm:text-3xl font-semibold tracking-tight">
              Early access to flagship drops.
            </h2>
            <p className="mt-2 text-sm text-neutral-300 leading-relaxed">
              Release alerts, instant bank cashback events, and studio-grade restocks. Zero clutter.
            </p>
          </div>
          <form onSubmit={handleSubscribe} className="flex w-full max-w-md flex-col sm:flex-row gap-2.5">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              aria-label="Email address"
              className="h-12 flex-1 rounded-full bg-white/10 border border-white/15 px-5 text-sm text-white placeholder:text-neutral-400 focus:outline-none focus:border-blue-400 transition-colors"
            />
            <button
              type="submit"
              disabled={submitting}
              className="h-12 rounded-full bg-white px-7 text-sm font-semibold text-neutral-950 hover:bg-neutral-200 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {submitting ? 'Joining...' : 'Subscribe'}
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
