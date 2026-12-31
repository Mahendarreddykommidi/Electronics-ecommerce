import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BarChart3,
  Boxes,
  Database,
  Download,
  FolderTree,
  Image as ImageIcon,
  LayoutDashboard,
  MessageSquare,
  Package,
  Settings,
  ShoppingCart,
  Tag,
  Ticket,
  Users,
  ArrowLeft,
  ShieldAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import type {
  Brand,
  Category,
  Coupon,
  HeroSlide,
  InventoryLog,
  NewsletterSubscriber,
  Order,
  OrderStatus,
  Product,
  ReturnRequest,
  Review,
  StoreSettings,
  UserProfile,
} from '../../types';
import {
  adjustProductStock,
  deleteReview,
  fetchAdminDashboardData,
  seedCatalogToFirestore,
  saveStoreSettings,
  toggleCustomerBlockedAdmin,
  updateOrderStatusAdmin,
  updateReturnStatusAdmin,
  updateReviewAdmin,
} from '../../lib/db';
import { useStore } from '../../store/useStore';
import { cn, downloadCsv, formatDateShort, formatINR } from '../../lib/utils';
import { Button, Input, Select } from '../ui';
import {
  BrandsPanel,
  CategoriesPanel,
  CouponsPanel,
  HeroSlidesPanel,
  ProductsPanel,
} from './AdminCatalogPanels';

type AdminTab =
  | 'overview'
  | 'products'
  | 'categories'
  | 'brands'
  | 'orders'
  | 'customers'
  | 'inventory'
  | 'coupons'
  | 'homepage'
  | 'reviews'
  | 'reports'
  | 'settings';

interface AdminDashboardProps {
  isAdmin: boolean;
  products: Product[];
  categories: Category[];
  brands: Brand[];
  heroSlides: HeroSlide[];
  settings: StoreSettings;
  initialTab?: AdminTab;
  onProductsChange: (p: Product[]) => void;
  onCategoriesChange: (c: Category[]) => void;
  onBrandsChange: (b: Brand[]) => void;
  onSlidesChange: (s: HeroSlide[]) => void;
  onSettingsChange: (s: StoreSettings) => void;
  onOpenAuth: () => void;
}

const SAMPLE_REVENUE_SERIES = [
  { label: 'Jul', revenue: 1420000, orders: 22 },
  { label: 'Aug', revenue: 1890000, orders: 29 },
  { label: 'Sep', revenue: 1710000, orders: 26 },
  { label: 'Oct', revenue: 2480000, orders: 38 },
  { label: 'Nov', revenue: 2920000, orders: 45 },
  { label: 'Dec', revenue: 3560000, orders: 54 },
];

