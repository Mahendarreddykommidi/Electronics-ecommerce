import { useEffect, useState } from 'react';
import { signOut } from 'firebase/auth';
import {
  Bell,
  Check,
  Clock,
  Heart,
  LogOut,
  MapPin,
  Package,
  Printer,
  RotateCcw,
  Trash2,
  Truck,
  User as UserIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  ORDER_STATUS_STEPS,
  type Address,
  type NotificationItem,
  type Order,
  type Product,
  type ReturnRequest,
  type UserProfile,
} from '../../types';
import { useStore } from '../../store/useStore';
import {
  cancelOrderCustomer,
  createReturnRequest,
  fetchAddresses,
  fetchNotifications,
  fetchUserOrders,
  fetchUserReturns,
  markNotificationRead,
  removeAddress,
  saveAddress,
  updateUserProfile,
} from '../../lib/db';
import { auth } from '../../lib/firebase';
import { cn, formatDateShort, formatDateTime, formatINR, generateSafeId } from '../../lib/utils';
import { Button, Input, Textarea } from '../ui';
import { ProductCard } from './ProductCard';

interface AccountViewProps {
  user: UserProfile | null;
  products: Product[];
  initialTab?: 'profile' | 'orders' | 'track' | 'addresses' | 'wishlist' | 'recent' | 'returns' | 'notifications';
  onOpenAuth: () => void;
  onProfileUpdated: (p: UserProfile) => void;
}

