import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_SETTINGS,
  INITIAL_BRANDS,
  INITIAL_CATEGORIES,
  INITIAL_COUPONS,
  INITIAL_HERO_SLIDES,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
} from '../data/catalog';
import type {
  Address,
  Brand,
  Category,
  Coupon,
  HeroSlide,
  InventoryLog,
  NewsletterSubscriber,
  NotificationItem,
  Order,
  OrderStatus,
  Product,
  ReturnRequest,
  Review,
  StoreSettings,
  UserProfile,
} from '../types';
import { generateSafeId, sanitizeId } from './utils';
import { ADMIN_EMAIL, auth, db, handleFirestoreError, OperationType } from './firebase';

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

export async function ensureUserProfile(firebaseUser: {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}): Promise<UserProfile> {
  const ref = doc(db, 'users', firebaseUser.uid);
  try {
    const snap = await getDoc(ref);
    const now = new Date().toISOString();
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      return data;
    }
    const profile: UserProfile = {
      uid: firebaseUser.uid,
      email: firebaseUser.email || 'user@voltra.in',
      displayName: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Customer',
      photoURL: firebaseUser.photoURL || undefined,
      role: 'customer',
      isBlocked: false,
      createdAt: now,
      updatedAt: now,
    };
    const payload = {
      uid: profile.uid,
      email: profile.email,
      displayName: profile.displayName,
      photoURL: profile.photoURL || '',
      role: 'customer',
      isBlocked: false,
      createdAt: now,
      updatedAt: now,
    };
    await setDoc(ref, payload);
    return { ...profile, role: firebaseUser.email === ADMIN_EMAIL ? 'admin' : 'customer' };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${firebaseUser.uid}`);
  }
}

export async function updateUserProfile(uid: string, patch: { displayName: string; phone?: string }) {
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: patch.displayName.trim().slice(0, 120),
      phone: (patch.phone || '').trim().slice(0, 24),
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

// ---------- Public Catalog Loaders (with resilient seed fallback) ----------
export async function fetchCatalogBundle(): Promise<{
  products: Product[];
  categories: Category[];
  brands: Brand[];
  heroSlides: HeroSlide[];
  settings: StoreSettings;
  reviews: Review[];
}> {
  try {
    const [prodSnap, catSnap, brandSnap, slideSnap, setSnap, revSnap] = await Promise.all([
      getDocs(query(collection(db, 'products'), limit(120))),
      getDocs(query(collection(db, 'categories'), limit(40))),
      getDocs(query(collection(db, 'brands'), limit(40))),
      getDocs(query(collection(db, 'heroSlides'), limit(20))),
      getDoc(doc(db, 'settings', 'store')),
      getDocs(query(collection(db, 'reviews'), where('status', '==', 'approved'), limit(80))),
    ]);

    const products = prodSnap.empty
      ? INITIAL_PRODUCTS
      : (prodSnap.docs.map((d) => d.data() as Product));
    const categories = catSnap.empty
      ? INITIAL_CATEGORIES
      : (catSnap.docs.map((d) => d.data() as Category).sort((a, b) => a.order - b.order));
    const brands = brandSnap.empty
      ? INITIAL_BRANDS
      : (brandSnap.docs.map((d) => d.data() as Brand));
    const heroSlides = slideSnap.empty
      ? INITIAL_HERO_SLIDES
      : (slideSnap.docs.map((d) => d.data() as HeroSlide).sort((a, b) => a.order - b.order));
    const settings = setSnap.exists()
      ? ({ ...DEFAULT_SETTINGS, ...(setSnap.data() as Partial<StoreSettings>) })
      : DEFAULT_SETTINGS;
    const reviews = revSnap.empty
      ? INITIAL_REVIEWS
      : (revSnap.docs.map((d) => d.data() as Review));

    return { products, categories, brands, heroSlides, settings, reviews };
  } catch (err) {
    console.warn('Using bundled seed catalog fallback:', err);
    return {
      products: INITIAL_PRODUCTS,
      categories: INITIAL_CATEGORIES,
      brands: INITIAL_BRANDS,
      heroSlides: INITIAL_HERO_SLIDES,
      settings: DEFAULT_SETTINGS,
      reviews: INITIAL_REVIEWS,
    };
  }
}

// Admin one-click seed of catalog into Firestore (guarded & batched)
export async function seedCatalogToFirestore(): Promise<void> {
  try {
    const batch1 = writeBatch(db);
    INITIAL_CATEGORIES.forEach((c) => batch1.set(doc(db, 'categories', c.id), stripUndefined(c)));
    INITIAL_BRANDS.forEach((b) => batch1.set(doc(db, 'brands', b.id), stripUndefined(b)));
    INITIAL_HERO_SLIDES.forEach((s) => batch1.set(doc(db, 'heroSlides', s.id), stripUndefined(s)));
    INITIAL_COUPONS.forEach((cp) => batch1.set(doc(db, 'coupons', cp.id), stripUndefined(cp)));
    batch1.set(doc(db, 'settings', 'store'), stripUndefined(DEFAULT_SETTINGS));
    await batch1.commit();

    // Products in chunks <= 25
    for (let i = 0; i < INITIAL_PRODUCTS.length; i += 20) {
      const chunk = INITIAL_PRODUCTS.slice(i, i + 20);
      const b = writeBatch(db);
      chunk.forEach((p) => b.set(doc(db, 'products', p.id), stripUndefined(p)));
      await b.commit();
    }

    const bRev = writeBatch(db);
    INITIAL_REVIEWS.forEach((r) => bRev.set(doc(db, 'reviews', r.id), stripUndefined(r)));
    await bRev.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

// ---------- Admin Catalog CRUD ----------
export async function saveProduct(product: Product): Promise<void> {
  const id = sanitizeId(product.id || product.name);
  try {
    await setDoc(doc(db, 'products', id), stripUndefined({ ...product, id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${id}`);
  }
}

