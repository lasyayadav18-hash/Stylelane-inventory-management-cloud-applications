import React, { useState, useEffect } from 'react';
import { Routes, Route, NavLink, Link } from 'react-router-dom';
import { User, Package, Heart, MapPin, Bell, Lock, Trash2, RotateCcw, CheckCheck } from 'lucide-react';
import { api, formatCurrency, formatDate, formatDateTime } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from '../components/StatusBadge';
import { ProductCard } from '../components/ProductCard';

const ProfileSection: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    gender: user?.customer?.gender || '',
    dob: user?.customer?.dob || '',
  });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState(false);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/auth/profile', form);
      await refreshUser();
      toast.success('Profile updated');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const changePw = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/auth/change-password', pw);
      setPw({ currentPassword: '', newPassword: '' });
      toast.success('Password changed successfully');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="card-luxury p-6">
        <h2 className="font-serif text-xl font-bold text-obsidian">Profile Information</h2>
        {user?.customer && (
          <p className="mt-1 text-xs text-gold-dark font-semibold">
            Loyalty Points Balance: {user.customer.loyalty_points} pts
          </p>
        )}
        <form onSubmit={saveProfile} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/65">Full Name</label>
            <input required className="input-luxury" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/65">Email (read-only)</label>
            <input disabled className="input-luxury bg-ivory-warm" value={user?.email || ''} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/65">Phone</label>
            <input className="input-luxury" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          {user?.role === 'customer' && (
            <>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/65">Gender</label>
                <select className="input-luxury" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option value="">Prefer not to say</option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/65">Date of Birth</label>
                <input type="date" className="input-luxury" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
              </div>
            </>
          )}
          <div className="sm:col-span-2">
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving…' : 'Save Profile'}</button>
          </div>
        </form>
      </div>

      <div className="card-luxury p-6">
        <h2 className="flex items-center gap-2 font-serif text-xl font-bold text-obsidian">
          <Lock className="h-5 w-5 text-gold-dark" /> Change Password
        </h2>
        <form onSubmit={changePw} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <input type="password" required className="input-luxury" placeholder="Current password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} />
          <input type="password" required minLength={6} className="input-luxury" placeholder="New password (min 6 chars)" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} />
          <div className="sm:col-span-2">
            <button type="submit" className="btn-outline">Update Password</button>
          </div>
        </form>
      </div>
    </div>
  );
};

