import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Heart,
  Menu,
  Moon,
  Search,
  ShoppingBag,
  Sun,
  User,
  X,
  ArrowRight,
  GitCompare,
  Shield,
} from 'lucide-react';
import { useStore } from '../../store/useStore';
import type { Category, Product, StoreSettings, UserProfile } from '../../types';
import { cn, formatINR } from '../../lib/utils';
import { SafeImage } from '../ui';

interface HeaderProps {
  products: Product[];
  categories: Category[];
  settings: StoreSettings;
  user: UserProfile | null;
  isAdmin: boolean;
  onOpenAuth: () => void;
}

const POPULAR_SEARCHES = ['iPhone 16 Pro Max', 'MacBook Pro M4', 'Sony WH-1000XM5', 'PS5 Pro', 'Galaxy S25 Ultra'];

export function Header({ products, categories, settings, user, isAdmin, onOpenAuth }: HeaderProps) {
  const {
    route,
    navigate,
    cart,
    setCartOpen,
    wishlist,
    compareIds,
    recentSearches,
    pushRecentSearch,
    clearRecentSearches,
    darkMode,
    toggleDarkMode,
    announcementDismissed,
    dismissAnnouncement,
  } = useStore();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [megaOpen, setMegaOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const cartCount = useMemo(() => cart.reduce((sum, i) => sum + i.quantity, 0), [cart]);

  useEffect(() => {
    if (searchOpen) {
      const id = setTimeout(() => searchInputRef.current?.focus(), 60);
      return () => clearTimeout(id);
    }
  }, [searchOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setMegaOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const suggestions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return products.slice(0, 5);
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q),
      )
      .slice(0, 6);
  }, [products, searchQuery]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    pushRecentSearch(q);
    setSearchOpen(false);
    navigate({ page: 'catalog', search: q });
  };

  const navItems: { label: string; action: () => void; active?: boolean }[] = [
    {
      label: 'Smartphones',
      action: () => navigate({ page: 'catalog', category: 'smartphones' }),
      active: route.page === 'catalog' && route.category === 'smartphones',
    },
    {
      label: 'Laptops',
      action: () => navigate({ page: 'catalog', category: 'laptops' }),
      active: route.page === 'catalog' && route.category === 'laptops',
    },
    {
      label: 'Audio',
      action: () => navigate({ page: 'catalog', category: 'audio' }),
      active: route.page === 'catalog' && route.category === 'audio',
    },
    {
      label: 'Gaming',
      action: () => navigate({ page: 'catalog', category: 'gaming' }),
      active: route.page === 'catalog' && route.category === 'gaming',
    },
    {
      label: 'Deals',
      action: () => navigate({ page: 'catalog', dealsOnly: true }),
      active: route.page === 'catalog' && route.dealsOnly === true,
    },
  ];

  return (
    <>
      {!announcementDismissed && settings.announcementText && (
        <div className="bg-neutral-950 text-neutral-100 dark:bg-neutral-900 border-b border-neutral-800">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-1.5 sm:px-6 lg:px-8 text-xs">
            <span className="truncate">{settings.announcementText}</span>
            <button
              type="button"
              onClick={dismissAnnouncement}
              aria-label="Dismiss announcement"
              className="shrink-0 p-1 text-neutral-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <header
        className="sticky top-0 z-40 border-b border-neutral-200/75 bg-white/85 backdrop-blur-xl dark:border-neutral-800/75 dark:bg-[#09090B]/85"
        onMouseLeave={() => setMegaOpen(false)}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Clean single-line brand wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-neutral-700 hover:bg-neutral-100 lg:hidden dark:text-neutral-300 dark:hover:bg-neutral-900 cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'home' })}
              className="font-display text-xl font-bold tracking-tight text-neutral-950 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              {settings.storeName || 'Voltra'}
            </button>
          </div>

          {/* Zone 2: Clean single-line navigation links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.action}
                className={cn(
                  'relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                  item.active
                    ? 'text-neutral-950 dark:text-white'
                    : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white',
                )}
              >
                {item.label}
                {item.active && (
                  <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-[#0066FF]" />
                )}
              </button>
            ))}
            <button
              type="button"
              onMouseEnter={() => setMegaOpen(true)}
              onClick={() => setMegaOpen((v) => !v)}
              className="inline-flex items-center gap-1 py-1 text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              More
              <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', megaOpen && 'rotate-180')} />
            </button>
          </nav>

          {/* Zone 3: Essential commerce utility actions */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search products"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-full px-2.5 sm:px-3.5 sm:bg-neutral-100/90 text-neutral-700 hover:bg-neutral-200/80 dark:sm:bg-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 cursor-pointer transition-colors"
            >
              <Search className="h-[17px] w-[17px] shrink-0" />
              <span className="hidden md:inline text-xs text-neutral-500 dark:text-neutral-400 whitespace-nowrap">
                Search
              </span>
              <span className="hidden lg:inline font-mono text-[10px] text-neutral-400 pl-1">
                ⌘K
              </span>
            </button>

            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className="hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-lg text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900 cursor-pointer"
            >
              {darkMode ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
            </button>

            {compareIds.length > 0 && (
              <button
                type="button"
                onClick={() => navigate({ page: 'compare' })}
                aria-label="Compare products"
                className="relative hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-lg text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900 cursor-pointer"
              >
                <GitCompare className="h-[18px] w-[18px]" />
                <span className="absolute right-1.5 top-1.5 text-[10px] font-semibold tabular-nums text-[#0066FF]">
                  {compareIds.length}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => navigate({ page: 'account', tab: 'wishlist' })}
              aria-label="Wishlist"
              className="relative hidden sm:inline-flex h-10 w-10 items-center justify-center rounded-lg text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900 cursor-pointer"
            >
              <Heart className="h-[18px] w-[18px]" />
              {wishlist.length > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-neutral-950 px-1 text-[10px] font-semibold text-white tabular-nums dark:bg-white dark:text-neutral-950">
                  {wishlist.length}
                </span>
              )}
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => navigate({ page: 'admin', tab: 'overview' })}
                aria-label="Admin dashboard"
                className="hidden md:inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-medium text-neutral-700 hover:bg-neutral-100 dark:text-neutral-200 dark:hover:bg-neutral-900 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Shield className="h-3.5 w-3.5 text-[#0066FF]" />
                Admin
              </button>
            )}

            <button
              type="button"
              onClick={() => (user ? navigate({ page: 'account', tab: 'orders' }) : onOpenAuth())}
              aria-label={user ? 'Account' : 'Sign in'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900 cursor-pointer"
            >
              <User className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Shopping bag (${cartCount})`}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-neutral-950 px-4 text-sm font-medium text-white hover:bg-[#0066FF] dark:bg-white dark:text-neutral-950 dark:hover:bg-[#0066FF] dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="tabular-nums font-mono text-xs font-semibold">{cartCount}</span>
            </button>
          </div>
        </div>

        {/* Desktop Mega Menu */}
        {megaOpen && (
          <div className="hidden lg:block border-t border-neutral-200 bg-white dark:border-neutral-800 dark:bg-[#09090B]">
            <div className="mx-auto max-w-7xl px-8 py-8 grid grid-cols-4 gap-8">
              <div className="col-span-3 grid grid-cols-4 gap-5">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setMegaOpen(false);
                      navigate({ page: 'catalog', category: cat.id });
                    }}
                    className="group text-left cursor-pointer"
                  >
                    <div className="aspect-[16/10] w-full overflow-hidden rounded-lg bg-neutral-100 dark:bg-neutral-900 mb-2.5">
                      <SafeImage
                        src={cat.image}
                        alt={cat.name}
                        fallbackTitle={cat.name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    </div>
                    <div className="text-sm font-semibold text-neutral-950 dark:text-white group-hover:text-[#0066FF] transition-colors">
                      {cat.name}
                    </div>
                    <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400 line-clamp-1">
                      {cat.description}
                    </p>
                  </button>
                ))}
              </div>
              <div className="border-l border-neutral-200 dark:border-neutral-800 pl-8 flex flex-col justify-between">
                <div>
                  <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-3">
                    Quick links
                  </p>
                  <ul className="space-y-2.5 text-sm">
                    <li>
                      <button
                        type="button"
                        onClick={() => {
                          setMegaOpen(false);
                          navigate({ page: 'catalog' });
                        }}
                        className="text-neutral-800 hover:text-[#0066FF] dark:text-neutral-200 cursor-pointer"
                      >
                        Shop All Electronics
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => {
                          setMegaOpen(false);
                          navigate({ page: 'compare' });
                        }}
                        className="text-neutral-800 hover:text-[#0066FF] dark:text-neutral-200 cursor-pointer"
                      >
                        Compare Specifications
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => {
                          setMegaOpen(false);
                          navigate({ page: 'account', tab: 'track' });
                        }}
                        className="text-neutral-800 hover:text-[#0066FF] dark:text-neutral-200 cursor-pointer"
                      >
                        Track an Order
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => {
                          setMegaOpen(false);
                          navigate({ page: 'support', section: 'contact' });
                        }}
                        className="text-neutral-800 hover:text-[#0066FF] dark:text-neutral-200 cursor-pointer"
                      >
                        Support & Warranty
                      </button>
                    </li>
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMegaOpen(false);
                    navigate({ page: 'catalog', dealsOnly: true });
                  }}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0066FF] hover:underline cursor-pointer"
                >
                  Explore seasonal deals <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Search Overlay with Autocomplete & History */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-start justify-center pt-16 sm:pt-24 px-4"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="w-full max-w-2xl rounded-xl border border-neutral-200 bg-white shadow-2xl overflow-hidden dark:border-neutral-800 dark:bg-neutral-950"
            onClick={(e) => e.stopPropagation()}
          >
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-3 border-b border-neutral-200 px-4 py-3 dark:border-neutral-800">
              <Search className="h-5 w-5 text-neutral-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search smartphones, laptops, brands, or SKU..."
                className="w-full bg-transparent text-sm text-neutral-950 placeholder:text-neutral-400 focus:outline-none dark:text-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                Close
              </button>
            </form>

            <div className="max-h-[70vh] overflow-y-auto p-4 space-y-5">
              {!searchQuery && recentSearches.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-neutral-500">Recent searches</span>
                    <button
                      type="button"
                      onClick={clearRecentSearches}
                      className="text-xs text-neutral-500 hover:text-neutral-900 dark:hover:text-white cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          setSearchQuery(term);
                          pushRecentSearch(term);
                          setSearchOpen(false);
                          navigate({ page: 'catalog', search: term });
                        }}
                        className="rounded-md bg-neutral-100 px-3 py-1.5 text-xs font-medium text-neutral-800 hover:bg-neutral-200 dark:bg-neutral-900 dark:text-neutral-200 dark:hover:bg-neutral-800 cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <span className="block text-xs font-medium text-neutral-500 mb-2">
                  {searchQuery ? `Results for "${searchQuery}"` : 'Suggested flagships'}
                </span>
                {suggestions.length === 0 ? (
                  <div className="py-8 text-center text-sm text-neutral-500">
                    No matching products found. Try searching for a brand like Apple, Sony, or Samsung.
                  </div>
                ) : (
                  <div className="divide-y divide-neutral-100 dark:divide-neutral-900">
                    {suggestions.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          pushRecentSearch(p.name);
                          setSearchOpen(false);
                          navigate({ page: 'product', productId: p.id });
                        }}
                        className="w-full flex items-center gap-4 py-2.5 px-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-900 text-left cursor-pointer transition-colors"
                      >
                        <SafeImage
                          src={p.images[0]}
                          alt={p.name}
                          className="h-12 w-12 rounded-md object-cover bg-neutral-100 dark:bg-neutral-900 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-neutral-950 dark:text-white">
                            {p.name}
                          </div>
                          <div className="text-xs text-neutral-500">
                            {p.brand} · {p.category} · {p.sku}
                          </div>
                        </div>
                        <div className="text-sm font-semibold tabular-nums text-neutral-950 dark:text-white shrink-0">
                          {formatINR(p.price)}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {!searchQuery && (
                <div>
                  <span className="block text-xs font-medium text-neutral-500 mb-2">Popular queries</span>
                  <div className="flex flex-wrap gap-2">
                    {POPULAR_SEARCHES.map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => {
                          pushRecentSearch(term);
                          setSearchOpen(false);
                          navigate({ page: 'catalog', search: term });
                        }}
                        className="text-xs text-neutral-700 hover:text-[#0066FF] dark:text-neutral-300 underline-offset-4 hover:underline cursor-pointer"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <div className="relative flex w-80 max-w-[85vw] flex-col bg-white dark:bg-neutral-950 h-full shadow-2xl border-r border-neutral-200 dark:border-neutral-800">
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 h-16 dark:border-neutral-800">
              <span className="font-display text-lg font-bold">{settings.storeName}</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close menu"
                className="p-2 text-neutral-500 hover:text-neutral-950 dark:hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
              <div>
                <p className="text-xs font-medium text-neutral-500 mb-3">Categories</p>
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      navigate({ page: 'catalog' });
                    }}
                    className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium text-neutral-900 hover:bg-neutral-100 dark:text-neutral-100 dark:hover:bg-neutral-900"
                  >
                    All Products
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        navigate({ page: 'catalog', category: cat.id });
                      }}
                      className="block w-full rounded-lg px-3 py-2.5 text-left text-sm text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900"
                    >
                      {cat.name}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      navigate({ page: 'catalog', dealsOnly: true });
                    }}
                    className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-[#0066FF] hover:bg-neutral-100 dark:hover:bg-neutral-900"
                  >
                    Exclusive Deals
                  </button>
                </div>
              </div>

              <div className="border-t border-neutral-200 dark:border-neutral-800 pt-5 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate({ page: 'account', tab: 'wishlist' });
                  }}
                  className="block w-full rounded-lg px-3 py-2.5 text-left text-sm text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900"
                >
                  Wishlist ({wishlist.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate({ page: 'compare' });
                  }}
                  className="block w-full rounded-lg px-3 py-2.5 text-left text-sm text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900"
                >
                  Compare ({compareIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    navigate({ page: 'account', tab: 'track' });
                  }}
                  className="block w-full rounded-lg px-3 py-2.5 text-left text-sm text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900"
                >
                  Track Orders
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      navigate({ page: 'admin', tab: 'overview' });
                    }}
                    className="block w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#0066FF] hover:bg-neutral-100 dark:hover:bg-neutral-900"
                  >
                    Admin Dashboard
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="block w-full rounded-lg px-3 py-2.5 text-left text-sm text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-900"
                >
                  {darkMode ? 'Light Appearance' : 'Dark Appearance'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