export function AdminDashboard({
  isAdmin,
  products,
  categories,
  brands,
  heroSlides,
  settings,
  initialTab = 'overview',
  onProductsChange,
  onCategoriesChange,
  onBrandsChange,
  onSlidesChange,
  onSettingsChange,
  onOpenAuth,
}: AdminDashboardProps) {
  const { navigate } = useStore();
  const [tab, setTab] = useState<AdminTab>(initialTab);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [inventoryLogs, setInventoryLogs] = useState<InventoryLog[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [seeding, setSeeding] = useState(false);
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(settings);
  const [stockAdjust, setStockAdjust] = useState<Record<string, string>>({});

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  useEffect(() => {
    if (!isAdmin) return;
    fetchAdminDashboardData().then((data) => {
      setOrders(data.orders);
      setCustomers(data.customers);
      setCoupons(data.coupons);
      setReviews(data.reviews);
      setReturns(data.returns);
      setInventoryLogs(data.inventoryLogs);
      setSubscribers(data.subscribers);
    });
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <ShieldAlert className="mx-auto h-12 w-12 text-amber-500 mb-4" />
        <h1 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
          Administrator access required
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          Please sign in with the authorized store administrator Google account to access /admin.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Button variant="primary" onClick={onOpenAuth}>Sign in</Button>
          <Button variant="outline" onClick={() => navigate({ page: 'home' })}>Return to store</Button>
        </div>
      </div>
    );
  }

  const totalRevenue = orders.reduce((s, o) => s + o.total, 0);
  const pendingOrders = orders.filter((o) =>
    ['order_placed', 'payment_confirmed', 'processing', 'packed'].includes(o.status),
  ).length;
  const lowStockProducts = products.filter((p) => p.stock > 0 && p.stock <= 6);
  const outOfStockProducts = products.filter((p) => p.stock === 0);
  const avgOrderValue = orders.length > 0 ? totalRevenue / orders.length : 0;

  const categoryChart = useMemo(
    () =>
      categories.map((c) => ({
        name: c.name,
        items: products.filter((p) => p.category === c.id).length,
      })),
    [categories, products],
  );

  const filteredOrders = orders.filter((o) => {
    if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
    const q = orderSearch.trim().toLowerCase();
    if (!q) return true;
    return `${o.orderNumber} ${o.customerName} ${o.customerEmail}`.toLowerCase().includes(q);
  });

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedCatalogToFirestore();
      toast.success('Seeded 40 electronics products, categories, brands, slides, and coupons to Firestore.');
    } catch {
      toast.error('Failed to seed catalog to Firestore.');
    } finally {
      setSeeding(false);
    }
  };

  const exportOrdersCsv = () => {
    downloadCsv(
      'voltra-orders.csv',
      ['Order Number', 'Customer', 'Email', 'Status', 'Payment', 'Total INR', 'Date'],
      orders.map((o) => [o.orderNumber, o.customerName, o.customerEmail, o.status, o.paymentStatus, o.total, o.createdAt]),
    );
    toast.success('Exported orders CSV.');
  };

  const exportProductsCsv = () => {
    downloadCsv(
      'voltra-inventory.csv',
      ['SKU', 'Name', 'Brand', 'Category', 'Price INR', 'Stock', 'Published'],
      products.map((p) => [p.sku, p.name, p.brand, p.category, p.price, p.stock, p.published]),
    );
    toast.success('Exported inventory CSV.');
  };

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" /> },
    { id: 'products', label: 'Products', icon: <Package className="h-4 w-4" /> },
    { id: 'orders', label: 'Orders', icon: <ShoppingCart className="h-4 w-4" /> },
    { id: 'inventory', label: 'Inventory', icon: <Boxes className="h-4 w-4" /> },
    { id: 'categories', label: 'Categories', icon: <FolderTree className="h-4 w-4" /> },
    { id: 'brands', label: 'Brands', icon: <Tag className="h-4 w-4" /> },
    { id: 'customers', label: 'Customers', icon: <Users className="h-4 w-4" /> },
    { id: 'coupons', label: 'Coupons', icon: <Ticket className="h-4 w-4" /> },
    { id: 'homepage', label: 'Hero Carousel', icon: <ImageIcon className="h-4 w-4" /> },
    { id: 'reviews', label: 'Reviews', icon: <MessageSquare className="h-4 w-4" /> },
    { id: 'reports', label: 'Reports', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-neutral-50/70 dark:bg-[#09090B]">
      <div className="mx-auto max-w-[1440px] flex flex-col lg:flex-row">
        {/* Sidebar */}
        <aside className="lg:w-60 lg:min-h-[calc(100vh-4rem)] border-b lg:border-b-0 lg:border-r border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 flex lg:flex-col gap-1 overflow-x-auto">
          <div className="hidden lg:flex items-center justify-between px-2 pb-4 mb-2 border-b border-neutral-200 dark:border-neutral-800">
            <span className="font-display text-sm font-semibold text-neutral-950 dark:text-white">
              Admin Console
            </span>
            <button
              type="button"
              onClick={() => navigate({ page: 'home' })}
              className="text-xs text-neutral-500 hover:text-neutral-950 dark:hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Store
            </button>
          </div>
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer text-left',
                tab === item.id
                  ? 'bg-neutral-950 text-white dark:bg-white dark:text-neutral-950'
                  : 'text-neutral-600 hover:bg-neutral-100 dark:text-neutral-400 dark:hover:bg-neutral-900',
              )}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </aside>

        {/* Main Viewport */}
        <main className="flex-1 p-5 sm:p-8 min-w-0 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-5">
            <div>
              <p className="text-xs text-neutral-500">Admin / {navItems.find((n) => n.id === tab)?.label}</p>
              <h1 className="mt-1 font-display text-2xl font-semibold text-neutral-950 dark:text-white">
                {navItems.find((n) => n.id === tab)?.label}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleSeed} disabled={seeding}>
                <Database className="h-4 w-4" />
                {seeding ? 'Syncing...' : 'Seed catalog to DB'}
              </Button>
              <Button variant="outline" size="sm" onClick={exportOrdersCsv}>
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
            </div>
          </div>

          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Live revenue', value: formatINR(totalRevenue), sub: `${orders.length} live order(s)` },
                  { label: 'Active catalog', value: String(products.length), sub: `${categories.length} categories` },
                  { label: 'Pending fulfillment', value: String(pendingOrders), sub: `Avg order ${formatINR(avgOrderValue)}` },
                  { label: 'Low-stock alerts', value: String(lowStockProducts.length + outOfStockProducts.length), sub: `${outOfStockProducts.length} out of stock` },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-5">
                    <div className="text-xs text-neutral-500">{kpi.label}</div>
                    <div className="mt-2 font-display text-2xl font-semibold tabular-nums text-neutral-950 dark:text-white">
                      {kpi.value}
                    </div>
                    <div className="mt-1 text-xs text-neutral-500 tabular-nums">{kpi.sub}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="font-display text-sm font-semibold">Monthly sales trajectory (sample baseline)</h2>
                    <span className="text-xs text-neutral-500">INR</span>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={SAMPLE_REVENUE_SERIES}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" opacity={0.4} />
                        <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                        <YAxis tickFormatter={(v) => `₹${(v / 100000).toFixed(0)}L`} tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(val) => formatINR(Number(val))} />
                        <Area type="monotone" dataKey="revenue" stroke="#0066FF" fill="#0066FF" fillOpacity={0.14} strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-5">
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="font-display text-sm font-semibold">Products by category</h2>
                    <span className="text-xs text-neutral-500 tabular-nums">{products.length} total</span>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={categoryChart}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" opacity={0.4} />
                        <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="items" fill="#171717" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'products' && (
            <ProductsPanel
              products={products}
              categories={categories}
              brands={brands}
              onProductsChange={onProductsChange}
            />
          )}

          {tab === 'categories' && <CategoriesPanel categories={categories} onChange={onCategoriesChange} />}
          {tab === 'brands' && <BrandsPanel brands={brands} onChange={onBrandsChange} />}
          {tab === 'coupons' && <CouponsPanel coupons={coupons} onChange={setCoupons} />}
          {tab === 'homepage' && <HeroSlidesPanel slides={heroSlides} onChange={onSlidesChange} />}

          {tab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <Input
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search order number or customer..."
                  className="max-w-xs h-9 text-xs"
                />
                <Select value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)} className="w-44 h-9 text-xs">
                  <option value="all">All statuses</option>
                  <option value="order_placed">Order Placed</option>
                  <option value="payment_confirmed">Payment Confirmed</option>
                  <option value="processing">Processing</option>
                  <option value="packed">Packed</option>
                  <option value="shipped">Shipped</option>
                  <option value="out_for_delivery">Out for Delivery</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                  <option value="returned">Returned</option>
                  <option value="refunded">Refunded</option>
                </Select>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-12 text-center text-sm text-neutral-500">
                  No orders found yet. Complete a test checkout from the storefront to manage live orders here.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((order) => (
                    <div key={order.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-5 space-y-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <span className="font-mono font-semibold">{order.orderNumber}</span>
                          <span className="text-neutral-500 ml-2">· {order.customerName} ({order.customerEmail})</span>
                        </div>
                        <span className="font-semibold tabular-nums">{formatINR(order.total)}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <Select
                          value={order.status}
                          className="w-48 h-9 text-xs"
                          onChange={async (e) => {
                            const status = e.target.value as OrderStatus;
                            await updateOrderStatusAdmin(order, status, {
                              paymentStatus: status === 'refunded' ? 'refunded' : order.paymentStatus,
                            });
                            setOrders((prev) => prev.map((x) => (x.id === order.id ? { ...x, status } : x)));
                            toast.success(`Updated ${order.orderNumber} to ${status.replace(/_/g, ' ')}`);
                          }}
                        >
                          <option value="order_placed">Order placed</option>
                          <option value="payment_confirmed">Payment confirmed</option>
                          <option value="processing">Processing</option>
                          <option value="packed">Packed</option>
                          <option value="shipped">Shipped</option>
                          <option value="out_for_delivery">Out for delivery</option>
                          <option value="delivered">Delivered</option>
                          <option value="cancelled">Cancelled</option>
                          <option value="returned">Returned</option>
                          <option value="refunded">Refunded</option>
                        </Select>
                        <Input
                          placeholder="Tracking ID"
                          defaultValue={order.trackingNumber || ''}
                          className="w-48 h-9 text-xs font-mono"
                          onBlur={async (e) => {
                            if (e.target.value === (order.trackingNumber || '')) return;
                            await updateOrderStatusAdmin(order, order.status, { trackingNumber: e.target.value, carrier: 'BlueDart Express' });
                            toast.success('Tracking number saved.');
                          }}
                        />
                        <span className="text-xs text-neutral-500">{order.paymentMethod.toUpperCase()} · {order.paymentStatus}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {returns.length > 0 && (
                <div className="pt-6 space-y-3">
                  <h2 className="font-display text-base font-semibold">Return & refund requests</h2>
                  {returns.map((ret) => (
                    <div key={ret.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
                      <div>
                        <span className="font-mono font-semibold">{ret.orderNumber}</span>
                        <p className="text-xs text-neutral-500 mt-0.5">{ret.reason}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-semibold mr-2">{formatINR(ret.refundAmount)}</span>
                        <Select
                          value={ret.status}
                          className="w-36 h-8 text-xs"
                          onChange={async (e) => {
                            const status = e.target.value as ReturnRequest['status'];
                            await updateReturnStatusAdmin(ret, status);
                            setReturns((prev) => prev.map((x) => (x.id === ret.id ? { ...x, status } : x)));
                            toast.success('Return status updated.');
                          }}
                        >
                          <option value="requested">Requested</option>
                          <option value="approved">Approved</option>
                          <option value="rejected">Rejected</option>
                          <option value="refunded">Refunded</option>
                        </Select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'inventory' && (
            <div className="space-y-6">
              <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950">
                <table className="w-full min-w-[680px] text-sm">
                  <thead className="border-b border-neutral-200 bg-neutral-50 text-xs text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900/50">
                    <tr>
                      <th className="py-3 px-4 text-left font-medium">SKU</th>
                      <th className="py-3 px-4 text-left font-medium">Product</th>
                      <th className="py-3 px-4 text-right font-medium">Stock</th>
                      <th className="py-3 px-4 text-left font-medium">Alert</th>
                      <th className="py-3 px-4 text-right font-medium">Adjust delta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                    {products.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4 font-mono text-xs text-neutral-500">{p.sku}</td>
                        <td className="py-3 px-4 font-medium">{p.name}</td>
                        <td className="py-3 px-4 text-right tabular-nums font-semibold">{p.stock}</td>
                        <td className="py-3 px-4 text-xs">
                          {p.stock === 0 ? 'Out of stock' : p.stock <= 6 ? 'Low stock' : 'Healthy'}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <Input
                              type="number"
                              placeholder="+/-"
                              value={stockAdjust[p.id] || ''}
                              onChange={(e) => setStockAdjust({ ...stockAdjust, [p.id]: e.target.value })}
                              className="w-20 h-8 text-xs tabular-nums"
                            />
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8"
                              onClick={async () => {
                                const delta = Number(stockAdjust[p.id]);
                                if (!delta || Number.isNaN(delta)) return;
                                const newStock = await adjustProductStock(p, delta, 'Admin restock/adjustment');
                                onProductsChange(products.map((x) => (x.id === p.id ? { ...x, stock: newStock } : x)));
                                setStockAdjust({ ...stockAdjust, [p.id]: '' });
                                toast.success(`${p.name} stock updated to ${newStock}.`);
                              }}
                            >
                              Apply
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {inventoryLogs.length > 0 && (
                <div>
                  <h2 className="font-display text-base font-semibold mb-3">Recent stock adjustments</h2>
                  <div className="divide-y divide-neutral-200 dark:divide-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 text-xs">
                    {inventoryLogs.map((l) => (
                      <div key={l.id} className="p-3 flex justify-between gap-4">
                        <span>{l.productName} ({l.sku}) · {l.delta > 0 ? `+${l.delta}` : l.delta} → {l.newStock}</span>
                        <span className="text-neutral-500">{formatDateShort(l.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'customers' && (
            <div className="overflow-x-auto rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950">
              <table className="w-full min-w-[600px] text-sm">
                <thead className="border-b border-neutral-200 bg-neutral-50 text-xs text-neutral-500 dark:border-neutral-800 dark:bg-neutral-900/50">
                  <tr>
                    <th className="py-3 px-4 text-left font-medium">Customer</th>
                    <th className="py-3 px-4 text-left font-medium">Email</th>
                    <th className="py-3 px-4 text-left font-medium">Role</th>
                    <th className="py-3 px-4 text-left font-medium">Joined</th>
                    <th className="py-3 px-4 text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {customers.length === 0 ? (
                    <tr><td colSpan={5} className="py-10 text-center text-neutral-500">Registered customer accounts appear here.</td></tr>
                  ) : (
                    customers.map((c) => (
                      <tr key={c.uid}>
                        <td className="py-3 px-4 font-medium">{c.displayName}</td>
                        <td className="py-3 px-4 text-neutral-500">{c.email}</td>
                        <td className="py-3 px-4 capitalize">{c.role}</td>
                        <td className="py-3 px-4 text-neutral-500 tabular-nums">{formatDateShort(c.createdAt)}</td>
                        <td className="py-3 px-4 text-right">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={async () => {
                              await toggleCustomerBlockedAdmin(c, !c.isBlocked);
                              setCustomers((prev) => prev.map((x) => (x.uid === c.uid ? { ...x, isBlocked: !c.isBlocked } : x)));
                              toast.success(c.isBlocked ? 'Account restored.' : 'Account blocked.');
                            }}
                          >
                            {c.isBlocked ? 'Unblock' : 'Block'}
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'reviews' && (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <div key={rev.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-5 space-y-2 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold">{rev.authorName}</span>
                      <span className="text-neutral-500 ml-2">· {rev.productName || rev.productId} · {rev.rating}★</span>
                    </div>
                    <span className="text-xs capitalize text-neutral-500">{rev.status}</span>
                  </div>
                  <p className="text-neutral-600 dark:text-neutral-400">{rev.comment}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        const next = { ...rev, status: 'approved' as const };
                        await updateReviewAdmin(next);
                        setReviews((p) => p.map((x) => (x.id === rev.id ? next : x)));
                        toast.success('Review approved.');
                      }}
                    >
                      Approve
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        const next = { ...rev, status: 'rejected' as const };
                        await updateReviewAdmin(next);
                        setReviews((p) => p.map((x) => (x.id === rev.id ? next : x)));
                        toast.message('Review rejected.');
                      }}
                    >
                      Reject
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-600"
                      onClick={async () => {
                        await deleteReview(rev.id);
                        setReviews((p) => p.filter((x) => x.id !== rev.id));
                        toast.success('Review deleted.');
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'reports' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-6 space-y-3">
                <h3 className="font-display font-semibold">Orders & revenue CSV</h3>
                <p className="text-xs text-neutral-500">Full export of order numbers, payment states, and INR totals.</p>
                <Button variant="primary" size="sm" onClick={exportOrdersCsv}>Download Orders CSV</Button>
              </div>
              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-6 space-y-3">
                <h3 className="font-display font-semibold">Inventory snapshot CSV</h3>
                <p className="text-xs text-neutral-500">SKU-level stock counts, pricing, and publish flags.</p>
                <Button variant="primary" size="sm" onClick={exportProductsCsv}>Download Inventory CSV</Button>
              </div>
              <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-6 space-y-3">
                <h3 className="font-display font-semibold">Newsletter subscribers CSV</h3>
                <p className="text-xs text-neutral-500">{subscribers.length} subscribed email(s).</p>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    downloadCsv(
                      'voltra-subscribers.csv',
                      ['Email', 'Subscribed At'],
                      subscribers.map((s) => [s.email, s.createdAt]),
                    )
                  }
                >
                  Download Subscribers CSV
                </Button>
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await saveStoreSettings(settingsDraft);
                onSettingsChange(settingsDraft);
                toast.success('Store settings saved.');
              }}
              className="rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-950 p-6 space-y-4 max-w-2xl"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Store name</label>
                  <Input value={settingsDraft.storeName} onChange={(e) => setSettingsDraft({ ...settingsDraft, storeName: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Support email</label>
                  <Input value={settingsDraft.supportEmail} onChange={(e) => setSettingsDraft({ ...settingsDraft, supportEmail: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1">GST rate (%)</label>
                  <Input type="number" value={settingsDraft.gstRate} onChange={(e) => setSettingsDraft({ ...settingsDraft, gstRate: Number(e.target.value) })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Free shipping threshold (INR)</label>
                  <Input type="number" value={settingsDraft.freeShippingThreshold} onChange={(e) => setSettingsDraft({ ...settingsDraft, freeShippingThreshold: Number(e.target.value) })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Flat shipping fee (INR)</label>
                  <Input type="number" value={settingsDraft.flatShippingCharge} onChange={(e) => setSettingsDraft({ ...settingsDraft, flatShippingCharge: Number(e.target.value) })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-500 mb-1">Return window (days)</label>
                  <Input type="number" value={settingsDraft.returnWindowDays} onChange={(e) => setSettingsDraft({ ...settingsDraft, returnWindowDays: Number(e.target.value) })} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-500 mb-1">Top announcement bar</label>
                <Input value={settingsDraft.announcementText} onChange={(e) => setSettingsDraft({ ...settingsDraft, announcementText: e.target.value })} />
              </div>
              <div className="flex flex-wrap gap-6 text-sm pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={settingsDraft.codEnabled} onChange={(e) => setSettingsDraft({ ...settingsDraft, codEnabled: e.target.checked })} className="accent-[#0066FF]" />
                  Enable Cash on Delivery
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={settingsDraft.maintenanceMode} onChange={(e) => setSettingsDraft({ ...settingsDraft, maintenanceMode: e.target.checked })} className="accent-[#0066FF]" />
                  Maintenance mode
                </label>
              </div>
              <Button type="submit" variant="primary">Save store settings</Button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