const OrdersSection: React.FC = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [returnDraft, setReturnDraft] = useState<any | null>(null);
  const [retForm, setRetForm] = useState({ type: 'return', reason: 'Size mismatch', description: '', exchange_size: 'L' });
  const toast = useToast();

  const load = () => {
    Promise.all([api.get('/customer/orders'), api.get('/customer/returns')]).then(([o, r]) => {
      setOrders(o.orders || []);
      setReturns(r.returns || []);
    });
  };

  useEffect(() => { load(); }, []);

  const cancelOrder = async (orderId: number, orderNumber: string) => {
    const ok = await toast.confirm({
      title: `Cancel Order ${orderNumber}?`,
      message: 'Stock will be automatically restored and paid orders will be queued for refund.',
      confirmLabel: 'Yes, Cancel Order',
      danger: true,
    });
    if (!ok) return;
    try {
      await api.post(`/customer/orders/${orderId}/cancel`, { reason: 'Cancelled by customer' });
      toast.success('Order cancelled and stock restored.');
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const submitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/customer/returns', {
        order_id: returnDraft.order_id,
        order_item_id: returnDraft.item_id,
        ...retForm,
      });
      toast.success('Request submitted!');
      setReturnDraft(null);
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const steps = ['Pending', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered'];

  return (
    <div className="space-y-5">
      <h2 className="font-serif text-2xl font-bold text-obsidian">Order History &amp; Tracking</h2>
      {orders.length === 0 ? (
        <div className="card-luxury p-12 text-center">
          <Package className="mx-auto h-10 w-10 text-sand-deep" />
          <p className="mt-3 text-sm text-obsidian/65">You haven’t placed any orders yet.</p>
          <Link to="/shop" className="btn-gold mt-4">Start Shopping</Link>
        </div>
      ) : (
        orders.map((o) => {
          const stepIdx = steps.indexOf(o.order_status);
          return (
            <div key={o.id} className="card-luxury p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand pb-3">
                <div>
                  <span className="font-mono text-sm font-bold text-obsidian">{o.order_number}</span>
                  <span className="ml-3 text-xs text-obsidian/55">{formatDate(o.created_at)}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-obsidian/50">
                    Payment <StatusBadge status={o.payment_status} />
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-obsidian/50">
                    Order <StatusBadge status={o.order_status} />
                  </span>
                  <span className="ml-1 font-bold text-obsidian">{formatCurrency(o.total_amount)}</span>
                </div>
              </div>

              {/* Tracking bar */}
              {stepIdx >= 0 && (
                <div className="flex items-center gap-1 overflow-x-auto pb-1">
                  {steps.map((s, idx) => (
                    <div key={s} className="flex items-center flex-1 min-w-[76px]">
                      <div className="flex flex-col items-center w-full">
                        <div className={`h-2 w-full rounded-full ${idx <= stepIdx ? 'bg-gold' : 'bg-sand'}`} />
                        <span className={`mt-1 text-[9px] font-semibold text-center ${idx <= stepIdx ? 'text-obsidian' : 'text-obsidian/35'}`}>
                          {s}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="divide-y divide-sand/60">
                {(o.items || []).map((item: any) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs">
                    <div className="flex items-center gap-3">
                      <img src={item.image_url} alt="" className="h-14 w-11 rounded-sm object-cover bg-ivory-warm" />
                      <div>
                        <p className="font-semibold text-obsidian">{item.product_name}</p>
                        <p className="text-obsidian/55">{item.color} / {item.size} × {item.quantity} · <StatusBadge status={item.item_status} /></p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold">{formatCurrency(item.total_price)}</span>
                      {o.order_status === 'Delivered' && (
                        <button
                          onClick={() => setReturnDraft({ order_id: o.id, item_id: item.id, name: item.product_name })}
                          className="inline-flex items-center gap-1 rounded-sm border border-sand-deep px-2 py-1 text-[11px] font-medium hover:border-obsidian"
                        >
                          <RotateCcw className="h-3 w-3" /> Return / Exchange
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-obsidian/60">
                <span>Tracking: <strong className="font-mono">{o.tracking_number}</strong> · Payment: <strong className="uppercase">{o.payment_method}</strong></span>
                {['Pending', 'Confirmed', 'Processing'].includes(o.order_status) && (
                  <button onClick={() => cancelOrder(o.id, o.order_number)} className="text-red-600 font-semibold hover:underline">
                    Cancel Order
                  </button>
                )}
              </div>
            </div>
          );
        })
      )}

      {returns.length > 0 && (
        <div className="card-luxury p-5">
          <h3 className="font-serif text-lg font-bold text-obsidian mb-3">My Return &amp; Exchange Requests</h3>
          <div className="space-y-2 text-xs">
            {returns.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-sand bg-ivory p-3">
                <div>
                  <p className="font-semibold">{r.product_name} ({r.order_number})</p>
                  <p className="text-obsidian/60 capitalize">{r.type}: {r.reason}</p>
                </div>
                <StatusBadge status={r.status} />
              </div>
            ))}
          </div>
        </div>
      )}

      {returnDraft && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/60 p-4 backdrop-blur-sm">
          <form onSubmit={submitReturn} className="w-full max-w-md rounded-md border border-sand bg-white p-6 shadow-luxury space-y-3">
            <h3 className="font-serif text-xl font-bold">Return / Exchange Request</h3>
            <p className="text-xs text-obsidian/60">{returnDraft.name}</p>
            <select className="input-luxury py-2 text-xs" value={retForm.type} onChange={(e) => setRetForm({ ...retForm, type: e.target.value })}>
              <option value="return">Return for Refund</option>
              <option value="exchange">Exchange Size</option>
            </select>
            {retForm.type === 'exchange' && (
              <input className="input-luxury py-2 text-xs" placeholder="Preferred new size (e.g. L)" value={retForm.exchange_size} onChange={(e) => setRetForm({ ...retForm, exchange_size: e.target.value })} />
            )}
            <input required className="input-luxury py-2 text-xs" placeholder="Reason" value={retForm.reason} onChange={(e) => setRetForm({ ...retForm, reason: e.target.value })} />
            <textarea rows={2} className="input-luxury text-xs" placeholder="Additional details" value={retForm.description} onChange={(e) => setRetForm({ ...retForm, description: e.target.value })} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setReturnDraft(null)} className="btn-outline py-2 text-xs">Cancel</button>
              <button type="submit" className="btn-primary py-2 text-xs">Submit Request</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

const WishlistSection: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const { wishlistIds } = useAuth();
  useEffect(() => {
    api.get('/customer/wishlist').then((res) => setItems(res.items || []));
  }, []);
  // Keep displayed list synced instantly when user toggles heart off
  const visibleItems = items.filter((p) => wishlistIds.includes(p.id));
  return (
    <div>
      <h2 className="font-serif text-2xl font-bold text-obsidian mb-5">My Wishlist ({visibleItems.length})</h2>
      {visibleItems.length === 0 ? (
        <div className="card-luxury p-12 text-center">
          <Heart className="mx-auto h-10 w-10 text-sand-deep" />
          <p className="mt-3 text-sm text-obsidian/65">Your wishlist is empty.</p>
          <Link to="/shop" className="btn-gold mt-4">Discover Styles</Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
          {visibleItems.map((p) => <ProductCard key={p.id} product={p} />)}
        </div>
      )}
    </div>
  );
};

const AddressesSection: React.FC = () => {
  const [addresses, setAddresses] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const emptyAddr = { label: 'Home', full_name: '', phone: '', line1: '', line2: '', city: '', state: '', postal_code: '', is_default: false };
  const [form, setForm] = useState(emptyAddr);
  const toast = useToast();

  const load = () => api.get('/customer/addresses').then((res) => setAddresses(res.addresses || []));
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/customer/addresses/${editingId}`, form);
        toast.success('Address updated');
      } else {
        await api.post('/customer/addresses', form);
        toast.success('Address added');
      }
      setForm(emptyAddr);
      setEditingId(null);
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const setDefault = async (a: any) => {
    try {
      await api.put(`/customer/addresses/${a.id}`, { ...a, is_default: true });
      toast.success('Default delivery address updated');
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const del = async (id: number) => {
    await api.del(`/customer/addresses/${id}`);
    toast.info('Address deleted');
    load();
  };

  return (
    <div className="space-y-6">
      <h2 className="font-serif text-2xl font-bold text-obsidian">Saved Delivery Addresses</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {addresses.map((a) => (
          <div key={a.id} className="card-luxury p-4 text-xs relative">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold uppercase tracking-wider text-gold-dark">{a.label} {a.is_default ? '· Default' : ''}</span>
              <div className="flex items-center gap-2">
                {!a.is_default && (
                  <button onClick={() => setDefault(a)} className="text-[11px] font-medium text-obsidian/65 hover:text-gold-dark hover:underline">
                    Set Default
                  </button>
                )}
                <button
                  onClick={() => {
                    setEditingId(a.id);
                    setForm({
                      label: a.label, full_name: a.full_name, phone: a.phone, line1: a.line1,
                      line2: a.line2 || '', city: a.city, state: a.state, postal_code: a.postal_code,
                      is_default: Boolean(a.is_default),
                    });
                  }}
                  className="text-[11px] font-medium text-obsidian hover:text-gold-dark hover:underline"
                >
                  Edit
                </button>
                <button onClick={() => del(a.id)} className="text-red-500 hover:text-red-700"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
            <p className="mt-2 font-semibold text-sm text-obsidian">{a.full_name}</p>
            <p className="text-obsidian/70">{a.line1}{a.line2 ? `, ${a.line2}` : ''}</p>
            <p className="text-obsidian/70">{a.city}, {a.state} — {a.postal_code}</p>
            <p className="mt-1 text-obsidian/55">{a.phone}</p>
          </div>
        ))}
      </div>
      <form onSubmit={save} className="card-luxury p-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <h3 className="font-serif text-lg font-bold sm:col-span-2">{editingId ? 'Edit Address' : 'Add New Address'}</h3>
        <input required className="input-luxury py-2 text-xs" placeholder="Label" value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} />
        <input required className="input-luxury py-2 text-xs" placeholder="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
        <input required className="input-luxury py-2 text-xs" placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <input required className="input-luxury py-2 text-xs" placeholder="Postal Code" value={form.postal_code} onChange={(e) => setForm({ ...form, postal_code: e.target.value })} />
        <input required className="input-luxury py-2 text-xs sm:col-span-2" placeholder="Address Line 1" value={form.line1} onChange={(e) => setForm({ ...form, line1: e.target.value })} />
        <input className="input-luxury py-2 text-xs sm:col-span-2" placeholder="Apartment / Landmark (optional)" value={form.line2} onChange={(e) => setForm({ ...form, line2: e.target.value })} />
        <input required className="input-luxury py-2 text-xs" placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
        <input required className="input-luxury py-2 text-xs" placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} />
        <div className="sm:col-span-2 flex gap-2">
          <button type="submit" className="btn-primary py-2 text-xs">{editingId ? 'Update Address' : 'Save Address'}</button>
          {editingId && (
            <button type="button" onClick={() => { setEditingId(null); setForm(emptyAddr); }} className="btn-outline py-2 text-xs">Cancel</button>
          )}
        </div>
      </form>
    </div>
  );
};

const NotificationsSection: React.FC = () => {
  const [notifs, setNotifs] = useState<any[]>([]);
  const { refreshBadges } = useAuth();
  const load = () => api.get('/customer/notifications').then((res) => setNotifs(res.notifications || []));
  useEffect(() => { load(); }, []);

  const markAll = async () => {
    await api.put('/customer/notifications/read-all');
    await load();
    await refreshBadges();
  };

  const markOne = async (id: number) => {
    await api.put(`/customer/notifications/${id}/read`);
    await load();
    await refreshBadges();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-2xl font-bold text-obsidian">Notifications</h2>
        <button onClick={markAll} className="btn-outline py-1.5 px-3 text-xs"><CheckCheck className="h-3.5 w-3.5" /> Mark all read</button>
      </div>
      {notifs.length === 0 ? (
        <div className="card-luxury p-10 text-center text-sm text-obsidian/55">You’re all caught up!</div>
      ) : (
        notifs.map((n) => (
          <div key={n.id} className={`card-luxury p-4 text-sm ${n.is_read ? 'opacity-70' : 'border-l-4 border-l-gold'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-bold text-obsidian">{n.title}</p>
              <div className="flex items-center gap-3">
                {!n.is_read && (
                  <button onClick={() => markOne(n.id)} className="text-[11px] font-semibold text-gold-dark hover:underline">
                    Mark read
                  </button>
                )}
                <span className="text-[11px] text-obsidian/45">{formatDateTime(n.created_at)}</span>
              </div>
            </div>
            <p className="mt-1 text-xs text-obsidian/70">{n.message}</p>
          </div>
        ))
      )}
    </div>
  );
};

export const CustomerAccountPage: React.FC = () => {
  const nav = [
    { to: '/account', label: 'Profile', icon: User, end: true },
    { to: '/account/orders', label: 'Orders & Returns', icon: Package },
    { to: '/account/wishlist', label: 'Wishlist', icon: Heart },
    { to: '/account/addresses', label: 'Addresses', icon: MapPin },
    { to: '/account/notifications', label: 'Notifications', icon: Bell },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <div className="card-luxury p-3 space-y-1">
            {nav.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-sm px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive ? 'bg-obsidian text-gold-light' : 'text-obsidian/75 hover:bg-ivory-warm'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                {label}
              </NavLink>
            ))}
          </div>
        </aside>
        <div className="lg:col-span-9">
          <Routes>
            <Route index element={<ProfileSection />} />
            <Route path="orders" element={<OrdersSection />} />
            <Route path="wishlist" element={<WishlistSection />} />
            <Route path="addresses" element={<AddressesSection />} />
            <Route path="notifications" element={<NotificationsSection />} />
          </Routes>
        </div>
      </div>
    </div>
  );
};
