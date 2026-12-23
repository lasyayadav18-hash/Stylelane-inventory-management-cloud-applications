import React, { useState, useEffect } from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  FolderTree,
  Users,
  Store,
  ShoppingBag,
  CreditCard,
  Ticket,
  Boxes,
  BarChart3,
  ScrollText,
  Image as ImageIcon,
  Settings,
  RotateCcw,
  Check,
  X,
  Database,
  Download,
  UserPlus,
  Plus,
  Trash2,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { DashboardLayout } from '../components/DashboardLayout';
import { ProductsModule, InventoryModule, OrdersModule, ReturnsModule } from '../components/OpsModules';
import { AnalyticsView } from '../components/AnalyticsView';
import { StatusBadge } from '../components/StatusBadge';
import { api, formatCurrency, formatDate, formatDateTime } from '../lib/api';
import { useToast } from '../context/ToastContext';

const AdminOverview: React.FC = () => {
  const [data, setData] = useState<any | null>(null);
  useEffect(() => { api.get('/admin/dashboard').then(setData); }, []);
  if (!data) return <div className="py-12 text-center text-sm text-obsidian/60">Loading command center…</div>;
  const k = data.kpis || {};

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          { label: 'Total Revenue', value: formatCurrency(k.totalRevenue), sub: `${k.totalOrders} total orders` },
          { label: 'Inventory Retail Value', value: formatCurrency(k.inventoryRetailValue), sub: `${k.totalUnitsInStock} units stocked` },
          { label: 'Total Products', value: k.totalProducts, sub: `${k.pendingProducts} awaiting approval` },
          { label: 'Low Stock Alerts', value: k.lowStockAlerts, sub: 'Variants ≤ threshold' },
          { label: 'Total Customers', value: k.totalCustomers, sub: 'Registered shoppers' },
          { label: 'Total Vendors', value: k.totalVendors, sub: `${k.pendingVendors} pending review` },
          { label: 'Operations Managers', value: k.totalManagers, sub: 'Active staff accounts' },
          { label: 'Pending Payouts', value: formatCurrency(k.pendingPayoutAmount), sub: `${k.pendingPayoutCount} vendor request(s)` },
        ].map((c) => (
          <div key={c.label} className="card-luxury p-4">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-obsidian/55">{c.label}</p>
            <p className="mt-1 font-serif text-2xl font-bold text-obsidian">{c.value}</p>
            <p className="text-[11px] text-gold-dark">{c.sub}</p>
          </div>
        ))}
      </div>

      {/* Pending Action Bar */}
      {(k.pendingVendors > 0 || k.pendingProducts > 0 || k.pendingPayoutCount > 0) && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-gold/50 bg-gold-soft px-4 py-3 text-xs">
          <span className="font-bold uppercase tracking-wider text-obsidian">Pending Actions:</span>
          {k.pendingVendors > 0 && <Link to="/admin/vendors" className="rounded-sm bg-obsidian px-2.5 py-1 font-semibold text-gold-light">{k.pendingVendors} Vendor Approval(s)</Link>}
          {k.pendingProducts > 0 && <Link to="/admin/products" className="rounded-sm bg-obsidian px-2.5 py-1 font-semibold text-gold-light">{k.pendingProducts} Product Review(s)</Link>}
          {k.pendingPayoutCount > 0 && <Link to="/admin/payments" className="rounded-sm bg-obsidian px-2.5 py-1 font-semibold text-gold-light">{k.pendingPayoutCount} Payout Request(s)</Link>}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="card-luxury p-5 lg:col-span-8">
          <h3 className="font-serif text-lg font-bold text-obsidian">Monthly Revenue Growth</h3>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.monthlyRevenue || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE1D3" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(v: any) => formatCurrency(v)} />
                <Area type="monotone" dataKey="revenue" stroke="#111111" strokeWidth={2} fill="#C5A059" fillOpacity={0.35} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-luxury p-5 lg:col-span-4">
          <h3 className="font-serif text-lg font-bold text-obsidian mb-3">Recent Activity Logs</h3>
          <div className="space-y-2.5 text-xs">
            {(data.recentLogs || []).slice(0, 7).map((l: any) => (
              <div key={l.id} className="border-b border-sand/60 pb-2">
                <p className="font-semibold text-obsidian">{l.action}</p>
                <p className="text-[11px] text-obsidian/65 line-clamp-1">{l.details}</p>
                <p className="text-[10px] text-obsidian/45">{l.user_name} ({l.user_role}) · {formatDateTime(l.created_at)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card-luxury overflow-hidden">
        <div className="border-b border-sand bg-ivory px-5 py-3 flex justify-between items-center">
          <h3 className="font-serif text-lg font-bold">Recent Orders</h3>
          <Link to="/admin/orders" className="text-xs font-semibold text-gold-dark hover:underline">Manage All →</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sand uppercase text-[10px] tracking-wider text-obsidian/60">
              <tr><th className="px-4 py-2.5">Order ID</th><th className="px-4 py-2.5">Customer</th><th className="px-4 py-2.5">Amount</th><th className="px-4 py-2.5">Payment</th><th className="px-4 py-2.5">Status</th></tr>
            </thead>
            <tbody className="divide-y divide-sand/60">
              {(data.recentOrders || []).map((o: any) => (
                <tr key={o.id}>
                  <td className="px-4 py-2.5 font-mono font-bold">{o.order_number}</td>
                  <td className="px-4 py-2.5">{o.customer_name}</td>
                  <td className="px-4 py-2.5 font-bold">{formatCurrency(o.total_amount)}</td>
                  <td className="px-4 py-2.5"><StatusBadge status={o.payment_status} /></td>
                  <td className="px-4 py-2.5"><StatusBadge status={o.order_status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const CategoriesManager: React.FC = () => {
  const toast = useToast();
  const [cats, setCats] = useState<any[]>([]);
  const [form, setForm] = useState({ name: '', parent_id: '', gender: 'women', description: '' });
  const [editingId, setEditingId] = useState<number | null>(null);
  const load = () => api.get('/ops/categories').then((r) => setCats(r.categories || []));
  useEffect(() => { load(); }, []);

  const addOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await api.put(`/ops/categories/${editingId}`, {
          name: form.name,
          gender: form.gender,
          description: form.description,
        });
        toast.success('Category updated');
      } else {
        await api.post('/ops/categories', { ...form, parent_id: form.parent_id ? Number(form.parent_id) : null });
        toast.success('Category added');
      }
      setForm({ name: '', parent_id: '', gender: 'women', description: '' });
      setEditingId(null);
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const toggleActive = async (c: any) => {
    try {
      await api.put(`/ops/categories/${c.id}`, { is_active: !c.is_active });
      toast.success(`Category ${c.is_active ? 'hidden' : 'activated'}`);
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const del = async (id: number) => {
    try {
      await api.del(`/ops/categories/${id}`);
      toast.success('Category deleted');
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const parents = cats.filter((c) => !c.parent_id);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <form onSubmit={addOrUpdate} className="card-luxury p-5 space-y-3 lg:col-span-4 h-fit">
        <h3 className="font-serif text-lg font-bold">{editingId ? 'Edit Category' : 'Add Category / Subcategory'}</h3>
        <input required className="input-luxury py-2 text-xs" placeholder="Category Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        {!editingId && (
          <select className="input-luxury py-2 text-xs" value={form.parent_id} onChange={(e) => setForm({ ...form, parent_id: e.target.value })}>
            <option value="">Top-Level Category</option>
            {parents.map((p) => <option key={p.id} value={p.id}>Sub of: {p.name}</option>)}
          </select>
        )}
        <select className="input-luxury py-2 text-xs" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
          <option value="men">Men</option><option value="women">Women</option><option value="kids">Kids</option><option value="unisex">Unisex</option>
        </select>
        <input className="input-luxury py-2 text-xs" placeholder="Short description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <div className="flex gap-2">
          <button type="submit" className="btn-gold flex-1 py-2 text-xs">{editingId ? 'Update Category' : 'Create Category'}</button>
          {editingId && <button type="button" onClick={() => { setEditingId(null); setForm({ name: '', parent_id: '', gender: 'women', description: '' }); }} className="btn-outline py-2 text-xs">Cancel</button>}
        </div>
      </form>
      <div className="card-luxury overflow-hidden lg:col-span-8">
        <div className="max-h-[600px] overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 border-b border-sand bg-ivory uppercase text-[10px] tracking-wider text-obsidian/60">
              <tr><th className="px-4 py-2.5">Name</th><th className="px-4 py-2.5">Parent</th><th className="px-4 py-2.5">Gender</th><th className="px-4 py-2.5">Products</th><th className="px-4 py-2.5 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-sand/60">
              {cats.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-2 font-semibold">{c.name}</td>
                  <td className="px-4 py-2 text-obsidian/55">{c.parent_name || '— Top Level —'}</td>
                  <td className="px-4 py-2 capitalize">{c.gender}</td>
                  <td className="px-4 py-2 font-bold">{c.product_count}</td>
                  <td className="px-4 py-2 text-right whitespace-nowrap space-x-2">
                    <button onClick={() => { setEditingId(c.id); setForm({ name: c.name, parent_id: c.parent_id || '', gender: c.gender, description: c.description || '' }); }} className="text-[11px] font-medium text-obsidian hover:text-gold-dark hover:underline">Edit</button>
                    <button onClick={() => toggleActive(c)} className="text-[11px] font-medium text-gold-dark hover:underline">{c.is_active ? 'Hide' : 'Show'}</button>
                    <button onClick={() => del(c.id)} className="text-red-500 hover:text-red-700 align-middle"><Trash2 className="inline h-3.5 w-3.5" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const UsersManagersModule: React.FC = () => {
  const toast = useToast();
  const [users, setUsers] = useState<any[]>([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [mgrForm, setMgrForm] = useState({ name: '', email: '', phone: '', password: '', department: 'Operations' });
  const load = () => api.get(`/admin/users${roleFilter ? `?role=${roleFilter}` : ''}`).then((r) => setUsers(r.users || []));
  useEffect(() => { load(); }, [roleFilter]);

  const toggleStatus = async (u: any) => {
    const next = u.status === 'active' ? 'inactive' : 'active';
    try {
      await api.put(`/admin/users/${u.id}/status`, { status: next });
      toast.success(`Account ${next === 'active' ? 'activated' : 'deactivated'}`);
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const createManager = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/users/manager', mgrForm);
      setMgrForm({ name: '', email: '', phone: '', password: '', department: 'Operations' });
      toast.success('Manager account created');
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={createManager} className="card-luxury p-5 grid grid-cols-1 gap-3 sm:grid-cols-6 items-end">
        <div className="sm:col-span-6"><h3 className="flex items-center gap-2 font-serif text-lg font-bold"><UserPlus className="h-4 w-4 text-gold-dark" /> Create Manager Account</h3></div>
        <input required className="input-luxury py-2 text-xs" placeholder="Full Name" value={mgrForm.name} onChange={(e) => setMgrForm({ ...mgrForm, name: e.target.value })} />
        <input required type="email" className="input-luxury py-2 text-xs" placeholder="Email" value={mgrForm.email} onChange={(e) => setMgrForm({ ...mgrForm, email: e.target.value })} />
        <input className="input-luxury py-2 text-xs" placeholder="Phone" value={mgrForm.phone} onChange={(e) => setMgrForm({ ...mgrForm, phone: e.target.value })} />
        <input className="input-luxury py-2 text-xs" placeholder="Department" value={mgrForm.department} onChange={(e) => setMgrForm({ ...mgrForm, department: e.target.value })} />
        <input required type="password" minLength={6} className="input-luxury py-2 text-xs" placeholder="Password" value={mgrForm.password} onChange={(e) => setMgrForm({ ...mgrForm, password: e.target.value })} />
        <button type="submit" className="btn-gold py-2 text-xs">Add Manager</button>
      </form>

      <div className="flex gap-2">
        {['', 'admin', 'manager', 'vendor', 'customer'].map((r) => (
          <button key={r || 'all'} onClick={() => setRoleFilter(r)} className={`rounded-sm border px-3 py-1.5 text-xs font-semibold capitalize ${roleFilter === r ? 'bg-obsidian text-gold-light border-obsidian' : 'bg-white border-sand'}`}>
            {r || 'All Roles'}
          </button>
        ))}
      </div>

      <div className="card-luxury overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-sand bg-ivory uppercase text-[10px] tracking-wider text-obsidian/60">
            <tr><th className="px-4 py-3">User</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-sand/60">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3"><p className="font-semibold">{u.name}</p><p className="text-[10px] text-obsidian/55">{u.email}</p></td>
                <td className="px-4 py-3"><span className="rounded-sm bg-obsidian px-2 py-0.5 text-[10px] font-bold uppercase text-gold-light">{u.role}</span></td>
                <td className="px-4 py-3">{u.phone || '—'}</td>
                <td className="px-4 py-3">{formatDate(u.created_at)}</td>
                <td className="px-4 py-3"><StatusBadge status={u.status} /></td>
                <td className="px-4 py-3 text-right">
                  {u.role !== 'admin' && (
                    <button onClick={() => toggleStatus(u)} className="btn-outline py-1 px-2.5 text-[11px]">
                      {u.status === 'active' ? 'Deactivate' : 'Activate'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const VendorsAdminModule: React.FC = () => {
  const toast = useToast();
  const [vendors, setVendors] = useState<any[]>([]);
  const [commDrafts, setCommDrafts] = useState<Record<number, string>>({});
  const load = () =>
    api.get('/ops/vendors').then((r) => {
      const list = r.vendors || [];
      setVendors(list);
      const drafts: Record<number, string> = {};
      for (const v of list) drafts[v.id] = String(v.commission_rate ?? 12);
      setCommDrafts(drafts);
    });
  useEffect(() => { load(); }, []);

  const act = async (id: number, status: string) => {
    try {
      const comm = Number(commDrafts[id] ?? 12);
      await api.put(`/admin/vendors/${id}/approval`, { approval_status: status, commission_rate: comm });
      toast.success(`Vendor updated to ${status} (${comm}% commission)`);
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  return (
    <div className="card-luxury overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-sand bg-ivory uppercase text-[10px] tracking-wider text-obsidian/60">
            <tr><th className="px-4 py-3">Store / Owner</th><th className="px-4 py-3">GST / UPI</th><th className="px-4 py-3">Commission</th><th className="px-4 py-3">Products / Sales</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-sand/60">
            {vendors.map((v) => (
              <tr key={v.id}>
                <td className="px-4 py-3"><p className="font-bold">{v.store_name}</p><p className="text-[10px] text-obsidian/55">{v.owner_name} · {v.owner_email}</p></td>
                <td className="px-4 py-3 font-mono text-[10px]"><p>{v.gst_number || '—'}</p><p className="text-gold-dark">{v.payout_upi || '—'}</p></td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      max={50}
                      step={0.5}
                      value={commDrafts[v.id] ?? v.commission_rate}
                      onChange={(e) => setCommDrafts((d) => ({ ...d, [v.id]: e.target.value }))}
                      className="input-luxury w-16 py-1 px-2 text-xs font-semibold"
                    />
                    <span className="text-[11px] font-semibold">%</span>
                    <button onClick={() => act(v.id, v.approval_status)} className="text-[10px] font-semibold text-gold-dark hover:underline ml-1">Save</button>
                  </div>
                </td>
                <td className="px-4 py-3"><p>{v.product_count} products</p><p className="font-bold text-emerald-700">{formatCurrency(v.gross_sales)}</p></td>
                <td className="px-4 py-3"><StatusBadge status={v.approval_status} /></td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
                    {v.approval_status !== 'approved' && (
                      <button onClick={() => act(v.id, 'approved')} className="inline-flex items-center gap-1 rounded-sm bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"><Check className="h-3 w-3" /> Approve</button>
                    )}
                    {v.approval_status === 'pending' && (
                      <button onClick={() => act(v.id, 'rejected')} className="inline-flex items-center gap-1 rounded-sm bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700"><X className="h-3 w-3" /> Reject</button>
                    )}
                    {v.approval_status === 'approved' && (
                      <button onClick={() => act(v.id, 'suspended')} className="btn-outline py-1 px-2 text-[11px]">Suspend</button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const PaymentsAdminModule: React.FC = () => {
  const toast = useToast();
  const [data, setData] = useState<any>({ payments: [], payouts: [] });
  const [tab, setTab] = useState<'payments' | 'payouts'>('payments');
  const load = () => api.get('/admin/payments').then(setData);
  useEffect(() => { load(); }, []);

  const [refundTarget, setRefundTarget] = useState<any | null>(null);
  const [refundForm, setRefundForm] = useState({ amount: '', reason: 'Customer refund approved' });

  const submitRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundTarget) return;
    try {
      await api.post(`/admin/payments/${refundTarget.id}/refund`, {
        amount: Number(refundForm.amount),
        reason: refundForm.reason,
      });
      toast.success('Refund completed');
      setRefundTarget(null);
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const updatePayout = async (id: number, status: string) => {
    try {
      await api.put(`/admin/payouts/${id}`, { status });
      toast.success(`Payout marked as ${status}`);
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  return (
    <div className="space-y-4">
      <div className="flex rounded-sm border border-sand bg-white p-1 w-fit">
        <button onClick={() => setTab('payments')} className={`px-4 py-1.5 text-xs font-semibold rounded-sm ${tab === 'payments' ? 'bg-obsidian text-gold-light' : ''}`}>Customer Payments &amp; Refunds</button>
        <button onClick={() => setTab('payouts')} className={`px-4 py-1.5 text-xs font-semibold rounded-sm ${tab === 'payouts' ? 'bg-obsidian text-gold-light' : ''}`}>Vendor Payouts</button>
      </div>

      {tab === 'payments' ? (
        <div className="card-luxury overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-sand bg-ivory uppercase text-[10px] tracking-wider text-obsidian/60">
                <tr><th className="px-4 py-3">Order / Txn ID</th><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Method</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr>
              </thead>
              <tbody className="divide-y divide-sand/60">
                {(data.payments || []).map((p: any) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5"><p className="font-mono font-bold">{p.order_number}</p><p className="font-mono text-[10px] text-obsidian/50">{p.gateway_payment_id || 'COD Pending'}</p></td>
                    <td className="px-4 py-2.5">{p.customer_name}</td>
                    <td className="px-4 py-2.5 uppercase font-medium">{p.method}</td>
                    <td className="px-4 py-2.5 font-bold">{formatCurrency(p.amount)}{p.refund_amount > 0 && <span className="block text-[10px] text-red-600">Refunded: {formatCurrency(p.refund_amount)}</span>}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={p.status} /></td>
                    <td className="px-4 py-2.5 text-right">
                      {['captured', 'partial_refund'].includes(p.status) && (
                        <button
                          onClick={() => {
                            setRefundTarget(p);
                            setRefundForm({ amount: String(p.amount - p.refund_amount), reason: 'Admin issued refund' });
                          }}
                          className="btn-outline py-1 px-2.5 text-[11px] text-red-600 border-red-200 hover:bg-red-50"
                        >
                          Issue Refund
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card-luxury overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sand bg-ivory uppercase text-[10px] tracking-wider text-obsidian/60">
              <tr><th className="px-4 py-3">Vendor</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">UPI / Ref</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr>
            </thead>
            <tbody className="divide-y divide-sand/60">
              {(data.payouts || []).map((vp: any) => (
                <tr key={vp.id}>
                  <td className="px-4 py-3 font-semibold">{vp.store_name}</td>
                  <td className="px-4 py-3 font-bold">{formatCurrency(vp.amount)}</td>
                  <td className="px-4 py-3 font-mono text-[10px]">{vp.payout_upi || vp.bank_ifsc} · {vp.reference_number || 'Unpaid'}</td>
                  <td className="px-4 py-3"><StatusBadge status={vp.status} /></td>
                  <td className="px-4 py-3 text-right space-x-1">
                    {vp.status === 'requested' && (
                      <>
                        <button onClick={() => updatePayout(vp.id, 'paid')} className="btn-gold py-1 px-2.5 text-[11px]">Mark Paid</button>
                        <button onClick={() => updatePayout(vp.id, 'rejected')} className="btn-danger py-1 px-2.5 text-[11px]">Reject</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {refundTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/60 p-4 backdrop-blur-sm">
          <form onSubmit={submitRefund} className="w-full max-w-md rounded-md border border-sand bg-white p-6 shadow-luxury space-y-4">
            <h3 className="font-serif text-xl font-bold text-obsidian">Process Refund</h3>
            <p className="text-xs text-obsidian/65">Order <strong>{refundTarget.order_number}</strong> · Max refundable: {formatCurrency(refundTarget.amount - refundTarget.refund_amount)}</p>
            <input type="number" step="0.01" min={1} max={refundTarget.amount - refundTarget.refund_amount} required className="input-luxury text-xs" placeholder="Refund amount ₹" value={refundForm.amount} onChange={(e) => setRefundForm({ ...refundForm, amount: e.target.value })} />
            <input required className="input-luxury text-xs" placeholder="Refund reason" value={refundForm.reason} onChange={(e) => setRefundForm({ ...refundForm, reason: e.target.value })} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRefundTarget(null)} className="btn-outline py-2 text-xs">Cancel</button>
              <button type="submit" className="btn-danger py-2 text-xs">Confirm Refund</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

const CouponsAdminModule: React.FC = () => {
  const toast = useToast();
  const [coupons, setCoupons] = useState<any[]>([]);
  const [form, setForm] = useState({ code: '', description: '', discount_type: 'percent', discount_value: 15, min_order_amount: 1999, max_discount: 1500, valid_until: '2027-12-31' });
  const load = () => api.get('/admin/coupons').then((r) => setCoupons(r.coupons || []));
  useEffect(() => { load(); }, []);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/coupons', { ...form, discount_value: Number(form.discount_value), min_order_amount: Number(form.min_order_amount), max_discount: Number(form.max_discount) });
      setForm({ code: '', description: '', discount_type: 'percent', discount_value: 15, min_order_amount: 1999, max_discount: 1500, valid_until: '2027-12-31' });
      toast.success('Coupon created');
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const toggle = async (id: number) => { await api.put(`/admin/coupons/${id}/toggle`); load(); };
  const del = async (id: number) => { await api.del(`/admin/coupons/${id}`); load(); };

  return (
    <div className="space-y-6">
      <form onSubmit={create} className="card-luxury p-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <input required className="input-luxury py-2 text-xs uppercase font-mono" placeholder="Code (e.g. LUXE20)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
        <input className="input-luxury py-2 text-xs sm:col-span-2" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <select className="input-luxury py-2 text-xs" value={form.discount_type} onChange={(e) => setForm({ ...form, discount_type: e.target.value })}><option value="percent">Percent (%)</option><option value="fixed">Fixed (₹)</option></select>
        <input type="number" required className="input-luxury py-2 text-xs" placeholder="Discount Value" value={form.discount_value} onChange={(e) => setForm({ ...form, discount_value: e.target.value as any })} />
        <input type="number" className="input-luxury py-2 text-xs" placeholder="Min Order ₹" value={form.min_order_amount} onChange={(e) => setForm({ ...form, min_order_amount: e.target.value as any })} />
        <input type="date" className="input-luxury py-2 text-xs" value={form.valid_until} onChange={(e) => setForm({ ...form, valid_until: e.target.value })} />
        <button type="submit" className="btn-gold py-2 text-xs"><Plus className="h-3.5 w-3.5" /> Create Coupon</button>
      </form>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {coupons.map((c) => (
          <div key={c.id} className="card-luxury p-4 space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <span className="font-mono text-base font-bold text-gold-dark">{c.code}</span>
              <StatusBadge status={c.is_active ? 'active' : 'inactive'} />
            </div>
            <p className="text-obsidian/70">{c.description}</p>
            <p className="font-semibold">{c.discount_type === 'percent' ? `${c.discount_value}% OFF` : `₹${c.discount_value} OFF`} · Min {formatCurrency(c.min_order_amount)}</p>
            <p className="text-[10px] text-obsidian/50">Used: {c.used_count} · Expires: {c.valid_until || 'Never'}</p>
            <div className="flex gap-2 pt-1">
              <button onClick={() => toggle(c.id)} className="btn-outline py-1 px-2.5 text-[11px]">{c.is_active ? 'Disable' : 'Enable'}</button>
              <button onClick={() => del(c.id)} className="text-red-600 text-[11px] hover:underline">Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const BannersAdminModule: React.FC = () => {
  const toast = useToast();
  const [banners, setBanners] = useState<any[]>([]);
  const [form, setForm] = useState({ title: '', subtitle: '', cta_text: 'Explore', cta_link: '/shop', image_url: '', badge_text: 'FEATURED', placement: 'hero' });
  const load = () => api.get('/admin/banners').then((r) => setBanners(r.banners || []));
  useEffect(() => { load(); }, []);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/banners', form);
      setForm({ title: '', subtitle: '', cta_text: 'Explore', cta_link: '/shop', image_url: '', badge_text: 'FEATURED', placement: 'hero' });
      toast.success('Banner published');
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={add} className="card-luxury p-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <input required className="input-luxury py-2 text-xs sm:col-span-2" placeholder="Banner Headline" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <select className="input-luxury py-2 text-xs" value={form.placement} onChange={(e) => setForm({ ...form, placement: e.target.value })}><option value="hero">Hero Carousel</option><option value="promo">Promo Split</option><option value="strip">Announcement Strip</option></select>
        <input className="input-luxury py-2 text-xs sm:col-span-2" placeholder="Subtitle / Offer text" value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} />
        <input className="input-luxury py-2 text-xs" placeholder="CTA Link (e.g. /shop?gender=women)" value={form.cta_link} onChange={(e) => setForm({ ...form, cta_link: e.target.value })} />
        <input className="input-luxury py-2 text-xs sm:col-span-2" placeholder="Image URL (https://...)" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} />
        <button type="submit" className="btn-gold py-2 text-xs">Publish Banner</button>
      </form>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {banners.map((b) => (
          <div key={b.id} className="card-luxury overflow-hidden text-xs">
            {b.image_url && <img src={b.image_url} alt="" className="h-32 w-full object-cover" />}
            <div className="p-4 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="uppercase text-[10px] font-bold text-gold-dark">{b.placement}</span>
                <StatusBadge status={b.is_active ? 'active' : 'inactive'} />
              </div>
              <p className="font-serif text-base font-bold">{b.title}</p>
              <div className="flex gap-2 pt-2">
                <button onClick={() => api.put(`/admin/banners/${b.id}/toggle`).then(load)} className="btn-outline py-1 px-2.5 text-[11px]">Toggle Visibility</button>
                <button onClick={() => api.del(`/admin/banners/${b.id}`).then(load)} className="text-red-600 text-[11px] hover:underline">Delete</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const ActivityLogsModule: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [role, setRole] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const qs = new URLSearchParams();
    if (role) qs.set('role', role);
    if (q.trim()) qs.set('q', q.trim());
    const t = setTimeout(() => {
      api.get(`/admin/activity-logs${qs.toString() ? `?${qs}` : ''}`).then((r) => setLogs(r.logs || []));
    }, 200);
    return () => clearTimeout(t);
  }, [role, q]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {['', 'admin', 'manager', 'vendor', 'customer'].map((r) => (
            <button key={r || 'all'} onClick={() => setRole(r)} className={`rounded-sm border px-3 py-1 text-xs font-semibold capitalize ${role === r ? 'bg-obsidian text-gold-light border-obsidian' : 'bg-white border-sand'}`}>{r || 'All'}</button>
          ))}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search action, user, details…" className="input-luxury py-1.5 text-xs w-60" />
      </div>
      <div className="card-luxury overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-sand bg-ivory uppercase text-[10px] tracking-wider text-obsidian/60">
            <tr><th className="px-4 py-2.5">Timestamp</th><th className="px-4 py-2.5">Actor</th><th className="px-4 py-2.5">Action</th><th className="px-4 py-2.5">Details</th></tr>
          </thead>
          <tbody className="divide-y divide-sand/60">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-2 text-obsidian/55 whitespace-nowrap">{formatDateTime(l.created_at)}</td>
                <td className="px-4 py-2 font-medium">{l.user_name} <span className="text-[10px] uppercase text-gold-dark">({l.user_role})</span></td>
                <td className="px-4 py-2 font-mono text-[11px] font-bold">{l.action}</td>
                <td className="px-4 py-2 text-obsidian/70">{l.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const SettingsBackupsModule: React.FC = () => {
  const toast = useToast();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [backups, setBackups] = useState<any[]>([]);
  const load = () => {
    api.get('/admin/settings').then((r) => setSettings(r.map || {}));
    api.get('/admin/backups').then((r) => setBackups(r.backups || []));
  };
  useEffect(() => { load(); }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/admin/settings', { settings });
      toast.success('Platform settings saved');
    } catch (err: any) { toast.error(err.message); }
  };

  const createBackup = async () => {
    try {
      const res = await api.post('/admin/backups');
      toast.success(res.message);
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <form onSubmit={save} className="card-luxury p-6 space-y-4 lg:col-span-7">
        <h3 className="font-serif text-xl font-bold">Store, Shipping &amp; Tax Settings</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[
            ['store_name', 'Store Brand Name'],
            ['support_email', 'Support Email'],
            ['tax_rate_percent', 'GST / Tax Rate (%)'],
            ['shipping_free_threshold', 'Free Shipping Threshold (₹)'],
            ['shipping_standard_charge', 'Standard Shipping Charge (₹)'],
            ['default_commission_rate', 'Default Vendor Commission (%)'],
            ['low_stock_default_threshold', 'Low Stock Threshold'],
            ['return_window_days', 'Return Window (Days)'],
          ].map(([key, label]) => (
            <div key={key}>
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-obsidian/65">{label}</label>
              <input className="input-luxury py-2 text-xs" value={settings[key] || ''} onChange={(e) => setSettings({ ...settings, [key]: e.target.value })} />
            </div>
          ))}
        </div>
        <button type="submit" className="btn-gold">Save System Settings</button>
      </form>

      <div className="card-luxury p-6 space-y-4 lg:col-span-5">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-serif text-xl font-bold"><Database className="h-5 w-5 text-gold-dark" /> Database Backups</h3>
          <button onClick={createBackup} className="btn-primary py-1.5 px-3 text-xs">Backup Now</button>
        </div>
        <div className="space-y-2 text-xs">
          {backups.length === 0 ? <p className="text-obsidian/55">No snapshots yet. Click “Backup Now” to create a SQLite backup.</p> : backups.map((b) => (
            <div key={b.filename} className="flex items-center justify-between rounded-sm border border-sand bg-ivory p-3">
              <div>
                <p className="font-mono font-semibold text-[11px]">{b.filename}</p>
                <p className="text-[10px] text-obsidian/50">{(b.sizeBytes / 1024).toFixed(1)} KB · {formatDateTime(b.createdAt)}</p>
              </div>
              <a href={`/api/admin/backups/${b.filename}`} className="btn-outline py-1 px-2 text-[10px]"><Download className="h-3 w-3" /></a>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const AdminDashboard: React.FC = () => {
  const nav = [
    { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
    { label: 'Products', to: '/admin/products', icon: Package },
    { label: 'Categories', to: '/admin/categories', icon: FolderTree },
    { label: 'Users & Managers', to: '/admin/users', icon: Users },
    { label: 'Vendors', to: '/admin/vendors', icon: Store },
    { label: 'Orders', to: '/admin/orders', icon: ShoppingBag },
    { label: 'Returns', to: '/admin/returns', icon: RotateCcw },
    { label: 'Payments & Payouts', to: '/admin/payments', icon: CreditCard },
    { label: 'Coupons', to: '/admin/coupons', icon: Ticket },
    { label: 'Inventory', to: '/admin/inventory', icon: Boxes },
    { label: 'Banners & Offers', to: '/admin/banners', icon: ImageIcon },
    { label: 'Analytics & Reports', to: '/admin/reports', icon: BarChart3 },
    { label: 'Activity Logs', to: '/admin/logs', icon: ScrollText },
    { label: 'Settings & Backups', to: '/admin/settings', icon: Settings },
  ];

  return (
    <DashboardLayout
      title="Admin Command Center"
      subtitle="Full governance over StyleLane catalog, vendors, managers, orders, payments & system settings."
      portalLabel="Admin Control"
      navItems={nav}
    >
      <Routes>
        <Route index element={<AdminOverview />} />
        <Route path="products" element={<ProductsModule isAdmin={true} />} />
        <Route path="categories" element={<CategoriesManager />} />
        <Route path="users" element={<UsersManagersModule />} />
        <Route path="vendors" element={<VendorsAdminModule />} />
        <Route path="orders" element={<OrdersModule isAdmin={true} />} />
        <Route path="returns" element={<ReturnsModule />} />
        <Route path="payments" element={<PaymentsAdminModule />} />
        <Route path="coupons" element={<CouponsAdminModule />} />
        <Route path="inventory" element={<InventoryModule />} />
        <Route path="banners" element={<BannersAdminModule />} />
        <Route path="reports" element={<AnalyticsView />} />
        <Route path="logs" element={<ActivityLogsModule />} />
        <Route path="settings" element={<SettingsBackupsModule />} />
      </Routes>
    </DashboardLayout>
  );
};