export async function removeProduct(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${id}`);
  }
}

export async function adjustProductStock(
  product: Product,
  delta: number,
  reason: string,
): Promise<number> {
  const newStock = Math.max(0, Math.round(product.stock + delta));
  try {
    await setDoc(doc(db, 'products', product.id), stripUndefined({ ...product, stock: newStock }));
    const logId = generateSafeId('inv');
    const log: InventoryLog = {
      id: logId,
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      delta,
      newStock,
      reason: reason.slice(0, 240) || 'Manual adjustment',
      actorEmail: auth.currentUser?.email || ADMIN_EMAIL,
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'inventoryLogs', logId), stripUndefined(log));
    return newStock;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${product.id}`);
  }
}

export async function saveCategory(cat: Category): Promise<void> {
  const id = sanitizeId(cat.id || cat.name);
  try {
    await setDoc(doc(db, 'categories', id), { ...cat, id, slug: cat.slug || id });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `categories/${id}`);
  }
}

export async function removeCategory(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${id}`);
  }
}

export async function saveBrand(brand: Brand): Promise<void> {
  const id = sanitizeId(brand.id || brand.name);
  try {
    await setDoc(doc(db, 'brands', id), { ...brand, id });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `brands/${id}`);
  }
}

export async function removeBrand(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'brands', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `brands/${id}`);
  }
}

export async function saveHeroSlide(slide: HeroSlide): Promise<void> {
  const id = sanitizeId(slide.id || slide.title);
  try {
    await setDoc(doc(db, 'heroSlides', id), { ...slide, id });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `heroSlides/${id}`);
  }
}

export async function removeHeroSlide(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'heroSlides', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `heroSlides/${id}`);
  }
}

export async function saveCoupon(coupon: Coupon): Promise<void> {
  const id = coupon.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 32);
  try {
    await setDoc(doc(db, 'coupons', id), { ...coupon, id, code: id });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `coupons/${id}`);
  }
}

export async function removeCoupon(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'coupons', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `coupons/${id}`);
  }
}

export async function saveStoreSettings(settings: StoreSettings): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'store'), settings);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/store');
  }
}

// ---------- Addresses & Wishlist ----------
export async function fetchAddresses(uid: string): Promise<Address[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'addresses'), limit(20)));
    return snap.docs.map((d) => d.data() as Address);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/addresses`);
  }
}