export function AccountView({
  user,
  products,
  initialTab = 'orders',
  onOpenAuth,
  onProfileUpdated,
}: AccountViewProps) {
  const { wishlist, recentlyViewed, navigate } = useStore();
  const [tab, setTab] = useState(initialTab);
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [returns, setReturns] = useState<ReturnRequest[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [trackInput, setTrackInput] = useState('');

  const [addrForm, setAddrForm] = useState({
    label: 'Home',
    fullName: '',
    phone: '',
    line1: '',
    city: '',
    state: '',
    pincode: '',
  });

  const [returnOrderId, setReturnOrderId] = useState('');
  const [returnReason, setReturnReason] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (!user) return;
    setDisplayName(user.displayName);
    setPhone(user.phone || '');
    setLoading(true);
    Promise.all([
      fetchUserOrders(user.uid).catch(() => []),
      fetchAddresses(user.uid).catch(() => []),
      fetchUserReturns(user.uid).catch(() => []),
      fetchNotifications(user.uid).catch(() => []),
    ])
      .then(([o, a, r, n]) => {
        setOrders(o);
        setAddresses(a);
        setReturns(r);
        setNotifications(n);
      })
      .finally(() => setLoading(false));
  }, [user]);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <UserIcon className="mx-auto h-12 w-12 text-neutral-300 dark:text-neutral-700 mb-4" />
        <h1 className="font-display text-2xl font-semibold text-neutral-950 dark:text-white">
          Sign in to manage your account
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          Track orders, save shipping addresses, request returns, and sync your wishlist.
        </p>
        <Button variant="primary" size="lg" className="mt-8" onClick={onOpenAuth}>
          Continue with Google
        </Button>
      </div>
    );
  }

  const wishlistProducts = wishlist.map((id) => products.find((p) => p.id === id)).filter(Boolean) as Product[];
  const recentProducts = recentlyViewed.map((id) => products.find((p) => p.id === id)).filter(Boolean) as Product[];
  const trackedOrder =
    orders.find((o) => o.orderNumber.toLowerCase() === trackInput.trim().toLowerCase() || o.id === trackInput.trim()) ||
    orders[0];

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateUserProfile(user.uid, { displayName, phone });
    onProfileUpdated({ ...user, displayName, phone });
    toast.success('Profile updated.');
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[1-9][0-9]{5}$/.test(addrForm.pincode)) {
      toast.error('Please enter a valid 6-digit PIN code.');
      return;
    }
    const newAddr: Address = {
      id: generateSafeId('addr'),
      ...addrForm,
      isDefault: addresses.length === 0,
    };
    await saveAddress(user.uid, newAddr);
    setAddresses((prev) => [...prev, newAddr]);
    setAddrForm({ label: 'Home', fullName: '', phone: '', line1: '', city: '', state: '', pincode: '' });
    toast.success('Address saved.');
  };

  const handleCancelOrder = async (order: Order) => {
    await cancelOrderCustomer(order);
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status: 'cancelled' } : o)));
    toast.success(`Order ${order.orderNumber} cancelled.`);
  };

  const handleReturnSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = orders.find((o) => o.id === returnOrderId);
    if (!target || returnReason.trim().length < 5) {
      toast.error('Select an order and provide a short reason.');
      return;
    }
    const req: ReturnRequest = {
      id: generateSafeId('ret'),
      orderId: target.id,
      orderNumber: target.orderNumber,
      userId: user.uid,
      customerEmail: user.email,
      reason: returnReason.trim(),
      status: 'requested',
      refundAmount: target.total,
      createdAt: new Date().toISOString(),
    };
    await createReturnRequest(req);
    setReturns((prev) => [req, ...prev]);
    setReturnOrderId('');
    setReturnReason('');
    toast.success('Return request submitted.');
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: { id: typeof tab; label: string; icon: React.ReactNode }[] = [
    { id: 'orders', label: 'Orders', icon: <Package className="h-4 w-4" /> },
    { id: 'track', label: 'Track Order', icon: <Truck className="h-4 w-4" /> },
    { id: 'wishlist', label: `Wishlist (${wishlistProducts.length})`, icon: <Heart className="h-4 w-4" /> },
    { id: 'addresses', label: 'Addresses', icon: <MapPin className="h-4 w-4" /> },
    { id: 'returns', label: 'Returns', icon: <RotateCcw className="h-4 w-4" /> },
    { id: 'recent', label: 'Recently Viewed', icon: <Clock className="h-4 w-4" /> },
    { id: 'notifications', label: `Notifications${unreadCount ? ` (${unreadCount})` : ''}`, icon: <Bell className="h-4 w-4" /> },
    { id: 'profile', label: 'Profile', icon: <UserIcon className="h-4 w-4" /> },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 dark:border-neutral-800 pb-6">
        <div>
          <h1 className="font-display text-3xl font-semibold text-neutral-950 dark:text-white">
            {user.displayName}
          </h1>
          <p className="mt-1 text-sm text-neutral-500">{user.email}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            await signOut(auth);
            toast.message('Signed out');
            navigate({ page: 'home' });
          }}
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </Button>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-10">
        <aside className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                'inline-flex items-center gap-2.5 rounded-lg px-3.5 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 text-left transition-colors cursor-pointer',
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

        <div className="min-w-0">
          {tab === 'orders' && (
            <div className="space-y-4">
              <h2 className="font-display text-xl font-semibold">Order history</h2>
              {loading ? (
                <p className="text-sm text-neutral-500 py-8">Loading orders...</p>
              ) : orders.length === 0 ? (
                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-12 text-center">
                  <p className="text-sm text-neutral-500">You have not placed any orders yet.</p>
                  <Button variant="primary" className="mt-5" onClick={() => navigate({ page: 'catalog' })}>
                    Start shopping
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => (
                    <div key={order.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 dark:border-neutral-900 pb-3">
                        <div className="text-xs text-neutral-500">
                          <span className="font-mono font-semibold text-neutral-950 dark:text-white mr-2">{order.orderNumber}</span>
                          · {formatDateShort(order.createdAt)} · <span className="capitalize">{order.status.replace(/_/g, ' ')}</span>
                        </div>
                        <div className="text-sm font-semibold tabular-nums">{formatINR(order.total)}</div>
                      </div>
                      <div className="space-y-1.5 text-sm">
                        {order.items.map((it, idx) => (
                          <div key={idx} className="flex justify-between gap-4 text-neutral-700 dark:text-neutral-300">
                            <span>{it.name} × {it.quantity}</span>
                            <span className="tabular-nums">{formatINR(it.lineTotal)}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-2 pt-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setTrackInput(order.orderNumber);
                            setTab('track');
                          }}
                        >
                          Track shipment
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => navigate({ page: 'order-success', orderId: order.id })}>
                          <Printer className="h-3.5 w-3.5" />
                          Invoice
                        </Button>
                        {!['delivered', 'cancelled', 'returned', 'refunded'].includes(order.status) && (
                          <Button variant="ghost" size="sm" className="text-red-600" onClick={() => handleCancelOrder(order)}>
                            Cancel order
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'track' && (
            <div className="space-y-6">
              <h2 className="font-display text-xl font-semibold">Track order status</h2>
              <div className="flex gap-2 max-w-md">
                <Input
                  value={trackInput}
                  onChange={(e) => setTrackInput(e.target.value)}
                  placeholder="Enter order number (e.g. VLT-123456)"
                  className="font-mono text-xs"
                />
              </div>

              {!trackedOrder ? (
                <p className="text-sm text-neutral-500">No orders available to track yet.</p>
              ) : (
                <div className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-mono text-base font-semibold">{trackedOrder.orderNumber}</div>
                      <div className="text-xs text-neutral-500 mt-0.5 capitalize">
                        Status: {trackedOrder.status.replace(/_/g, ' ')} · Payment: {trackedOrder.paymentStatus}
                      </div>
                    </div>
                    {trackedOrder.trackingNumber && (
                      <div className="text-xs text-right">
                        <div className="text-neutral-500">{trackedOrder.carrier || 'Express Courier'}</div>
                        <div className="font-mono font-semibold">{trackedOrder.trackingNumber}</div>
                      </div>
                    )}
                  </div>

                  {/* Visual timeline */}
                  <div className="space-y-3">
                    {ORDER_STATUS_STEPS.map((st, idx) => {
                      const currentIdx = ORDER_STATUS_STEPS.findIndex((s) => s.key === trackedOrder.status);
                      const isDone =
                        trackedOrder.status === 'delivered' || (currentIdx >= 0 && idx <= currentIdx);
                      return (
                        <div key={st.key} className="flex items-center gap-3">
                          <span
                            className={cn(
                              'flex h-6 w-6 items-center justify-center rounded-full shrink-0 text-[11px]',
                              isDone
                                ? 'bg-[#0066FF] text-white'
                                : 'border border-neutral-300 text-neutral-400 dark:border-neutral-700',
                            )}
                          >
                            {isDone ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                          </span>
                          <span
                            className={cn(
                              'text-sm',
                              isDone ? 'font-medium text-neutral-950 dark:text-white' : 'text-neutral-400',
                            )}
                          >
                            {st.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'wishlist' && (
            <div>
              <h2 className="font-display text-xl font-semibold mb-6">Saved wishlist</h2>
              {wishlistProducts.length === 0 ? (
                <p className="text-sm text-neutral-500 py-8">No saved items yet. Tap the heart icon on any product.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {wishlistProducts.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'recent' && (
            <div>
              <h2 className="font-display text-xl font-semibold mb-6">Recently viewed</h2>
              {recentProducts.length === 0 ? (
                <p className="text-sm text-neutral-500 py-8">Products you explore will appear here.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {recentProducts.map((p) => (
                    <ProductCard key={p.id} product={p} />
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'addresses' && (
            <div className="space-y-8">
              <div>
                <h2 className="font-display text-xl font-semibold mb-4">Saved addresses</h2>
                {addresses.length === 0 ? (
                  <p className="text-sm text-neutral-500">No saved addresses yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {addresses.map((addr) => (
                      <div key={addr.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-4 text-sm space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">{addr.label || 'Address'}</span>
                          <button
                            type="button"
                            onClick={async () => {
                              await removeAddress(user.uid, addr.id);
                              setAddresses((p) => p.filter((x) => x.id !== addr.id));
                              toast.success('Address removed');
                            }}
                            className="text-neutral-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <p>{addr.fullName}</p>
                        <p className="text-neutral-500">{addr.line1}</p>
                        <p className="text-neutral-500">{addr.city}, {addr.state} — {addr.pincode}</p>
                        <p className="text-neutral-500 tabular-nums">{addr.phone}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form onSubmit={handleAddAddress} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4 max-w-xl">
                <h3 className="font-display text-base font-semibold">Add new address</h3>
                <div className="grid grid-cols-2 gap-3">
                  <Input required placeholder="Label (Home / Office)" value={addrForm.label} onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value })} />
                  <Input required placeholder="Full name" value={addrForm.fullName} onChange={(e) => setAddrForm({ ...addrForm, fullName: e.target.value })} />
                </div>
                <Input required placeholder="Mobile number" value={addrForm.phone} onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })} />
                <Input required placeholder="Street address" value={addrForm.line1} onChange={(e) => setAddrForm({ ...addrForm, line1: e.target.value })} />
                <div className="grid grid-cols-3 gap-3">
                  <Input required placeholder="City" value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} />
                  <Input required placeholder="State" value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })} />
                  <Input required placeholder="PIN code" value={addrForm.pincode} onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })} />
                </div>
                <Button type="submit" variant="dark" size="sm">Save address</Button>
              </form>
            </div>
          )}

          {tab === 'returns' && (
            <div className="space-y-8">
              <form onSubmit={handleReturnSubmit} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4 max-w-xl">
                <h2 className="font-display text-lg font-semibold">Request a return or refund</h2>
                <select
                  value={returnOrderId}
                  onChange={(e) => setReturnOrderId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-neutral-200 bg-white px-3 text-sm dark:border-neutral-800 dark:bg-neutral-950"
                >
                  <option value="">Select an order</option>
                  {orders.map((o) => (
                    <option key={o.id} value={o.id}>{o.orderNumber} — {formatINR(o.total)}</option>
                  ))}
                </select>
                <Textarea
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="Describe the issue or reason for return..."
                  required
                />
                <Button type="submit" variant="primary" size="sm">Submit request</Button>
              </form>

              <div className="space-y-3">
                <h3 className="font-display text-base font-semibold">Past requests</h3>
                {returns.length === 0 ? (
                  <p className="text-sm text-neutral-500">No return requests submitted.</p>
                ) : (
                  returns.map((r) => (
                    <div key={r.id} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-4 text-sm flex justify-between gap-4">
                      <div>
                        <div className="font-mono font-semibold">{r.orderNumber}</div>
                        <p className="text-neutral-500 mt-1">{r.reason}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="capitalize font-medium">{r.status}</div>
                        <div className="text-xs tabular-nums text-neutral-500">{formatINR(r.refundAmount)}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="space-y-3">
              <h2 className="font-display text-xl font-semibold mb-4">Notifications</h2>
              {notifications.length === 0 ? (
                <p className="text-sm text-neutral-500">No notifications yet.</p>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={cn(
                      'rounded-xl border p-4 flex items-start justify-between gap-4 text-sm',
                      n.read
                        ? 'border-neutral-200 dark:border-neutral-800 opacity-75'
                        : 'border-[#0066FF]/40 bg-[#EBF3FF]/30 dark:bg-blue-950/20',
                    )}
                  >
                    <div>
                      <div className="font-semibold">{n.title}</div>
                      <p className="text-neutral-600 dark:text-neutral-400 mt-0.5">{n.message}</p>
                      <span className="text-xs text-neutral-400 mt-1 block">{formatDateTime(n.createdAt)}</span>
                    </div>
                    {!n.read && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          await markNotificationRead(n.id);
                          setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
                        }}
                      >
                        Mark read
                      </Button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="rounded-xl border border-neutral-200 dark:border-neutral-800 p-6 space-y-4 max-w-lg">
              <h2 className="font-display text-xl font-semibold">Personal information</h2>
              <div>
                <label className="block text-xs font-medium text-neutral-500 mb-1.5">Display name</label>
                <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-500 mb-1.5">Email (managed by Google Auth)</label>
                <Input value={user.email} disabled />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-500 mb-1.5">Phone number</label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" />
              </div>
              <Button type="submit" variant="primary">Save changes</Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
