import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import type { HeroSlide, Product } from '../../types';
import { useStore } from '../../store/useStore';
import { Button, SafeImage } from '../ui';
import { cn, formatINR } from '../../lib/utils';

const SLIDE_DURATION_MS = 5500;

const CHAPTER_LABELS: Record<string, string> = {
  smartphones: 'Smartphones',
  laptops: 'Laptops',
  gaming: 'Gaming',
  audio: 'Audio',
  smarthome: 'Smart Home',
  tablets: 'Tablets',
  smartwatches: 'Wearables',
  accessories: 'Accessories',
  deals: 'Deals',
};

function getChapterLabel(slide: HeroSlide): string {
  const key = slide.ctaPrimaryTarget?.toLowerCase();
  if (key && CHAPTER_LABELS[key]) return CHAPTER_LABELS[key];
  const short = slide.ctaPrimaryLabel.replace(/^Shop\s+/i, '').trim();
  return short || slide.title.split(' ').slice(0, 2).join(' ');
}

export function HeroCarousel({
  slides,
  products = [],
}: {
  slides: HeroSlide[];
  products?: Product[];
}) {
  const { navigate } = useStore();
  const activeSlides = useMemo(
    () => slides.filter((s) => s.active).sort((a, b) => a.order - b.order),
    [slides],
  );

  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [manualPaused, setManualPaused] = useState(false);
  const [direction, setDirection] = useState<1 | -1>(1);
  const touchStartX = useRef<number | null>(null);

  const count = activeSlides.length;
  const safeIndex = count > 0 ? index % count : 0;
  const current = activeSlides[safeIndex];
  const isPaused = hovered || manualPaused;

  useEffect(() => {
    if (isPaused || count <= 1) return;
    const timer = setInterval(() => {
      setDirection(1);
      setIndex((i) => (i + 1) % count);
    }, SLIDE_DURATION_MS);
    return () => clearInterval(timer);
  }, [isPaused, count, safeIndex]);

  const currentHighlight = useMemo(() => {
    if (!current || products.length === 0) return null;
    const target = current.ctaPrimaryTarget;
    const matching =
      target === 'deals' || target === 'all'
        ? products.filter((p) => p.published && p.featured)
        : products.filter((p) => p.published && p.category === target);
    if (matching.length === 0) return null;
    const minPrice = Math.min(...matching.map((p) => p.price));
    const lead = matching.find((p) => p.featured) || matching[0];
    return { count: matching.length, minPrice, leadName: lead.name, leadId: lead.id };
  }, [current, products]);

  if (!current) return null;

  const isDark = current.theme === 'dark';

  const jumpTo = (nextIdx: number) => {
    const normalized = (nextIdx + count) % count;
    if (normalized === safeIndex) return;
    setDirection(normalized > safeIndex ? 1 : -1);
    setIndex(normalized);
  };

  const goTo = (target: string) => {
    if (target === 'deals') {
      navigate({ page: 'catalog', dealsOnly: true });
    } else if (target === 'all') {
      navigate({ page: 'catalog' });
    } else {
      navigate({ page: 'catalog', category: target });
    }
  };

  return (
    <section
      className={cn(
        'relative w-full overflow-hidden select-none',
        isDark ? 'bg-[#060608]' : 'bg-[#F4F5F7] dark:bg-[#060608]',
      )}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') jumpTo(safeIndex + 1);
        if (e.key === 'ArrowLeft') jumpTo(safeIndex - 1);
      }}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const delta = e.changedTouches[0].clientX - touchStartX.current;
        if (Math.abs(delta) > 48) {
          jumpTo(delta < 0 ? safeIndex + 1 : safeIndex - 1);
        }
        touchStartX.current = null;
      }}
      tabIndex={0}
      aria-roledescription="carousel"
      aria-label="Featured technology launches"
    >
      <div className="relative h-[540px] sm:h-[620px] lg:h-[680px] xl:h-[720px] w-full">
        {/* Background Media Stage with subtle Ken Burns drift */}
        <AnimatePresence mode="sync" initial={false}>
          <motion.div
            key={current.id}
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{
              opacity: { duration: 0.75, ease: [0.16, 1, 0.3, 1] },
              scale: { duration: SLIDE_DURATION_MS / 1000 + 0.8, ease: 'linear' },
            }}
            className="absolute inset-0 will-change-transform"
          >
            <SafeImage
              src={current.image}
              alt={current.title}
              fallbackTitle={current.title}
              className="h-full w-full object-cover object-center sm:object-[62%_center]"
            />
          </motion.div>
        </AnimatePresence>

        {/* Multi-layer editorial scrim for crisp contrast without muting product highlights */}
        <div
          className={cn(
            'pointer-events-none absolute inset-0 transition-colors duration-700',
            isDark
              ? 'bg-gradient-to-r from-[#060608]/92 via-[#060608]/60 to-transparent'
              : 'bg-gradient-to-r from-[#F7F8FA]/95 via-[#F7F8FA]/72 to-transparent dark:from-[#060608]/92 dark:via-[#060608]/65 dark:to-transparent',
          )}
        />
        <div
          className={cn(
            'pointer-events-none absolute inset-0 transition-colors duration-700',
            isDark
              ? 'bg-gradient-to-t from-[#060608]/90 via-transparent to-[#060608]/30'
              : 'bg-gradient-to-t from-[#E8EAEE]/85 via-transparent to-white/25 dark:from-[#060608]/90 dark:via-transparent dark:to-[#060608]/35',
          )}
        />
        {/* Subtle directional edge glow accent on dark slides */}
        {isDark && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 top-1/4 h-[420px] w-[420px] rounded-full bg-[#0066FF]/12 blur-[110px]"
          />
        )}

        {/* Foreground Editorial Copy */}
        <div className="relative z-10 mx-auto flex h-full max-w-7xl flex-col justify-center px-4 pb-24 pt-10 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-end gap-8">
            <div className="lg:col-span-7 xl:col-span-6">
              <AnimatePresence mode="wait" custom={direction}>
                <motion.div
                  key={`copy-${current.id}`}
                  custom={direction}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
                >
                  {/* Clean unboxed editorial chapter kicker */}
                  <div
                    className={cn(
                      'mb-5 flex items-center gap-3 text-xs font-medium tracking-wide',
                      isDark ? 'text-blue-400' : 'text-[#0066FF] dark:text-blue-400',
                    )}
                  >
                    <span className="font-mono tabular-nums opacity-85">
                      0{safeIndex + 1}
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'h-px w-8',
                        isDark ? 'bg-blue-400/50' : 'bg-[#0066FF]/45 dark:bg-blue-400/50',
                      )}
                    />
                    <span className="truncate">
                      {current.badge || getChapterLabel(current)}
                    </span>
                  </div>

                  {/* Display Headline */}
                  <h1
                    className={cn(
                      'font-display font-semibold tracking-[-0.03em] leading-[1.04] [text-wrap:balance]',
                      isDark ? 'text-white' : 'text-neutral-950 dark:text-white',
                    )}
                    style={{ fontSize: 'clamp(2.4rem, 4.8vw, 4.35rem)' }}
                  >
                    {current.title}
                  </h1>

                  {/* Refined lead copy */}
                  <p
                    className={cn(
                      'mt-5 max-w-lg text-[15px] sm:text-base leading-[1.65]',
                      isDark ? 'text-neutral-300' : 'text-neutral-600 dark:text-neutral-300',
                    )}
                  >
                    {current.subtitle}
                  </p>

                  {/* Primary & secondary CTAs */}
                  <div className="mt-9 flex flex-wrap items-center gap-4 sm:gap-6">
                    <Button
                      variant="primary"
                      size="lg"
                      onClick={() => goTo(current.ctaPrimaryTarget)}
                      className="group/cta h-12 rounded-full px-7 shadow-[0_8px_30px_-8px_rgba(0,102,255,0.55)] hover:shadow-[0_12px_36px_-8px_rgba(0,102,255,0.7)]"
                    >
                      {current.ctaPrimaryLabel}
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover/cta:translate-x-0.5" />
                    </Button>

                    <button
                      type="button"
                      onClick={() => goTo(current.ctaSecondaryTarget)}
                      className={cn(
                        'group/sec inline-flex items-center gap-2 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b',
                        isDark
                          ? 'border-white/30 text-white hover:border-white'
                          : 'border-neutral-900/25 text-neutral-900 hover:border-neutral-950 dark:border-white/30 dark:text-white dark:hover:border-white',
                      )}
                    >
                      {current.ctaSecondaryLabel}
                      <ArrowRight className="h-3.5 w-3.5 opacity-60 transition-transform duration-200 group-hover/sec:translate-x-0.5 group-hover/sec:opacity-100" />
                    </button>
                  </div>

                  {/* Quiet live catalog anchor */}
                  {currentHighlight && (
                    <div
                      className={cn(
                        'mt-9 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums',
                        isDark ? 'text-neutral-400' : 'text-neutral-600 dark:text-neutral-400',
                      )}
                    >
                      <span>
                        Starting from{' '}
                        <strong
                          className={cn(
                            'font-semibold',
                            isDark ? 'text-white' : 'text-neutral-950 dark:text-white',
                          )}
                        >
                          {formatINR(currentHighlight.minPrice)}
                        </strong>
                      </span>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => navigate({ page: 'product', productId: currentHighlight.leadId })}
                        className={cn(
                          'hover:underline underline-offset-4 cursor-pointer',
                          isDark ? 'text-neutral-300 hover:text-white' : 'text-neutral-800 hover:text-neutral-950 dark:text-neutral-300',
                        )}
                      >
                        Featured: {currentHighlight.leadName}
                      </button>
                    </div>
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Bottom Architectural Chapter Navigation Rail */}
        {count > 1 && (
          <div
            className={cn(
              'absolute inset-x-0 bottom-0 z-20 border-t backdrop-blur-md transition-colors duration-500',
              isDark
                ? 'border-white/10 bg-black/35'
                : 'border-neutral-900/10 bg-white/55 dark:border-white/10 dark:bg-black/40',
            )}
          >
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex items-stretch justify-between gap-4">
              {/* Chapter Tabs with live animated progress bar */}
              <div className="flex flex-1 items-stretch overflow-x-auto no-scrollbar">
                {activeSlides.map((s, i) => {
                  const active = i === safeIndex;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => jumpTo(i)}
                      aria-label={`Slide ${i + 1}: ${s.title}`}
                      aria-current={active ? 'true' : undefined}
                      className={cn(
                        'relative flex-1 min-w-[56px] sm:min-w-[120px] py-4 pr-4 text-left transition-opacity cursor-pointer group',
                        active ? 'opacity-100' : 'opacity-50 hover:opacity-85',
                      )}
                    >
                      {/* Top hairline progress track */}
                      <span
                        className={cn(
                          'absolute left-0 right-4 top-0 h-[2px] overflow-hidden',
                          isDark ? 'bg-white/15' : 'bg-neutral-900/10 dark:bg-white/15',
                        )}
                      >
                        {active && (
                          <motion.span
                            key={`prog-${current.id}-${isPaused ? 'p' : 'r'}`}
                            initial={{ scaleX: isPaused ? 1 : 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{
                              duration: isPaused ? 0 : SLIDE_DURATION_MS / 1000,
                              ease: 'linear',
                            }}
                            style={{ transformOrigin: '0% 50%' }}
                            className="block h-full w-full bg-[#0066FF]"
                          />
                        )}
                      </span>

                      <div className="flex items-baseline gap-2 whitespace-nowrap">
                        <span
                          className={cn(
                            'font-mono text-[11px] tabular-nums',
                            isDark ? 'text-neutral-300' : 'text-neutral-600 dark:text-neutral-300',
                          )}
                        >
                          0{i + 1}
                        </span>
                        <span
                          className={cn(
                            'hidden sm:inline text-xs font-medium tracking-tight truncate',
                            isDark ? 'text-white' : 'text-neutral-950 dark:text-white',
                          )}
                        >
                          {getChapterLabel(s)}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Discreet Playback & Prev/Next Controls */}
              <div className="hidden sm:flex items-center gap-1 py-2 pl-4 border-l border-current/10 shrink-0">
                <button
                  type="button"
                  onClick={() => setManualPaused((p) => !p)}
                  aria-label={manualPaused ? 'Play carousel' : 'Pause carousel'}
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-full transition-colors cursor-pointer',
                    isDark
                      ? 'text-white/75 hover:bg-white/10 hover:text-white'
                      : 'text-neutral-700 hover:bg-black/5 hover:text-neutral-950 dark:text-white/75 dark:hover:bg-white/10',
                  )}
                >
                  {manualPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => jumpTo(safeIndex - 1)}
                  aria-label="Previous slide"
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-full transition-colors cursor-pointer',
                    isDark
                      ? 'text-white/75 hover:bg-white/10 hover:text-white'
                      : 'text-neutral-700 hover:bg-black/5 hover:text-neutral-950 dark:text-white/75 dark:hover:bg-white/10',
                  )}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => jumpTo(safeIndex + 1)}
                  aria-label="Next slide"
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-full transition-colors cursor-pointer',
                    isDark
                      ? 'text-white/75 hover:bg-white/10 hover:text-white'
                      : 'text-neutral-700 hover:bg-black/5 hover:text-neutral-950 dark:text-white/75 dark:hover:bg-white/10',
                  )}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