export async function saveAddress(uid: string, addr: Address): Promise<void> {
  const id = sanitizeId(addr.id || generateSafeId('addr'));
  try {
    await setDoc(doc(db, 'users', uid, 'addresses', id), stripUndefined({ ...addr, id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/addresses/${id}`);
  }
}

export async function removeAddress(uid: string, id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'addresses', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/addresses/${id}`);
  }
}

export async function syncWishlistItem(uid: string, productId: string, add: boolean): Promise<void> {
  const ref = doc(db, 'users', uid, 'wishlist', productId);
  try {
    if (add) {
      await setDoc(ref, { productId, addedAt: new Date().toISOString() });
    } else {
      await deleteDoc(ref);
    }
  } catch (error) {
    console.warn('Wishlist sync warning:', error);
  }
}

// ---------- Orders & Returns ----------
export async function createOrder(order: Order): Promise<void> {
  try {
    await setDoc(doc(db, 'orders', order.id), stripUndefined(order));
    const notifId = generateSafeId('ntf');
    const notif: NotificationItem = {
      id: notifId,
      userId: order.userId,
      title: `Order ${order.orderNumber} placed`,
      message: `We received your order worth ₹${Math.round(order.total).toLocaleString('en-IN')}.`,
      category: 'order',
      read: false,
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'notifications', notifId), stripUndefined(notif));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${order.id}`);
  }
}

export async function fetchUserOrders(uid: string): Promise<Order[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), where('userId', '==', uid), limit(50)),
    );
    return snap.docs
      .map((d) => d.data() as Order)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchAllOrdersAdmin(): Promise<Order[]> {
  try {
    const snap = await getDocs(query(collection(db, 'orders'), limit(100)));
    return snap.docs
      .map((d) => d.data() as Order)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function updateOrderStatusAdmin(
  order: Order,
  status: OrderStatus,
  extras?: { trackingNumber?: string; carrier?: string; paymentStatus?: Order['paymentStatus'] },
): Promise<void> {
  const now = new Date().toISOString();
  const nextHistory = [
    ...(order.statusHistory || []),
    {
      status,
      timestamp: now,
      ...(extras?.trackingNumber ? { note: `Tracking: ${extras.trackingNumber}` } : {}),
    },
  ];
  try {
    await setDoc(
      doc(db, 'orders', order.id),
      stripUndefined({
        ...order,
        status,
        paymentStatus: extras?.paymentStatus ?? order.paymentStatus,
        trackingNumber: extras?.trackingNumber ?? order.trackingNumber ?? '',
        carrier: extras?.carrier ?? order.carrier ?? '',
        statusHistory: nextHistory,
        updatedAt: now,
      }),
    );
    const notifId = generateSafeId('ntf');
    await setDoc(
      doc(db, 'notifications', notifId),
      stripUndefined({
        id: notifId,
        userId: order.userId,
        title: `Order ${order.orderNumber}: ${status.replace(/_/g, ' ')}`,
        message: extras?.trackingNumber
          ? `Tracking ID ${extras.trackingNumber} via ${extras.carrier || 'Express Courier'}.`
          : `Your order status has been updated to ${status.replace(/_/g, ' ')}.`,
        category: 'shipping',
        read: false,
        createdAt: now,
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function cancelOrderCustomer(order: Order): Promise<void> {
  const now = new Date().toISOString();
  try {
    await updateDoc(doc(db, 'orders', order.id), {
      status: 'cancelled',
      updatedAt: now,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function createReturnRequest(req: ReturnRequest): Promise<void> {
  try {
    await setDoc(doc(db, 'returns', req.id), stripUndefined(req));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `returns/${req.id}`);
  }
}

export async function fetchUserReturns(uid: string): Promise<ReturnRequest[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'returns'), where('userId', '==', uid), limit(30)),
    );
    return snap.docs.map((d) => d.data() as ReturnRequest);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'returns');
  }
}

export async function fetchNotifications(uid: string): Promise<NotificationItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'notifications'), where('userId', '==', uid), limit(30)),
    );
    return snap.docs
      .map((d) => d.data() as NotificationItem)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
  }
}

// ---------- Reviews ----------
export async function submitReview(review: Review): Promise<void> {
  try {
    await setDoc(
      doc(db, 'reviews', review.id),
      stripUndefined({
        ...review,
        status: 'pending',
      }),
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${review.id}`);
  }
}

