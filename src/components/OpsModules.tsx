import React, { useState, useEffect } from 'react';
import { Plus, Pencil, Trash2, Check, X, Search, ArrowUpDown, Truck, Eye } from 'lucide-react';
import { api, formatCurrency, formatDate, formatDateTime, ORDER_STATUS_LIST } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { StatusBadge } from './StatusBadge';
import { ProductFormModal } from './ProductFormModal';

// ===================== SHARED PRODUCTS MANAGEMENT =====================
export const ProductsModule: React.FC<{ isAdmin: boolean }> = ({ isAdmin }) => {
  const toast = useToast();
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [approvalFilter, setApprovalFilter] = useState('');
  const [stockFilter, setStockFilter] = useState('');
  const [editing, setEditing] = useState<any | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [rejectTarget, setRejectTarget] = useState<any | null>(null);
  const [rejectReason, setRejectReason] = useState('Please update product imagery/specifications.');

  const load = () => {
    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    if (approvalFilter) qs.set('approval', approvalFilter);
    if (stockFilter) qs.set('stock', stockFilter);
    api.get(`/ops/products?${qs}`).then((r) => setProducts(r.products || []));
  };

  useEffect(() => {
    load();
    api.get('/ops/categories').then((r) => setCategories(r.categories || []));
    api.get('/ops/vendors').then((r) => setVendors(r.vendors || []));
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [q, approvalFilter, stockFilter]);

  const setApproval = async (id: number, status: 'approved' | 'rejected', reason = '') => {
    try {
      await api.patch(`/ops/products/${id}/approval`, {
        approval_status: status,
        rejection_reason: reason,
      });
      toast.success(`Product ${status}`);
      setRejectTarget(null);
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const deleteProd = async (p: any) => {
    const ok = await toast.confirm({
      title: `Remove "${p.name}"?`,
      message: 'Products linked to existing orders will be archived to preserve order history.',
      confirmLabel: 'Remove',
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await api.del(`/ops/products/${p.id}`);
      toast.success(res.message);
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-obsidian/40" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, SKU, brand…" className="input-luxury py-2 pl-9 text-xs w-56" />
          </div>
          <select value={approvalFilter} onChange={(e) => setApprovalFilter(e.target.value)} className="input-luxury w-auto py-2 text-xs">
            <option value="">All Approvals</option>
            <option value="pending">Pending Review</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <select value={stockFilter} onChange={(e) => setStockFilter(e.target.value)} className="input-luxury w-auto py-2 text-xs">
            <option value="">All Stock Levels</option>
            <option value="low">Low Stock</option>
            <option value="out">Out of Stock</option>
          </select>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-gold py-2 text-xs">
          <Plus className="h-4 w-4" /> Add Product
        </button>
      </div>

      <div className="card-luxury overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sand bg-ivory uppercase text-[10px] tracking-wider text-obsidian/60">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock</th>
                <th className="px-4 py-3">Approval</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand/60">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-ivory-warm/40">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      <img src={p.primary_image} alt="" className="h-11 w-9 rounded-sm object-cover bg-ivory-warm" />
                      <div>
                        <p className="font-semibold text-obsidian line-clamp-1 max-w-[220px]">{p.name}</p>
                        <p className="font-mono text-[10px] text-obsidian/50">{p.sku} · {p.gender}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-obsidian/70">{p.vendor_name}</td>
                  <td className="px-4 py-2.5 text-obsidian/70">{p.subcategory_name || p.category_name}</td>
                  <td className="px-4 py-2.5 font-semibold">{formatCurrency(p.selling_price)}</td>
                  <td className="px-4 py-2.5">
                    <span className={`font-bold ${p.total_stock === 0 ? 'text-red-600' : p.total_stock <= 10 ? 'text-amber-700' : 'text-emerald-700'}`}>
                      {p.total_stock}
                    </span>
                  </td>
                  <td className="px-4 py-2.5"><StatusBadge status={p.approval_status} /></td>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center justify-end gap-1">
                      {isAdmin && p.approval_status === 'pending' && (
                        <>
                          <button onClick={() => setApproval(p.id, 'approved')} title="Approve" className="rounded-sm bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"><Check className="h-3.5 w-3.5" /></button>
                          <button onClick={() => { setRejectTarget(p); setRejectReason('Please update product imagery/specifications.'); }} title="Reject" className="rounded-sm bg-red-600 p-1.5 text-white hover:bg-red-700"><X className="h-3.5 w-3.5" /></button>
                        </>
                      )}
                      <button onClick={() => setEditing(p)} className="rounded-sm border border-sand p-1.5 hover:border-obsidian"><Pencil className="h-3.5 w-3.5" /></button>
                      <button onClick={() => deleteProd(p)} className="rounded-sm border border-sand p-1.5 text-red-600 hover:border-red-600"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {(showCreate || editing) && (
        <ProductFormModal
          mode="ops"
          product={editing}
          categories={categories}
          vendors={vendors}
          onClose={() => { setShowCreate(false); setEditing(null); }}
          onSaved={load}
        />
      )}

      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-md border border-sand bg-white p-6 shadow-luxury space-y-4">
            <h3 className="font-serif text-xl font-bold text-obsidian">Reject Product</h3>
            <p className="text-xs text-obsidian/65">Provide feedback for <strong>{rejectTarget.name}</strong>:</p>
            <textarea rows={3} className="input-luxury text-xs" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
            <div className="flex justify-end gap-2">
              <button onClick={() => setRejectTarget(null)} className="btn-outline py-2 text-xs">Cancel</button>
              <button onClick={() => setApproval(rejectTarget.id, 'rejected', rejectReason)} className="btn-danger py-2 text-xs">Confirm Reject</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ===================== SHARED INVENTORY & SUPPLIERS MODULE =====================
export const InventoryModule: React.FC = () => {
  const toast = useToast();
  const [tab, setTab] = useState<'stock' | 'vendor' | 'movements' | 'suppliers'>('stock');
  const [data, setData] = useState<any>({ variants: [], valuation: {}, vendorStock: [], movements: [] });
  const [stockPage, setStockPage] = useState(1);
  const PAGE_SIZE = 50;
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [pos, setPos] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('');
  const [adjustTarget, setAdjustTarget] = useState<any | null>(null);
  const [adjForm, setAdjForm] = useState({ type: 'incoming', quantity: 10, note: 'Warehouse restock' });
  const [newSup, setNewSup] = useState({ name: '', contact_person: '', email: '', phone: '', gst_number: '' });
  const [newPO, setNewPO] = useState({ supplier_id: '', variant_id: '', quantity: 25, unit_cost: 1200, notes: '' });

  const load = () => {
    const qs = new URLSearchParams();
    if (q) qs.set('q', q);
    if (filter) qs.set('filter', filter);
    api.get(`/ops/inventory?${qs}`).then(setData);
    api.get('/ops/suppliers').then((r) => {
      setSuppliers(r.suppliers || []);
      if (!newPO.supplier_id && r.suppliers?.[0]) setNewPO((p) => ({ ...p, supplier_id: r.suppliers[0].id }));
    });
    api.get('/ops/purchase-orders').then((r) => setPos(r.purchaseOrders || []));
  };

  useEffect(() => { load(); }, [q, filter]);

  const submitAdj = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/ops/inventory/adjust', {
        variant_id: adjustTarget.id,
        type: adjForm.type,
        quantity: Number(adjForm.quantity),
        note: adjForm.note,
      });
      toast.success(res.message);
      setAdjustTarget(null);
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const addSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/ops/suppliers', newSup);
      setNewSup({ name: '', contact_person: '', email: '', phone: '', gst_number: '' });
      toast.success('Supplier added');
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const createPO = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/ops/purchase-orders', {
        ...newPO,
        supplier_id: Number(newPO.supplier_id),
        variant_id: Number(newPO.variant_id),
        quantity: Number(newPO.quantity),
        unit_cost: Number(newPO.unit_cost),
      });
      toast.success('Purchase order created');
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const deleteSupplier = async (s: any) => {
    const ok = await toast.confirm({ title: `Delete supplier "${s.name}"?`, message: 'Suppliers linked to purchase orders cannot be deleted.', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try {
      await api.del(`/ops/suppliers/${s.id}`);
      toast.success('Supplier deleted');
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const receivePO = async (id: number) => {
    try {
      const res = await api.put(`/ops/purchase-orders/${id}/receive`);
      toast.success(res.message);
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const val = data.valuation || {};

  return (
    <div className="space-y-5">
      {/* Valuation cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card-luxury p-4"><p className="text-[11px] uppercase text-obsidian/55">Total Units</p><p className="mt-1 font-serif text-2xl font-bold">{val.total_units || 0}</p></div>
        <div className="card-luxury p-4"><p className="text-[11px] uppercase text-obsidian/55">Cost Valuation</p><p className="mt-1 font-serif text-2xl font-bold">{formatCurrency(val.cost_value)}</p></div>
        <div className="card-luxury p-4"><p className="text-[11px] uppercase text-obsidian/55">Retail Valuation</p><p className="mt-1 font-serif text-2xl font-bold text-gold-dark">{formatCurrency(val.retail_value)}</p></div>
        <div className="card-luxury p-4"><p className="text-[11px] uppercase text-obsidian/55">Low / Out Alerts</p><p className="mt-1 font-serif text-2xl font-bold text-red-600">{(val.low_stock_variants || 0)} / {(val.out_of_stock_variants || 0)}</p></div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap rounded-sm border border-sand bg-white p-1">
          {[
            ['stock', 'Live Stock'],
            ['vendor', 'Vendor Stock'],
            ['movements', 'Movement History'],
            ['suppliers', 'Suppliers & POs'],
          ].map(([k, l]) => (
            <button key={k} onClick={() => setTab(k as any)} className={`rounded-sm px-3.5 py-1.5 text-xs font-semibold ${tab === k ? 'bg-obsidian text-gold-light' : 'text-obsidian/65'}`}>
              {l}
            </button>
          ))}
        </div>
        {tab === 'stock' && (
          <div className="flex gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search SKU or product…" className="input-luxury py-1.5 text-xs w-48" />
            <select value={filter} onChange={(e) => setFilter(e.target.value)} className="input-luxury w-auto py-1.5 text-xs">
              <option value="">All Variants</option>
              <option value="low">Low Stock</option>
              <option value="out">Out of Stock</option>
            </select>
          </div>
        )}
      </div>

      {tab === 'stock' && (() => {
        const allVars = data.variants || [];
        const totalPages = Math.max(1, Math.ceil(allVars.length / PAGE_SIZE));
        const safePage = Math.min(stockPage, totalPages);
        const pageRows = allVars.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
        return (
          <div className="space-y-3">
            <div className="card-luxury overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-sand bg-ivory uppercase text-[10px] tracking-wider text-obsidian/60">
                    <tr>
                      <th className="px-4 py-3">Product / Variant SKU</th>
                      <th className="px-4 py-3">Vendor</th>
                      <th className="px-4 py-3">Size / Colour</th>
                      <th className="px-4 py-3">Qty</th>
                      <th className="px-4 py-3">Value</th>
                      <th className="px-4 py-3 text-right">Adjust</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sand/60">
                    {pageRows.map((v: any) => (
                      <tr key={v.id} className="hover:bg-ivory-warm/40">
                        <td className="px-4 py-2.5">
                          <p className="font-semibold text-obsidian">{v.product_name}</p>
                          <p className="font-mono text-[10px] text-obsidian/50">{v.sku_variant}</p>
                        </td>
                        <td className="px-4 py-2.5 text-obsidian/70">{v.vendor_name}</td>
                        <td className="px-4 py-2.5">{v.size} · {v.color}</td>
                        <td className="px-4 py-2.5">
                          <span className={`font-bold ${v.stock_qty === 0 ? 'text-red-600' : v.stock_qty <= v.low_stock_threshold ? 'text-amber-700' : 'text-emerald-700'}`}>
                            {v.stock_qty}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">{formatCurrency(v.stock_qty * v.selling_price)}</td>
                        <td className="px-4 py-2.5 text-right">
                          <button onClick={() => setAdjustTarget(v)} className="btn-outline py-1 px-2.5 text-[11px]">
                            <ArrowUpDown className="h-3 w-3" /> Adjust
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            {totalPages > 1 && (
              <div className="flex items-center justify-between text-xs text-obsidian/65">
                <span>Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, allVars.length)} of {allVars.length} variants</span>
                <div className="flex gap-2">
                  <button disabled={safePage <= 1} onClick={() => setStockPage((p) => p - 1)} className="btn-outline py-1 px-3 text-xs">Previous</button>
                  <button disabled={safePage >= totalPages} onClick={() => setStockPage((p) => p + 1)} className="btn-outline py-1 px-3 text-xs">Next</button>
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {tab === 'vendor' && (
        <div className="card-luxury overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sand bg-ivory uppercase text-[10px] tracking-wider text-obsidian/60">
              <tr><th className="px-4 py-3">Vendor</th><th className="px-4 py-3">Products</th><th className="px-4 py-3">Total Units</th><th className="px-4 py-3">Retail Stock Value</th></tr>
            </thead>
            <tbody className="divide-y divide-sand/60">
              {(data.vendorStock || []).map((vs: any) => (
                <tr key={vs.id}>
                  <td className="px-4 py-3 font-semibold text-obsidian">{vs.store_name}</td>
                  <td className="px-4 py-3">{vs.product_count}</td>
                  <td className="px-4 py-3 font-bold">{vs.total_units}</td>
                  <td className="px-4 py-3 font-bold text-gold-dark">{formatCurrency(vs.retail_value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'movements' && (
        <div className="card-luxury overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-sand bg-ivory uppercase text-[10px] tracking-wider text-obsidian/60">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Change</th>
                  <th className="px-4 py-3">Balance</th>
                  <th className="px-4 py-3">Actor / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand/60">
                {(data.movements || []).map((m: any) => (
                  <tr key={m.id}>
                    <td className="px-4 py-2.5 text-obsidian/60">{formatDateTime(m.created_at)}</td>
                    <td className="px-4 py-2.5 font-medium">{m.product_name} ({m.color}/{m.size})</td>
                    <td className="px-4 py-2.5"><StatusBadge status={m.type} /></td>
                    <td className={`px-4 py-2.5 font-bold ${m.quantity_change >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                      {m.quantity_change >= 0 ? `+${m.quantity_change}` : m.quantity_change}
                    </td>
                    <td className="px-4 py-2.5">{m.previous_qty} → <strong>{m.new_qty}</strong></td>
                    <td className="px-4 py-2.5 text-obsidian/65">{m.actor_name || 'System'} — {m.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'suppliers' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="card-luxury p-5 space-y-4">
            <h3 className="font-serif text-lg font-bold">Suppliers ({suppliers.length})</h3>
            <div className="space-y-2 text-xs">
              {suppliers.map((s) => (
                <div key={s.id} className="flex items-start justify-between gap-2 rounded-sm border border-sand bg-ivory p-3">
                  <div>
                    <p className="font-bold text-obsidian">{s.name}</p>
                    <p className="text-obsidian/60">{s.contact_person} · {s.phone} · {s.email}</p>
                    <p className="font-mono text-[10px] text-obsidian/50">GST: {s.gst_number || '—'}</p>
                  </div>
                  <button onClick={() => deleteSupplier(s)} title="Delete supplier" className="text-red-500 hover:text-red-700 p-1">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <form onSubmit={addSupplier} className="grid grid-cols-2 gap-2 border-t border-sand pt-4">
              <input required className="input-luxury py-1.5 text-xs col-span-2" placeholder="Supplier Company Name" value={newSup.name} onChange={(e) => setNewSup({ ...newSup, name: e.target.value })} />
              <input className="input-luxury py-1.5 text-xs" placeholder="Contact Person" value={newSup.contact_person} onChange={(e) => setNewSup({ ...newSup, contact_person: e.target.value })} />
              <input className="input-luxury py-1.5 text-xs" placeholder="Phone" value={newSup.phone} onChange={(e) => setNewSup({ ...newSup, phone: e.target.value })} />
              <input className="input-luxury py-1.5 text-xs" placeholder="Email" value={newSup.email} onChange={(e) => setNewSup({ ...newSup, email: e.target.value })} />
              <input className="input-luxury py-1.5 text-xs" placeholder="GST Number" value={newSup.gst_number} onChange={(e) => setNewSup({ ...newSup, gst_number: e.target.value })} />
              <button type="submit" className="btn-primary py-2 text-xs col-span-2">Add Supplier</button>
            </form>
          </div>

          <div className="card-luxury p-5 space-y-4">
            <h3 className="font-serif text-lg font-bold">Purchase Orders</h3>
            <div className="space-y-2 text-xs">
              {pos.map((po) => (
                <div key={po.id} className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-sand bg-ivory p-3">
                  <div>
                    <p className="font-bold text-obsidian">{po.product_name} ({po.color}/{po.size})</p>
                    <p className="text-obsidian/60">{po.supplier_name} · Qty: {po.quantity} · {formatCurrency(po.total_cost)}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={po.status} />
                    {po.status === 'ordered' && (
                      <button onClick={() => receivePO(po.id)} className="btn-gold py-1 px-2.5 text-[11px]">
                        <Truck className="h-3 w-3" /> Receive Stock
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={createPO} className="grid grid-cols-2 gap-2 border-t border-sand pt-4">
              <select required className="input-luxury py-1.5 text-xs col-span-2" value={newPO.supplier_id} onChange={(e) => setNewPO({ ...newPO, supplier_id: e.target.value })}>
                <option value="">Select Supplier</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select required className="input-luxury py-1.5 text-xs col-span-2" value={newPO.variant_id} onChange={(e) => setNewPO({ ...newPO, variant_id: e.target.value })}>
                <option value="">Select Product Variant ({(data.variants || []).length} available)</option>
                {(data.variants || []).map((v: any) => (
                  <option key={v.id} value={v.id}>{v.product_name} ({v.color}/{v.size}) — Qty: {v.stock_qty}</option>
                ))}
              </select>
              <input type="number" min={1} required className="input-luxury py-1.5 text-xs" placeholder="Quantity" value={newPO.quantity} onChange={(e) => setNewPO({ ...newPO, quantity: e.target.value as any })} />
              <input type="number" min={0} required className="input-luxury py-1.5 text-xs" placeholder="Unit Cost ₹" value={newPO.unit_cost} onChange={(e) => setNewPO({ ...newPO, unit_cost: e.target.value as any })} />
              <button type="submit" className="btn-primary py-2 text-xs col-span-2">Create Purchase Order</button>
            </form>
          </div>
        </div>
      )}

      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/60 p-4 backdrop-blur-sm">
          <form onSubmit={submitAdj} className="w-full max-w-md rounded-md border border-sand bg-white p-6 shadow-luxury space-y-4">
            <h3 className="font-serif text-xl font-bold">Adjust Stock</h3>
            <p className="text-xs text-obsidian/65">
              {adjustTarget.product_name} ({adjustTarget.color}/{adjustTarget.size}) — Current: <strong>{adjustTarget.stock_qty}</strong>
            </p>
            <select className="input-luxury text-xs" value={adjForm.type} onChange={(e) => setAdjForm({ ...adjForm, type: e.target.value })}>
              <option value="incoming">Incoming Stock (+ Add)</option>
              <option value="outgoing">Outgoing Stock (− Subtract)</option>
              <option value="adjustment">Set Exact Count (= Override)</option>
            </select>
            <input type="number" required className="input-luxury text-xs" value={adjForm.quantity} onChange={(e) => setAdjForm({ ...adjForm, quantity: Number(e.target.value) })} />
            <input className="input-luxury text-xs" placeholder="Reason / note" value={adjForm.note} onChange={(e) => setAdjForm({ ...adjForm, note: e.target.value })} />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAdjustTarget(null)} className="btn-outline py-2 text-xs">Cancel</button>
              <button type="submit" className="btn-gold py-2 text-xs">Update Stock</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

// ===================== SHARED ORDERS MANAGEMENT =====================
export const OrdersModule: React.FC<{ isAdmin: boolean }> = ({ isAdmin }) => {
  const toast = useToast();
  const [orders, setOrders] = useState<any[]>([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [q, setQ] = useState('');
  const [detailOrder, setDetailOrder] = useState<any | null>(null);

  const load = () => {
    const qs = new URLSearchParams();
    if (statusFilter) qs.set('status', statusFilter);
    if (q) qs.set('q', q);
    api.get(`/ops/orders?${qs}`).then((r) => setOrders(r.orders || []));
  };

  const openDetail = async (orderId: number) => {
    try {
      const res = await api.get(`/ops/orders/${orderId}`);
      setDetailOrder(res.order);
    } catch (err: any) { toast.error(err.message); }
  };

  useEffect(() => { load(); }, [statusFilter, q]);

  const changeStatus = async (orderId: number, status: string) => {
    try {
      const res = await api.put(`/ops/orders/${orderId}/status`, { status });
      toast.success(res.message);
      load();
    } catch (err: any) { toast.error(err.message); }
  };

  const allowedStatuses = isAdmin ? ORDER_STATUS_LIST : ORDER_STATUS_LIST.filter((s) => s !== 'Refunded');

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search order ID, customer…" className="input-luxury py-2 text-xs w-60" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-luxury w-auto py-2 text-xs">
          <option value="">All Order Statuses</option>
          {ORDER_STATUS_LIST.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      <div className="card-luxury overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-sand bg-ivory uppercase text-[10px] tracking-wider text-obsidian/60">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3">Payment</th>
                <th className="px-4 py-3">Total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Update Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sand/60">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-ivory-warm/40">
                  <td className="px-4 py-3">
                    <p className="font-mono font-bold text-obsidian">{o.order_number}</p>
                    <p className="text-[10px] text-obsidian/50">{formatDate(o.created_at)}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-obsidian">{o.customer_name}</p>
                    <p className="text-[10px] text-obsidian/55">{o.shipping_address?.city || ''}</p>
                  </td>
                  <td className="px-4 py-3 text-obsidian/70">{o.items?.length || 0} item(s)</td>
                  <td className="px-4 py-3">
                    <span className="uppercase font-medium text-[10px]">{o.payment_method}</span>
                    <div><StatusBadge status={o.payment_status} className="mt-0.5" /></div>
                  </td>
                  <td className="px-4 py-3 font-bold">{formatCurrency(o.total_amount)}</td>
                  <td className="px-4 py-3"><StatusBadge status={o.order_status} /></td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <select
                        value={o.order_status}
                        onChange={(e) => changeStatus(o.id, e.target.value)}
                        className="input-luxury py-1 text-[11px] w-32"
                      >
                        {allowedStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                      <button onClick={() => openDetail(o.id)} title="View Order Details" className="rounded-sm border border-sand p-1.5 hover:border-obsidian">
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {detailOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/65 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-md border border-sand bg-white shadow-luxury">
            <div className="flex items-center justify-between border-b border-sand bg-ivory px-6 py-4">
              <div>
                <h3 className="font-serif text-xl font-bold text-obsidian">Order {detailOrder.order_number}</h3>
                <p className="text-xs text-obsidian/55">{formatDateTime(detailOrder.created_at)} · Tracking: {detailOrder.tracking_number}</p>
              </div>
              <button onClick={() => setDetailOrder(null)} className="rounded-sm p-1 hover:bg-sand/50"><X className="h-5 w-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-xs">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-sm border border-sand bg-ivory p-3.5 space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gold-dark">Shipping Address</p>
                  <p className="font-semibold text-obsidian">{detailOrder.shipping_address?.full_name}</p>
                  <p className="text-obsidian/70">{detailOrder.shipping_address?.line1}{detailOrder.shipping_address?.line2 ? `, ${detailOrder.shipping_address.line2}` : ''}</p>
                  <p className="text-obsidian/70">{detailOrder.shipping_address?.city}, {detailOrder.shipping_address?.state} — {detailOrder.shipping_address?.postal_code}</p>
                  <p className="text-obsidian/55">{detailOrder.shipping_address?.phone}</p>
                </div>
                <div className="rounded-sm border border-sand bg-ivory p-3.5 space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-gold-dark">Payment Summary</p>
                  <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(detailOrder.subtotal)}</span></div>
                  {detailOrder.discount_amount > 0 && <div className="flex justify-between text-emerald-700"><span>Discount ({detailOrder.coupon_code})</span><span>−{formatCurrency(detailOrder.discount_amount)}</span></div>}
                  <div className="flex justify-between"><span>Shipping</span><span>{formatCurrency(detailOrder.delivery_charge)}</span></div>
                  <div className="flex justify-between"><span>GST / Tax</span><span>{formatCurrency(detailOrder.tax_amount)}</span></div>
                  <div className="flex justify-between border-t border-sand pt-1 font-bold text-sm"><span>Total</span><span>{formatCurrency(detailOrder.total_amount)}</span></div>
                  <div className="pt-1 flex items-center gap-2"><span className="uppercase font-medium">{detailOrder.payment_method}</span><StatusBadge status={detailOrder.payment_status} /></div>
                </div>
              </div>

              <div>
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-gold-dark">Items ({detailOrder.items?.length || 0})</p>
                <div className="divide-y divide-sand border border-sand rounded-sm">
                  {(detailOrder.items || []).map((it: any) => (
                    <div key={it.id} className="flex items-center justify-between gap-3 p-3">
                      <div className="flex items-center gap-3">
                        <img src={it.image_url} alt="" className="h-12 w-10 rounded-sm object-cover bg-ivory-warm" />
                        <div>
                          <p className="font-semibold text-obsidian">{it.product_name}</p>
                          <p className="text-obsidian/55">{it.color} / {it.size} × {it.quantity} · Vendor: {it.vendor_name}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">{formatCurrency(it.total_price)}</p>
                        <StatusBadge status={it.item_status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {detailOrder.history?.length > 0 && (
                <div>
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-gold-dark">Status Timeline</p>
                  <div className="space-y-2 border-l-2 border-gold pl-4">
                    {detailOrder.history.map((h: any) => (
                      <div key={h.id}>
                        <p className="font-semibold text-obsidian">{h.status} <span className="font-normal text-obsidian/50">— {formatDateTime(h.created_at)}</span></p>
                        <p className="text-obsidian/65">{h.note}{h.changed_by_name ? ` (by ${h.changed_by_name})` : ''}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ===================== SHARED RETURNS MODULE =====================
export const ReturnsModule: React.FC = () => {
  const toast = useToast();
  const [returns, setReturns] = useState<any[]>([]);
  const load = () => api.get('/ops/returns').then((r) => setReturns(r.returns || []));
  useEffect(() => { load(); }, []);

  const update = async (id: number, status: string) => {
    try {
      const res = await api.put(`/ops/returns/${id}`, { status, admin_note: `Marked as ${status}` });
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
              <th className="px-4 py-3">Order / Product</th>
              <th className="px-4 py-3">Customer / Vendor</th>
              <th className="px-4 py-3">Type / Reason</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand/60">
            {returns.length === 0 ? (
              <tr><td colSpan={5} className="p-8 text-center text-obsidian/50">No return or exchange requests.</td></tr>
            ) : returns.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold">{r.product_name}</p>
                  <p className="font-mono text-[10px] text-obsidian/50">{r.order_number} · {r.color}/{r.size}</p>
                </td>
                <td className="px-4 py-3">
                  <p>{r.customer_name}</p>
                  <p className="text-[10px] text-gold-dark">{r.vendor_name}</p>
                </td>
                <td className="px-4 py-3">
                  <span className="capitalize font-semibold">{r.type}</span>: {r.reason}
                  {r.exchange_size && <span className="block text-[10px] text-obsidian/55">Wanted size: {r.exchange_size}</span>}
                </td>
                <td className="px-4 py-3"><StatusBadge status={r.status} /></td>
                <td className="px-4 py-3">
                  <select
                    value={r.status}
                    onChange={(e) => update(r.id, e.target.value)}
                    className="input-luxury py-1 text-[11px] w-36"
                  >
                    {['requested', 'approved', 'rejected', 'pickup_scheduled', 'received', 'refunded', 'exchanged'].map((s) => (
                      <option key={s} value={s}>{s.replace('_', ' ')}</option>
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
