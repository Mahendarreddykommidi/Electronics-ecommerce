import { useMemo, useState } from 'react';
import { ChevronRight, LayoutGrid, List, SlidersHorizontal, X } from 'lucide-react';
import type { Brand, Category, Product } from '../../types';
import { useStore } from '../../store/useStore';
import { calcDiscountPercent, cn, formatINR } from '../../lib/utils';
import { ProductCard } from './ProductCard';
import { Button, Input, Select } from '../ui';

interface CatalogViewProps {
  products: Product[];
  categories: Category[];
  brands: Brand[];
  initialCategory?: string;
  initialBrand?: string;
  initialSearch?: string;
  dealsOnly?: boolean;
}

const PAGE_SIZE = 12;

export function CatalogView({
  products,
  categories,
  brands,
  initialCategory,
  initialBrand,
  initialSearch,
  dealsOnly: initialDealsOnly,
}: CatalogViewProps) {
  const { navigate } = useStore();
  const [selectedCategory, setSelectedCategory] = useState(initialCategory || 'all');
  const [selectedBrands, setSelectedBrands] = useState<string[]>(initialBrand ? [initialBrand] : []);
  const [searchText, setSearchText] = useState(initialSearch || '');
  const [maxPrice, setMaxPrice] = useState<number>(250000);
  const [minRating, setMinRating] = useState<number>(0);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [dealsOnly, setDealsOnly] = useState(Boolean(initialDealsOnly));
  const [sortBy, setSortBy] = useState<'popularity' | 'newest' | 'price-asc' | 'price-desc'>('popularity');
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');
  const [page, setPage] = useState(1);
  const [mobileFilters, setMobileFilters] = useState(false);

  const activeCategoryObj = categories.find((c) => c.id === selectedCategory);

  const toggleBrand = (name: string) => {
    setPage(1);
    setSelectedBrands((prev) =>
      prev.includes(name) ? prev.filter((b) => b !== name) : [...prev, name],
    );
  };

  const resetFilters = () => {
    setSelectedCategory('all');
    setSelectedBrands([]);
    setSearchText('');
    setMaxPrice(250000);
    setMinRating(0);
    setInStockOnly(false);
    setDealsOnly(false);
    setSortBy('popularity');
    setPage(1);
  };

  const hasActiveFilters =
    selectedCategory !== 'all' ||
    selectedBrands.length > 0 ||
    searchText.trim().length > 0 ||
    maxPrice < 250000 ||
    minRating > 0 ||
    inStockOnly ||
    dealsOnly;

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const result = products.filter((p) => {
      if (!p.published) return false;
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (selectedBrands.length > 0 && !selectedBrands.includes(p.brand)) return false;
      if (p.price > maxPrice) return false;
      if (p.rating < minRating) return false;
      if (inStockOnly && p.stock <= 0) return false;
      if (dealsOnly && calcDiscountPercent(p.price, p.originalPrice) < 8) return false;
      if (q) {
        const hay = `${p.name} ${p.brand} ${p.category} ${p.sku} ${p.shortTagline || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') return [...result].sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') return [...result].sort((a, b) => b.price - a.price);
    if (sortBy === 'newest') return [...result].sort((a, b) => Number(b.newArrival) - Number(a.newArrival));
    return [...result].sort((a, b) => b.reviewCount - a.reviewCount);
  }, [products, selectedCategory, selectedBrands, searchText, maxPrice, minRating, inStockOnly, dealsOnly, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const filterPanel = (
    <div className="space-y-7 text-sm">
      <div>
        <label className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-500 dark:text-neutral-400 mb-2.5">
          Search catalog
        </label>
        <Input
          value={searchText}
          onChange={(e) => {
            setSearchText(e.target.value);
            setPage(1);
          }}
          placeholder="Name, brand, SKU..."
          className="rounded-xl"
        />
      </div>

      <div className="border-t border-neutral-200/75 dark:border-neutral-800/75 pt-6">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-500 dark:text-neutral-400 mb-3">
          Categories
        </h3>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setPage(1);
            }}
            className={cn(
              'block w-full rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer',
              selectedCategory === 'all'
                ? 'bg-neutral-950 text-white font-semibold dark:bg-white dark:text-neutral-950'
                : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900',
            )}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                setSelectedCategory(cat.id);
                setPage(1);
              }}
              className={cn(
                'block w-full rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer',
                selectedCategory === cat.id
                  ? 'bg-neutral-950 text-white font-semibold dark:bg-white dark:text-neutral-950'
                  : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900',
              )}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      <div className="border-t border-neutral-200/75 dark:border-neutral-800/75 pt-6">
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-500 dark:text-neutral-400">
            Max price
          </h3>
          <span className="text-xs font-mono font-semibold tabular-nums text-neutral-950 dark:text-white">
            {formatINR(maxPrice)}
          </span>
        </div>
        <input
          type="range"
          min={5000}
          max={250000}
          step={5000}
          value={maxPrice}
          onChange={(e) => {
            setMaxPrice(Number(e.target.value));
            setPage(1);
          }}
          className="w-full accent-[#0066FF]"
        />
        <div className="flex justify-between font-mono text-[10px] text-neutral-400 tabular-nums mt-1.5">
          <span>₹5,000</span>
          <span>₹2,50,000</span>
        </div>
      </div>

      <div className="border-t border-neutral-200/75 dark:border-neutral-800/75 pt-6">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-500 dark:text-neutral-400 mb-3">
          Brands
        </h3>
        <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
          {brands.map((brand) => (
            <label key={brand.id} className="flex items-center gap-2.5 cursor-pointer text-xs text-neutral-700 hover:text-neutral-950 dark:text-neutral-300 dark:hover:text-white">
              <input
                type="checkbox"
                checked={selectedBrands.includes(brand.name)}
                onChange={() => toggleBrand(brand.name)}
                className="h-4 w-4 rounded border-neutral-300 accent-[#0066FF]"
              />
              <span>{brand.name}</span>
            </label>
          ))}
        </div>
      </div>

      <div className="border-t border-neutral-200/75 dark:border-neutral-800/75 pt-6">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-neutral-500 dark:text-neutral-400 mb-2.5">
          Rating
        </h3>
        <div className="space-y-1">
          {[0, 4.5, 4.7, 4.8].map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                setMinRating(val);
                setPage(1);
              }}
              className={cn(
                'block w-full rounded-xl px-3 py-1.5 text-left text-xs transition-colors cursor-pointer',
                minRating === val
                  ? 'bg-[#EBF3FF] text-[#0066FF] font-semibold dark:bg-blue-950/50 dark:text-blue-400'
                  : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900',
              )}
            >
              {val === 0 ? 'Any rating' : `${val}★ & above`}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2.5 pt-5 border-t border-neutral-200/75 dark:border-neutral-800/75 text-xs">
        <label className="flex items-center gap-2.5 cursor-pointer text-neutral-700 dark:text-neutral-300">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => {
              setInStockOnly(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 accent-[#0066FF]"
          />
          <span>In stock only</span>
        </label>
        <label className="flex items-center gap-2.5 cursor-pointer text-neutral-700 dark:text-neutral-300">
          <input
            type="checkbox"
            checked={dealsOnly}
            onChange={(e) => {
              setDealsOnly(e.target.checked);
              setPage(1);
            }}
            className="h-4 w-4 accent-[#0066FF]"
          />
          <span>Discounted deals (8%+)</span>
        </label>
      </div>

      <Button variant="outline" size="sm" onClick={resetFilters} className="w-full rounded-full">
        Reset filters
      </Button>
    </div>
  );

  return (
    <div className="bg-[#FAFAFB] dark:bg-[#09090B] min-h-screen">
      {/* Editorial Header Band */}
      <div className="border-b border-neutral-200/80 bg-white dark:border-neutral-800/80 dark:bg-[#0C0C0F]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-neutral-500 mb-5">
            <button
              type="button"
              onClick={() => navigate({ page: 'home' })}
              className="hover:text-neutral-950 dark:hover:text-white cursor-pointer"
            >
              Home
            </button>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="text-neutral-950 dark:text-white font-medium">
              {dealsOnly ? 'Exclusive Deals' : activeCategoryObj?.name || 'All Electronics'}
            </span>
          </nav>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-neutral-950 dark:text-white">
                {dealsOnly ? 'Exclusive Deals' : activeCategoryObj?.name || 'All Electronics'}
              </h1>
              <p className="mt-2.5 max-w-2xl text-sm text-neutral-600 dark:text-neutral-400">
                {activeCategoryObj?.description ||
                  'Explore authentic flagship smartphones, laptops, tablets, wearables, audio, and gaming hardware with official India warranty.'}
              </p>
            </div>
            <div className="font-mono text-xs text-neutral-500 tabular-nums shrink-0">
              {filtered.length} product{filtered.length === 1 ? '' : 's'}
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-[248px_1fr] gap-10">
          {/* Sticky Desktop Sidebar Filters */}
          <aside className="hidden lg:block lg:sticky lg:top-24 lg:self-start rounded-2xl border border-neutral-200/80 bg-white p-5 dark:border-neutral-800/80 dark:bg-[#0E0E11]">
            {filterPanel}
          </aside>

          {/* Main Listing */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
              <Button
                variant="outline"
                size="sm"
                className="lg:hidden rounded-full"
                onClick={() => setMobileFilters(true)}
              >
                <SlidersHorizontal className="h-4 w-4" />
                Filters
              </Button>

              <div className="flex items-center gap-2.5 ml-auto">
                <Select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="w-48 h-9 text-xs rounded-full"
                  aria-label="Sort products"
                >
                  <option value="popularity">Sort: Most Popular</option>
                  <option value="newest">Sort: Newest Arrivals</option>
                  <option value="price-asc">Price: Low to High</option>
                  <option value="price-desc">Price: High to Low</option>
                </Select>

                <div className="hidden sm:inline-flex items-center rounded-full border border-neutral-200 bg-white p-0.5 dark:border-neutral-800 dark:bg-[#0E0E11]">
                  <button
                    type="button"
                    onClick={() => setLayout('grid')}
                    aria-label="Grid view"
                    className={cn(
                      'p-1.5 rounded-full cursor-pointer transition-colors',
                      layout === 'grid'
                        ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                        : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white',
                    )}
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLayout('list')}
                    aria-label="List view"
                    className={cn(
                      'p-1.5 rounded-full cursor-pointer transition-colors',
                      layout === 'list'
                        ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                        : 'text-neutral-500 hover:text-neutral-900 dark:hover:text-white',
                    )}
                  >
                    <List className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive Active Filter Clear Controls */}
            {hasActiveFilters && (
              <div className="mb-6 flex flex-wrap items-center gap-2">
                {selectedCategory !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setSelectedCategory('all')}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white border border-neutral-200 px-3 py-1 text-xs font-medium text-neutral-800 hover:border-neutral-400 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-200 cursor-pointer"
                  >
                    {activeCategoryObj?.name || selectedCategory}
                    <X className="h-3 w-3 text-neutral-400" />
                  </button>
                )}
                {selectedBrands.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => toggleBrand(b)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white border border-neutral-200 px-3 py-1 text-xs font-medium text-neutral-800 hover:border-neutral-400 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-200 cursor-pointer"
                  >
                    {b}
                    <X className="h-3 w-3 text-neutral-400" />
                  </button>
                ))}
                {searchText.trim() && (
                  <button
                    type="button"
                    onClick={() => setSearchText('')}
                    className="inline-flex items-center gap-1.5 rounded-full bg-white border border-neutral-200 px-3 py-1 text-xs font-medium text-neutral-800 hover:border-neutral-400 dark:bg-neutral-900 dark:border-neutral-800 dark:text-neutral-200 cursor-pointer"
                  >
                    “{searchText.trim()}”
                    <X className="h-3 w-3 text-neutral-400" />
                  </button>
                )}
                {dealsOnly && (
                  <button
                    type="button"
                    onClick={() => setDealsOnly(false)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF3FF] px-3 py-1 text-xs font-medium text-[#0066FF] dark:bg-blue-950/50 dark:text-blue-400 cursor-pointer"
                  >
                    Deals (8%+)
                    <X className="h-3 w-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-xs font-medium text-neutral-500 hover:text-neutral-950 dark:hover:text-white underline underline-offset-4 ml-1 cursor-pointer"
                >
                  Clear all
                </button>
              </div>
            )}

            {paginated.length === 0 ? (
              <div className="rounded-2xl border border-neutral-200/80 bg-white dark:border-neutral-800 dark:bg-[#0E0E11] py-20 px-6 text-center">
                <h2 className="font-display text-lg font-semibold text-neutral-950 dark:text-white">
                  No products match your filters
                </h2>
                <p className="mt-2 text-sm text-neutral-500">
                  Try broadening your price ceiling, brand selection, or search phrase.
                </p>
                <Button variant="primary" size="md" onClick={resetFilters} className="mt-6 rounded-full">
                  Reset all filters
                </Button>
              </div>
            ) : layout === 'grid' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 lg:gap-6">
                {paginated.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                {paginated.map((p) => (
                  <ProductCard key={p.id} product={p} layout="list" />
                ))}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-12 flex items-center justify-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                {Array.from({ length: totalPages }).map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setPage(i + 1)}
                    className={cn(
                      'h-9 w-9 rounded-full text-xs font-semibold tabular-nums cursor-pointer transition-colors',
                      safePage === i + 1
                        ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                        : 'text-neutral-600 hover:bg-neutral-200/70 dark:text-neutral-400 dark:hover:bg-neutral-900',
                    )}
                  >
                    {i + 1}
                  </button>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  className="rounded-full"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {mobileFilters && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileFilters(false)} />
          <div className="relative ml-auto w-80 max-w-[85vw] h-full overflow-y-auto bg-white dark:bg-neutral-950 p-6 shadow-2xl border-l border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between mb-6">
              <span className="font-display text-lg font-semibold">Filters</span>
              <button type="button" onClick={() => setMobileFilters(false)} className="p-1 cursor-pointer">
                <X className="h-5 w-5" />
              </button>
            </div>
            {filterPanel}
          </div>
        </div>
      )}
    </div>
  );
}
