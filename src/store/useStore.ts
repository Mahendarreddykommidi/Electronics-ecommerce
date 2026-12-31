import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AppRoute, CartItem, Product } from '../types';

interface StoreState {
  route: AppRoute;
  cart: CartItem[];
  cartOpen: boolean;
  wishlist: string[];
  compareIds: string[];
  recentlyViewed: string[];
  recentSearches: string[];
  couponCode: string;
  darkMode: boolean;
  cookieAccepted: boolean;
  announcementDismissed: boolean;

  navigate: (route: AppRoute) => void;
  setCartOpen: (open: boolean) => void;
  addToCart: (product: Product, opts?: { variantId?: string; variantLabel?: string; unitPrice?: number; quantity?: number; maxStock?: number }) => void;
  updateCartQty: (key: string, quantity: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  setCouponCode: (code: string) => void;

  toggleWishlist: (productId: string) => void;
  setWishlist: (ids: string[]) => void;

  toggleCompare: (productId: string) => { added: boolean; limitReached: boolean };
  clearCompare: () => void;

  pushRecentlyViewed: (productId: string) => void;
  pushRecentSearch: (term: string) => void;
  clearRecentSearches: () => void;

  toggleDarkMode: () => void;
  acceptCookies: () => void;
  dismissAnnouncement: () => void;
}

export const useStore = create<StoreState>()(
  persist(
    (set, get) => ({
      route: { page: 'home' },
      cart: [],
      cartOpen: false,
      wishlist: [],
      compareIds: [],
      recentlyViewed: [],
      recentSearches: ['iPhone 16 Pro Max', 'MacBook Pro', 'WH-1000XM5'],
      couponCode: '',
      darkMode: false,
      cookieAccepted: false,
      announcementDismissed: false,

      navigate: (route) => {
        set({ route, cartOpen: false });
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },

      setCartOpen: (open) => set({ cartOpen: open }),

      addToCart: (product, opts) => {
        const variantId = opts?.variantId;
        const key = variantId ? `${product.id}::${variantId}` : product.id;
        const unitPrice = opts?.unitPrice ?? product.price;
        const qty = opts?.quantity ?? 1;
        const maxStock = Math.max(1, opts?.maxStock ?? product.stock);
        const existing = get().cart.find((item) => item.key === key);

        if (existing) {
          set({
            cart: get().cart.map((item) =>
              item.key === key
                ? { ...item, quantity: Math.min(maxStock, Math.min(20, item.quantity + qty)) }
                : item,
            ),
            cartOpen: true,
          });
        } else {
          set({
            cart: [
              ...get().cart,
              {
                key,
                productId: product.id,
                name: product.name,
                brand: product.brand,
                sku: product.sku,
                image: product.images[0] || '',
                price: unitPrice,
                originalPrice: Math.max(product.originalPrice, unitPrice),
                variantId,
                variantLabel: opts?.variantLabel,
                quantity: Math.min(maxStock, Math.min(20, qty)),
                maxStock,
              },
            ],
            cartOpen: true,
          });
        }
      },

      updateCartQty: (key, quantity) => {
        if (quantity <= 0) {
          set({ cart: get().cart.filter((i) => i.key !== key) });
          return;
        }
        set({
          cart: get().cart.map((i) =>
            i.key === key ? { ...i, quantity: Math.min(i.maxStock, Math.min(20, quantity)) } : i,
          ),
        });
      },

      removeFromCart: (key) => set({ cart: get().cart.filter((i) => i.key !== key) }),
      clearCart: () => set({ cart: [], couponCode: '' }),
      setCouponCode: (couponCode) => set({ couponCode }),

      toggleWishlist: (productId) => {
        const list = get().wishlist;
        if (list.includes(productId)) {
          set({ wishlist: list.filter((id) => id !== productId) });
        } else {
          set({ wishlist: [productId, ...list].slice(0, 50) });
        }
      },
      setWishlist: (ids) => set({ wishlist: ids }),

      toggleCompare: (productId) => {
        const current = get().compareIds;
        if (current.includes(productId)) {
          set({ compareIds: current.filter((id) => id !== productId) });
          return { added: false, limitReached: false };
        }
        if (current.length >= 4) {
          return { added: false, limitReached: true };
        }
        set({ compareIds: [...current, productId] });
        return { added: true, limitReached: false };
      },
      clearCompare: () => set({ compareIds: [] }),

      pushRecentlyViewed: (productId) => {
        const filtered = get().recentlyViewed.filter((id) => id !== productId);
        set({ recentlyViewed: [productId, ...filtered].slice(0, 12) });
      },

      pushRecentSearch: (term) => {
        const clean = term.trim();
        if (!clean) return;
        const filtered = get().recentSearches.filter((t) => t.toLowerCase() !== clean.toLowerCase());
        set({ recentSearches: [clean, ...filtered].slice(0, 6) });
      },
      clearRecentSearches: () => set({ recentSearches: [] }),

      toggleDarkMode: () => {
        const next = !get().darkMode;
        document.documentElement.classList.toggle('dark', next);
        set({ darkMode: next });
      },
      acceptCookies: () => set({ cookieAccepted: true }),
      dismissAnnouncement: () => set({ announcementDismissed: true }),
    }),
    {
      name: 'voltra-store-v1',
      partialize: (state) => ({
        cart: state.cart,
        wishlist: state.wishlist,
        compareIds: state.compareIds,
        recentlyViewed: state.recentlyViewed,
        recentSearches: state.recentSearches,
        couponCode: state.couponCode,
        darkMode: state.darkMode,
        cookieAccepted: state.cookieAccepted,
      }),
    },
  ),
);
