export type OrderStatus =
  | 'order_placed'
  | 'payment_confirmed'
  | 'processing'
  | 'packed'
  | 'shipped'
  | 'out_for_delivery'
  | 'delivered'
  | 'cancelled'
  | 'returned'
  | 'refunded';

export type PaymentMethod =
  | 'razorpay'
  | 'upi'
  | 'card'
  | 'netbanking'
  | 'wallet'
  | 'cod';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export type ReturnStatus = 'requested' | 'approved' | 'rejected' | 'refunded';

export type UserRole = 'customer' | 'admin';

export interface ProductVariant {
  id: string;
  color: string;
  colorHex: string;
  storage?: string;
  priceDelta: number;
  stock: number;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  slug: string;
  brand: string;
  category: string;
  price: number;
  originalPrice: number;
  stock: number;
  rating: number;
  reviewCount: number;
  description: string;
  shortTagline?: string;
  images: string[];
  videoUrl?: string;
  variants: ProductVariant[];
  specs: ProductSpec[];
  warranty: string;
  returnPolicy: string;
  published: boolean;
  featured: boolean;
  trending: boolean;
  bestSeller: boolean;
  newArrival: boolean;
  dealEndsAt?: string;
  isSeedData?: boolean;
  createdAt?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  order: number;
  subcategories?: string[];
}

export interface Brand {
  id: string;
  name: string;
  tagline: string;
  featured: boolean;
}

export interface HeroSlide {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  image: string;
  ctaPrimaryLabel: string;
  ctaPrimaryTarget: string;
  ctaSecondaryLabel: string;
  ctaSecondaryTarget: string;
  theme: 'dark' | 'light';
  order: number;
  active: boolean;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minPurchase: number;
  maxDiscount: number;
  usageLimit: number;
  usedCount: number;
  expiresAt: string;
  active: boolean;
}

export interface Address {
  id: string;
  label?: string;
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  photoURL?: string;
  role: UserRole;
  isBlocked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  key: string;
  productId: string;
  name: string;
  brand: string;
  sku: string;
  image: string;
  price: number;
  originalPrice: number;
  variantId?: string;
  variantLabel?: string;
  quantity: number;
  maxStock: number;
}

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  brand: string;
  image: string;
  variantLabel?: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerEmail: string;
  customerName: string;
  customerPhone?: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  deliveryMethod?: 'standard' | 'express';
  subtotal: number;
  discount: number;
  couponCode?: string;
  shipping: number;
  gst: number;
  total: number;
  items: OrderItem[];
  shippingAddress: {
    fullName: string;
    phone: string;
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
  };
  trackingNumber?: string;
  carrier?: string;
  trackingUrl?: string;
  statusHistory?: { status: OrderStatus; timestamp: string; note?: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  productId: string;
  productName?: string;
  userId: string;
  authorName: string;
  rating: number;
  title?: string;
  comment: string;
  status: ReviewStatus;
  adminReply?: string;
  verifiedPurchase?: boolean;
  createdAt: string;
}

export interface ReturnRequest {
  id: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  customerEmail?: string;
  reason: string;
  status: ReturnStatus;
  refundAmount: number;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  category?: string;
  read: boolean;
  createdAt: string;
}

export interface InventoryLog {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  delta: number;
  newStock: number;
  reason: string;
  actorEmail: string;
  createdAt: string;
}

export interface StoreSettings {
  storeName: string;
  supportEmail: string;
  supportPhone: string;
  whatsappNumber: string;
  currency: string;
  gstRate: number;
  freeShippingThreshold: number;
  flatShippingCharge: number;
  codEnabled: boolean;
  maintenanceMode: boolean;
  returnWindowDays: number;
  announcementText: string;
  dealBannerTitle?: string;
  dealBannerSubtitle?: string;
  dealBannerEndsAt?: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  createdAt: string;
}

export type AppRoute =
  | { page: 'home' }
  | { page: 'catalog'; category?: string; brand?: string; search?: string; dealsOnly?: boolean; sort?: string }
  | { page: 'product'; productId: string }
  | { page: 'cart' }
  | { page: 'checkout' }
  | { page: 'order-success'; orderId: string }
  | { page: 'account'; tab?: 'profile' | 'orders' | 'track' | 'addresses' | 'wishlist' | 'recent' | 'returns' | 'notifications' }
  | { page: 'admin'; tab?: 'overview' | 'products' | 'categories' | 'brands' | 'orders' | 'customers' | 'inventory' | 'coupons' | 'homepage' | 'reviews' | 'reports' | 'settings' }
  | { page: 'compare' }
  | { page: 'support'; section?: 'about' | 'contact' | 'faq' | 'shipping' | 'returns' | 'privacy' | 'terms' };

export const ORDER_STATUS_STEPS: { key: OrderStatus; label: string }[] = [
  { key: 'order_placed', label: 'Order Placed' },
  { key: 'payment_confirmed', label: 'Payment Confirmed' },
  { key: 'processing', label: 'Processing' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];
