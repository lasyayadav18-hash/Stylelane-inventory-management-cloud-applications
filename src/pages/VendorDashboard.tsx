import React, { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Wallet,
  RotateCcw,
  Store,
  Plus,
  Pencil,
  Trash2,
  AlertTriangle,
  BarChart3,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { DashboardLayout } from '../components/DashboardLayout';
import { StatusBadge } from '../components/StatusBadge';
import { ProductFormModal } from '../components/ProductFormModal';
import { api, formatCurrency, formatDate } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const VendorOverview: React.FC = () => {
  const [data, setData] = useState<any | null>(null);
  useEffect(() => {
    api.get('/vendor/dashboard').then(setData).catch(() => {});
  }, []);

  if (!data) return <div className="py-12 text-center text-sm text-obsidian/60">Loading vendor studio…</div>;
  const k = data.kpis || {};
  const v = data.vendor || {};

  return (
    <div className="space-y-6">
      {v.approval_status !== 'approved' && (
        <div className="flex items-start gap-3 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-bold">Store Status: {v.approval_status?.toUpperCase()}</p>
            <p className="text-xs mt-0.5">
              Your vendor account is awaiting Admin approval. Once approved, you can publish products (each product is reviewed before going live) and receive customer payouts.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Gross Sales', value: formatCurrency(k.grossSales), sub: `${k.unitsSold} units sold` },
          { label: 'Commission Deducted', value: formatCurrency(k.commissionTotal), sub: `${v.commission_rate || 12}% rate` },
          { label: 'Net Earnings', value: formatCurrency(k.netEarnings), sub: `Paid: ${formatCurrency(k.totalPaidOut)}` },
          { label: 'Available for Payout', value: formatCurrency(k.availableBalance), sub: `Pending req: ${formatCurrency(k.pendingPayouts)}` },
          { label: 'My Products', value: k.totalProducts, sub: `${k.approvedProducts} live · ${k.pendingProducts} pending` },
          { label: 'Open Orders', value: k.openOrders, sub: 'Awaiting dispatch' },
          { label: 'Low Stock Variants', value: k.lowStockCount, sub: 'Needs restocking' },
          { label: 'Open Returns', value: k.openReturns, sub: 'Review needed' },
        ].map((card) => (
          <div key={card.label} className="card-luxury p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-obsidian/55">{card.label}</p>
            <p className="mt-1.5 font-serif text-2xl font-bold text-obsidian">{card.value}</p>
            <p className="text-[11px] text-gold-dark">{card.sub}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="card-luxury p-5 lg:col-span-7">
          <h3 className="font-serif text-lg font-bold text-obsidian">Monthly Sales vs Net Earnings</h3>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthlySales || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE1D3" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(val) => `₹${Math.round(val / 1000)}k`} />
                <Tooltip formatter={(val: any) => formatCurrency(val)} />
                <Bar dataKey="sales" fill="#111111" name="Gross Sales" radius={[3, 3, 0, 0]} />
                <Bar dataKey="earnings" fill="#C5A059" name="Net Earnings" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-luxury p-5 lg:col-span-5">
          <h3 className="font-serif text-lg font-bold text-obsidian mb-3">Recent Store Orders</h3>
          <div className="space-y-2 text-xs">
            {(data.recentOrders || []).length === 0 ? (
              <p className="text-obsidian/50">No orders containing your products yet.</p>
            ) : (
              data.recentOrders.map((o: any) => (
                <div key={o.id} className="flex items-center justify-between border-b border-sand/60 pb-2">
                  <div>
                    <p className="font-semibold text-obsidian">{o.product_name}</p>
                    <p className="text-[10px] text-obsidian/50">{o.order_number} · Qty {o.quantity}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold">{formatCurrency(o.vendor_earning)}</p>
                    <StatusBadge status={o.item_status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const VendorProducts: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);

  const load = () => {
    const qs = searchQ.trim() ? `?q=${encodeURIComponent(searchQ.trim())}` : '';
    api.get(`/vendor/products${qs}`).then((r) => setProducts(r.products || []));
  };
  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [searchQ]);
  useEffect(() => {
    api.get('/catalog/categories').then((r) => setCategories(r.flat || []));
  }, []);

  const del = async (p: any) => {
    const ok = await toast.confirm({ title: `Delete "${p.name}"?`, message: 'Ordered products will be archived automatically.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try {
      const res = await api.del(`/vendor/products/${p.id}`);
      toast.success(res.message);
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const approved = user?.vendor?.approval_status === 'approved';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <input value={searchQ} onChange={(e) => setSearchQ(e.target.value)} placeholder="Search my products or SKU…" className="input-luxury py-2 text-xs w-60" />
        <button disabled={!approved} onClick={() => setShowAdd(true)} className="btn-gold py-2 text-xs">
          <Plus className="h-4 w-4" /> Add New Product
        </button>
      </div>

      <div className="card-luxury overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sand bg-ivory uppercase text-[10px] tracking-wider text-obsidian/60">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Approval</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand/60">
              {products.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-obsidian/50">No products yet. Add your first design!</td></tr>
              ) : products.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-2.5 flex items-center gap-3">
                    <img src={p.primary_image} alt="" className="h-11 w-9 rounded-sm object-cover bg-ivory-warm" />
                    <div>
                      <p className="font-semibold text-obsidian">{p.name}</p>
                      <p className="font-mono text-[10px] text-obsidian/50">{p.sku}</p>
                    </div>
                  </td>
                  <td className="px-4 py-2.5">{p.subcategory_name || p.category_name}</td>
                  <td className="px-4 py-2.5 font-semibold">{formatCurrency(p.selling_price)}</td>
                  <td className="px-4 py-2.5 font-bold">{p.total_stock}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={p.approval_status} /></td>
                  <td className="px-4 py-2.5 text-right whitespace-nowrap">
                    <button disabled={!approved} onClick={() => setEditing(p)} className="mr-1 rounded-sm border border-sand p-1.5 hover:border-obsidian disabled:opacity-40"><Pencil className="h-3.5 w-3.5" /></button>
                    <button disabled={!approved} onClick={() => del(p)} className="rounded-sm border border-sand p-1.5 text-red-600 hover:border-red-600 disabled:opacity-40"><Trash2 className="h-3.5 w-3.5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {(showAdd || editing) && (
        <ProductFormModal mode="vendor" product={editing} categories={categories} onClose={() => { setShowAdd(false); setEditing(null); }} onSaved={load} />
      )}
    </div>
  );
};

const VendorOrders: React.FC = () => {
  const toast = useToast();
  const [items, setItems] = useState<any[]>([]);
  const load = () => api.get('/vendor/orders').then((r) => setItems(r.items || []));
  useEffect(() => { load(); }, []);

  const updateStatus = async (itemId: number, status: string) => {
    try {
      const res = await api.put(`/vendor/orders/${itemId}/status`, { status });
      toast.success(res.message);
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  return (
    <div className="card-luxury overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-sand bg-ivory uppercase text-[10px] tracking-wider text-obsidian/60">
            <tr>
              <th className="px-4 py-3">Order / Date</th>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Destination</th>
              <th className="px-4 py-3">Earning</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Preparation</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand/60">
            {items.map((it) => (
              <tr key={it.id}>
                <td className="px-4 py-3">
                  <p className="font-mono font-bold">{it.order_number}</p>
                  <p className="text-[10px] text-obsidian/50">{formatDate(it.order_date)}</p>
                </td>
                <td className="px-4 py-3">
                  <p className="font-semibold">{it.product_name}</p>
                  <p className="text-[10px] text-obsidian/55">{it.color}/{it.size} × {it.quantity}</p>
                </td>
                <td className="px-4 py-3 text-obsidian/70">{it.delivery_city}</td>
                <td className="px-4 py-3 font-bold text-emerald-700">{formatCurrency(it.vendor_earning)}</td>
                <td className="px-4 py-3"><StatusBadge status={it.item_status} /></td>
                <td className="px-4 py-3">
                  <select
                    value={it.item_status}
                    disabled={['Cancelled', 'Delivered', 'Returned', 'Refunded'].includes(it.item_status)}
                    onChange={(e) => updateStatus(it.id, e.target.value)}
                    className="input-luxury py-1 text-[11px] w-32"
                  >
                    <option value={it.item_status}>{it.item_status}</option>
                    {['Confirmed', 'Processing', 'Packed', 'Shipped'].filter((s) => s !== it.item_status).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const VendorEarnings: React.FC = () => {
  const toast = useToast();
  const [data, setData] = useState<any>({ financials: {}, payouts: [], transactions: [] });
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');

  const load = () => api.get('/vendor/earnings').then(setData);
  useEffect(() => { load(); }, []);

  const requestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/vendor/payouts', { amount: Number(amount), note });
      toast.success(res.message);
      setAmount('');
      setNote('');
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const f = data.financials || {};
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card-luxury p-4"><p className="text-[11px] uppercase text-obsidian/55">Gross Sales</p><p className="mt-1 font-serif text-2xl font-bold">{formatCurrency(f.grossSales)}</p></div>
        <div className="card-luxury p-4"><p className="text-[11px] uppercase text-obsidian/55">Commission</p><p className="mt-1 font-serif text-2xl font-bold text-red-700">−{formatCurrency(f.commissionTotal)}</p></div>
        <div className="card-luxury p-4"><p className="text-[11px] uppercase text-obsidian/55">Paid Out</p><p className="mt-1 font-serif text-2xl font-bold text-emerald-700">{formatCurrency(f.totalPaidOut)}</p></div>
        <div className="card-luxury p-4"><p className="text-[11px] uppercase text-obsidian/55">Available Balance</p><p className="mt-1 font-serif text-2xl font-bold text-gold-dark">{formatCurrency(f.availableBalance)}</p></div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={requestPayout} className="card-luxury p-5 space-y-3 lg:col-span-5">
          <h3 className="font-serif text-lg font-bold">Request Payout</h3>
          <input type="number" required min={100} max={f.availableBalance || 1000000} className="input-luxury" placeholder={`Amount ₹ (Max ${f.availableBalance || 0})`} value={amount} onChange={(e) => setAmount(e.target.value)} />
          <input className="input-luxury" placeholder="Optional note (e.g. Monthly settlement)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button type="submit" className="btn-gold w-full">Submit Payout Request</button>
        </form>

        <div className="card-luxury p-5 lg:col-span-7">
          <h3 className="font-serif text-lg font-bold mb-3">Payout History</h3>
          <div className="space-y-2 text-xs">
            {(data.payouts || []).map((p: any) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-sand bg-ivory p-3">
                <div>
                  <p className="font-bold text-obsidian">{formatCurrency(p.amount)}</p>
                  <p className="text-[10px] text-obsidian/55">{formatDate(p.requested_at)} · Ref: {p.reference_number || 'Pending'}</p>
                </div>
                <StatusBadge status={p.status} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card-luxury overflow-hidden">
        <div className="border-b border-sand bg-ivory px-5 py-3"><h3 className="font-serif text-lg font-bold">Itemized Commission Ledger</h3></div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sand uppercase text-[10px] tracking-wider text-obsidian/60">
              <tr><th className="px-4 py-2.5">Order</th><th className="px-4 py-2.5">Product</th><th className="px-4 py-2.5">Sale</th><th className="px-4 py-2.5">Commission</th><th className="px-4 py-2.5">Net Earning</th><th className="px-4 py-2.5">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-sand/60">
              {(data.transactions || []).map((t: any) => (
                <tr key={t.id}>
                  <td className="px-4 py-2.5 font-mono">{t.order_number}</td>
                  <td className="px-4 py-2.5">{t.product_name} × {t.quantity}</td>
                  <td className="px-4 py-2.5">{formatCurrency(t.total_price)}</td>
                  <td className="px-4 py-2.5 text-red-700">−{formatCurrency(t.commission_amount)} ({t.commission_rate}%)</td>
                  <td className="px-4 py-2.5 font-bold text-emerald-700">{formatCurrency(t.vendor_earning)}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={t.item_status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const VendorReturns: React.FC = () => {
  const toast = useToast();
  const [returns, setReturns] = useState<any[]>([]);
  const load = () => api.get('/vendor/returns').then((r) => setReturns(r.returns || []));
  useEffect(() => { load(); }, []);

  const act = async (id: number, status: string) => {
    try {
      await api.put(`/vendor/returns/${id}`, { status });
      toast.success(`Return marked ${status}`);
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  return (
    <div className="card-luxury overflow-hidden">
      <table className="w-full text-left text-xs">
        <thead className="border-b border-sand bg-ivory uppercase text-[10px] tracking-wider text-obsidian/60">
          <tr><th className="px-4 py-3">Order / Product</th><th className="px-4 py-3">Reason</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Action</th></tr>
        </thead>
        <tbody className="divide-y divide-sand/60">
          {returns.length === 0 ? <tr><td colSpan={4} className="p-8 text-center text-obsidian/50">No return requests for your store.</td></tr> : returns.map((r) => (
            <tr key={r.id}>
              <td className="px-4 py-3"><p className="font-semibold">{r.product_name}</p><p className="font-mono text-[10px] text-obsidian/50">{r.order_number}</p></td>
              <td className="px-4 py-3 capitalize">{r.type}: {r.reason}</td>
              <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
              <td className="px-4 py-3 flex gap-1.5">
                {r.status === 'requested' && (
                  <>
                    <button onClick={() => act(r.id, 'approved')} className="btn-primary py-1 px-2 text-[11px]">Approve</button>
                    <button onClick={() => act(r.id, 'rejected')} className="btn-danger py-1 px-2 text-[11px]">Reject</button>
                  </>
                )}
                {r.status === 'approved' && <button onClick={() => act(r.id, 'received')} className="btn-gold py-1 px-2 text-[11px]">Mark Received</button>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const VendorReports: React.FC = () => {
  const [data, setData] = useState<any>({ topProducts: [], byStatus: [] });
  useEffect(() => { api.get('/vendor/reports').then(setData); }, []);
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="card-luxury p-5">
        <h3 className="font-serif text-lg font-bold mb-3">Top Selling Products</h3>
        <div className="space-y-2 text-xs">
          {(data.topProducts || []).map((p: any) => (
            <div key={p.sku} className="flex justify-between border-b border-sand/60 pb-2">
              <span><strong>{p.product_name}</strong> ({p.units} sold)</span>
              <span className="font-bold text-emerald-700">{formatCurrency(p.earning)}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="card-luxury p-5">
        <h3 className="font-serif text-lg font-bold mb-3">Order Fulfillment Breakdown</h3>
        <div className="grid grid-cols-2 gap-3">
          {(data.byStatus || []).map((s: any) => (
            <div key={s.status} className="rounded-sm border border-sand bg-ivory p-3">
              <StatusBadge status={s.status} />
              <p className="mt-1 font-serif text-2xl font-bold">{s.count}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

const VendorProfile: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const v = user?.vendor;
  const [form, setForm] = useState({
    store_name: v?.store_name || '',
    business_email: v?.business_email || '',
    phone: v?.phone || '',
    gst_number: v?.gst_number || '',
    address: v?.address || '',
    description: v?.description || '',
    payout_upi: v?.payout_upi || '',
    bank_account_last4: v?.bank_account_last4 || '',
    bank_ifsc: v?.bank_ifsc || '',
  });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/vendor/profile', form);
      await refreshUser();
      toast.success('Vendor profile updated');
    } catch (err: any) { toast.error(err.message); }
  };

  return (
    <form onSubmit={save} className="card-luxury p-6 max-w-2xl grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><h3 className="font-serif text-xl font-bold">Store &amp; Payout Settings</h3></div>
      <input required className="input-luxury" placeholder="Store Name" value={form.store_name} onChange={(e) => setForm({ ...form, store_name: e.target.value })} />
      <input className="input-luxury" placeholder="Business Email" value={form.business_email} onChange={(e) => setForm({ ...form, business_email: e.target.value })} />
      <input className="input-luxury" placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
      <input className="input-luxury" placeholder="GST Number" value={form.gst_number} onChange={(e) => setForm({ ...form, gst_number: e.target.value })} />
      <input className="input-luxury sm:col-span-2" placeholder="Studio Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
      <textarea rows={3} className="input-luxury sm:col-span-2" placeholder="Brand Bio" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
      <input className="input-luxury" placeholder="Payout UPI ID" value={form.payout_upi} onChange={(e) => setForm({ ...form, payout_upi: e.target.value })} />
      <input className="input-luxury" placeholder="Bank IFSC" value={form.bank_ifsc} onChange={(e) => setForm({ ...form, bank_ifsc: e.target.value })} />
      <input className="input-luxury" maxLength={4} placeholder="Bank Account Last 4 Digits" value={form.bank_account_last4} onChange={(e) => setForm({ ...form, bank_account_last4: e.target.value.replace(/\D/g, '') })} />
      <div className="sm:col-span-2"><button type="submit" className="btn-primary">Save Store Profile</button></div>
    </form>
  );
};

export const VendorDashboard: React.FC = () => {
  const { user } = useAuth();
  const nav = [
    { label: 'Overview', to: '/vendor', icon: LayoutDashboard, end: true },
    { label: 'My Products', to: '/vendor/products', icon: Package },
    { label: 'My Orders', to: '/vendor/orders', icon: ShoppingBag },
    { label: 'Earnings & Payouts', to: '/vendor/earnings', icon: Wallet },
    { label: 'Returns', to: '/vendor/returns', icon: RotateCcw },
    { label: 'Sales Reports', to: '/vendor/reports', icon: BarChart3 },
    { label: 'Store Profile', to: '/vendor/profile', icon: Store },
  ];

  return (
    <DashboardLayout
      title={user?.vendor?.store_name || 'Vendor Studio'}
      subtitle="Manage your private catalog, order prep, earnings, and payout requests."
      portalLabel="Vendor Portal"
      navItems={nav}
    >
      <Routes>
        <Route index element={<VendorOverview />} />
        <Route path="products" element={<VendorProducts />} />
        <Route path="orders" element={<VendorOrders />} />
        <Route path="earnings" element={<VendorEarnings />} />
        <Route path="returns" element={<VendorReturns />} />
        <Route path="reports" element={<VendorReports />} />
        <Route path="profile" element={<VendorProfile />} />
      </Routes>
    </DashboardLayout>
  );
};