export async function fetchAllReviewsAdmin(): Promise<Review[]> {
  try {
    const snap = await getDocs(query(collection(db, 'reviews'), limit(100)));
    return snap.docs
      .map((d) => d.data() as Review)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export async function updateReviewAdmin(review: Review): Promise<void> {
  try {
    await setDoc(doc(db, 'reviews', review.id), stripUndefined(review));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reviews/${review.id}`);
  }
}

export async function deleteReview(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reviews', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reviews/${id}`);
  }
}

// ---------- Newsletter ----------
export async function subscribeNewsletter(email: string): Promise<void> {
  const clean = email.trim().toLowerCase();
  const id = sanitizeId(clean.replace(/[@.]/g, '-'));
  try {
    await setDoc(doc(db, 'newsletter', id), {
      email: clean,
      createdAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `newsletter/${id}`);
  }
}

// ---------- Admin Data Loader ----------
export async function fetchAdminDashboardData(): Promise<{
  orders: Order[];
  customers: UserProfile[];
  coupons: Coupon[];
  reviews: Review[];
  returns: ReturnRequest[];
  inventoryLogs: InventoryLog[];
  subscribers: NewsletterSubscriber[];
}> {
  try {
    const [oSnap, uSnap, cSnap, rSnap, retSnap, invSnap, nSnap] = await Promise.all([
      getDocs(query(collection(db, 'orders'), limit(100))),
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'coupons'), limit(50))),
      getDocs(query(collection(db, 'reviews'), limit(100))),
      getDocs(query(collection(db, 'returns'), limit(50))),
      getDocs(query(collection(db, 'inventoryLogs'), orderBy('createdAt', 'desc'), limit(50))),
      getDocs(query(collection(db, 'newsletter'), limit(100))),
    ]);

    return {
      orders: oSnap.docs.map((d) => d.data() as Order).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      customers: uSnap.docs.map((d) => d.data() as UserProfile),
      coupons: cSnap.empty ? INITIAL_COUPONS : cSnap.docs.map((d) => d.data() as Coupon),
      reviews: rSnap.empty ? INITIAL_REVIEWS : rSnap.docs.map((d) => d.data() as Review),
      returns: retSnap.docs.map((d) => d.data() as ReturnRequest),
      inventoryLogs: invSnap.docs.map((d) => d.data() as InventoryLog),
      subscribers: nSnap.docs.map((d) => ({ id: d.id, ...(d.data() as { email: string; createdAt: string }) })),
    };
  } catch (error) {
    console.warn('Admin load fallback notice:', error);
    return {
      orders: [],
      customers: [],
      coupons: INITIAL_COUPONS,
      reviews: INITIAL_REVIEWS,
      returns: [],
      inventoryLogs: [],
      subscribers: [],
    };
  }
}

export async function toggleCustomerBlockedAdmin(user: UserProfile, isBlocked: boolean): Promise<void> {
  try {
    await setDoc(doc(db, 'users', user.uid), {
      ...user,
      isBlocked,
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
  }
}

export async function updateReturnStatusAdmin(ret: ReturnRequest, status: ReturnRequest['status']): Promise<void> {
  try {
    await setDoc(doc(db, 'returns', ret.id), { ...ret, status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `returns/${ret.id}`);
  }
}
