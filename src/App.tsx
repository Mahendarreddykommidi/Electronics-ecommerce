import { Component, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Toaster } from 'sonner';
import {
  DEFAULT_SETTINGS,
  INITIAL_BRANDS,
  INITIAL_CATEGORIES,
  INITIAL_HERO_SLIDES,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
} from './data/catalog';
import type {
  Brand,
  Category,
  HeroSlide,
  Order,
  Product,
  Review,
  StoreSettings,
  UserProfile,
} from './types';
import { useStore } from './store/useStore';
import { ensureUserProfile, fetchCatalogBundle } from './lib/db';
import { ADMIN_EMAIL, auth, testConnection } from './lib/firebase';
import { Header } from './components/store/Header';
import { Footer } from './components/store/Footer';
import { HomeView } from './components/store/HomeView';
import { CatalogView } from './components/store/CatalogView';
import { ProductDetailView } from './components/store/ProductDetailView';
import { CartDrawer } from './components/store/CartDrawer';
import { CartView } from './components/store/CartView';
import { CheckoutView } from './components/store/CheckoutView';
import { OrderSuccessView } from './components/store/OrderSuccessView';
import { AccountView } from './components/store/AccountView';
import { CompareView } from './components/store/CompareView';
import { SupportView } from './components/store/SupportView';
import { AuthModal } from './components/store/AuthModal';
import { AdminDashboard } from './components/admin/AdminDashboard';
import { Button } from './components/ui';

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-8 text-center bg-white dark:bg-neutral-950">
          <div className="max-w-md space-y-4">
            <h1 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
              Something went wrong
            </h1>
            <p className="text-sm text-neutral-500">
              Please refresh the page to restore your shopping session.
            </p>
            <Button variant="primary" onClick={() => window.location.reload()}>
              Reload Voltra
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const { route, navigate, darkMode, cookieAccepted, acceptCookies } = useStore();

  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [brands, setBrands] = useState<Brand[]>(INITIAL_BRANDS);
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>(INITIAL_HERO_SLIDES);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [reviews, setReviews] = useState<Review[]>(INITIAL_REVIEWS);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [lastOrder, setLastOrder] = useState<Order | undefined>(undefined);

  const isAdmin = Boolean(
    user && (user.role === 'admin' || user.email === ADMIN_EMAIL),
  );

  // Sync dark mode preference on mount
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  // Honor /admin URL path on initial load
  useEffect(() => {
    if (window.location.pathname.startsWith('/admin')) {
      navigate({ page: 'admin', tab: 'overview' });
    }
  }, []);

  // Boot Firestore connectivity check and hydrate public catalog
  useEffect(() => {
    void testConnection();
    fetchCatalogBundle().then((bundle) => {
      setProducts(bundle.products);
      setCategories(bundle.categories);
      setBrands(bundle.brands);
      setHeroSlides(bundle.heroSlides);
      setSettings(bundle.settings);
      setReviews(bundle.reviews);
    });
  }, []);

  // Auth Readiness Listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        return;
      }
      try {
        const profile = await ensureUserProfile(fbUser);
        setUser({
          ...profile,
          role: fbUser.email === ADMIN_EMAIL ? 'admin' : profile.role,
        });
      } catch {
        setUser({
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName || 'Customer',
          photoURL: fbUser.photoURL || undefined,
          role: fbUser.email === ADMIN_EMAIL ? 'admin' : 'customer',
          isBlocked: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
    });
    return unsub;
  }, []);

  const activeProduct =
    route.page === 'product'
      ? products.find((p) => p.id === route.productId) || products[0]
      : undefined;

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-white text-neutral-950 dark:bg-[#09090B] dark:text-neutral-50 transition-colors">
        <Header
          products={products}
          categories={categories}
          settings={settings}
          user={user}
          isAdmin={isAdmin}
          onOpenAuth={() => setAuthModalOpen(true)}
        />

        <main className="flex-1">
          {route.page === 'home' && (
            <HomeView
              products={products}
              categories={categories}
              brands={brands}
              heroSlides={heroSlides}
              settings={settings}
            />
          )}

          {route.page === 'catalog' && (
            <CatalogView
              key={`${route.category || ''}-${route.brand || ''}-${route.search || ''}-${route.dealsOnly ? 'd' : ''}`}
              products={products}
              categories={categories}
              brands={brands}
              initialCategory={route.category}
              initialBrand={route.brand}
              initialSearch={route.search}
              dealsOnly={route.dealsOnly}
            />
          )}

          {route.page === 'product' && activeProduct && (
            <ProductDetailView
              product={activeProduct}
              allProducts={products}
              reviews={reviews}
              user={user}
              onOpenAuth={() => setAuthModalOpen(true)}
              onReviewAdded={(rev) => setReviews((prev) => [rev, ...prev])}
            />
          )}

          {route.page === 'cart' && <CartView settings={settings} />}

          {route.page === 'checkout' && (
            <CheckoutView
              settings={settings}
              user={user}
              onOpenAuth={() => setAuthModalOpen(true)}
              onOrderCreated={(order) => setLastOrder(order)}
            />
          )}

          {route.page === 'order-success' && (
            <OrderSuccessView
              order={lastOrder?.id === route.orderId ? lastOrder : lastOrder}
            />
          )}

          {route.page === 'account' && (
            <AccountView
              user={user}
              products={products}
              initialTab={route.tab}
              onOpenAuth={() => setAuthModalOpen(true)}
              onProfileUpdated={(p) => setUser(p)}
            />
          )}

          {route.page === 'compare' && <CompareView products={products} />}

          {route.page === 'support' && (
            <SupportView section={route.section} settings={settings} />
          )}

          {route.page === 'admin' && (
            <AdminDashboard
              isAdmin={isAdmin}
              products={products}
              categories={categories}
              brands={brands}
              heroSlides={heroSlides}
              settings={settings}
              initialTab={route.tab}
              onProductsChange={setProducts}
              onCategoriesChange={setCategories}
              onBrandsChange={setBrands}
              onSlidesChange={setHeroSlides}
              onSettingsChange={setSettings}
              onOpenAuth={() => setAuthModalOpen(true)}
            />
          )}
        </main>

        {route.page !== 'admin' && <Footer settings={settings} />}

        <CartDrawer settings={settings} />
        <AuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />

        {!cookieAccepted && route.page !== 'admin' && (
          <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-sm z-30 rounded-xl border border-neutral-200 bg-white/95 backdrop-blur-md p-4 shadow-lg flex items-center justify-between gap-4 dark:border-neutral-800 dark:bg-neutral-950/95">
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              We use essential storage to preserve your bag and theme preferences.
            </p>
            <Button variant="dark" size="sm" onClick={acceptCookies}>
              Accept
            </Button>
          </div>
        )}

        <Toaster position="bottom-center" richColors />
      </div>
    </ErrorBoundary>
  );
}
