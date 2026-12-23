import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, Upload, Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';

interface ProductFormModalProps {
  mode: 'vendor' | 'ops';
  product?: any | null;
  categories: any[];
  vendors?: any[];
  onClose: () => void;
  onSaved: () => void;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  mode,
  product,
  categories,
  vendors = [],
  onClose,
  onSaved,
}) => {
  const toast = useToast();
  const isEdit = Boolean(product);
  const parentCats = categories.filter((c) => !c.parent_id);

  const [form, setForm] = useState({
    vendor_id: product?.vendor_id || vendors[0]?.id || '',
    category_id: product?.category_id || parentCats[0]?.id || '',
    subcategory_id: product?.subcategory_id || '',
    sku: product?.sku || `SL-${Date.now().toString().slice(-6)}`,
    name: product?.name || '',
    brand: product?.brand || '',
    gender: product?.gender || 'women',
    description: product?.description || '',
    original_price: product?.original_price ?? 2999,
    selling_price: product?.selling_price ?? 1999,
    cost_price: product?.cost_price ?? 1100,
    low_stock_threshold: product?.low_stock_threshold ?? 8,
    status: product?.status || 'active',
    is_featured: Boolean(product?.is_featured),
    is_trending: Boolean(product?.is_trending),
    is_new_arrival: Boolean(product?.is_new_arrival),
    is_best_seller: Boolean(product?.is_best_seller),
    is_special_offer: Boolean(product?.is_special_offer),
  });

  const [images, setImages] = useState<string[]>(
    product?.images?.map((i: any) => i.url) || []
  );
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [variants, setVariants] = useState<any[]>(
    product?.variants?.length
      ? product.variants.map((v: any) => ({
          id: v.id,
          size: v.size,
          color: v.color,
          color_hex: v.color_hex || '#111111',
          stock_qty: v.stock_qty,
          price_adjustment: v.price_adjustment || 0,
        }))
      : [
          { size: 'S', color: 'Black', color_hex: '#111111', stock_qty: 12, price_adjustment: 0 },
          { size: 'M', color: 'Black', color_hex: '#111111', stock_qty: 18, price_adjustment: 0 },
          { size: 'L', color: 'Black', color_hex: '#111111', stock_qty: 10, price_adjustment: 0 },
        ]
  );

  const subCats = categories.filter((c) => String(c.parent_id) === String(form.category_id));

  useEffect(() => {
    if (subCats.length > 0 && !subCats.some((s) => String(s.id) === String(form.subcategory_id))) {
      setForm((f) => ({ ...f, subcategory_id: subCats[0].id }));
    }
  }, [form.category_id]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || !files.length) return;
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append('images', f));
    setUploading(true);
    try {
      const endpoint = mode === 'vendor' ? '/vendor/upload-images' : '/ops/upload-images';
      const res = await api.upload<{ urls: string[] }>(endpoint, fd);
      setImages((prev) => [...prev, ...(res.urls || [])]);
      toast.success(`Uploaded ${res.urls.length} image(s)`);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setUploading(false);
    }
  };

  const addImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    setImages((prev) => [...prev, trimmed]);
    setImageUrlInput('');
  };

  const updateVariant = (idx: number, field: string, value: any) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, [field]: value } : v)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (Number(form.selling_price) > Number(form.original_price)) {
      toast.error('Selling price cannot exceed original MRP.');
      return;
    }
    setSaving(true);
    const payload = {
      ...form,
      vendor_id: form.vendor_id ? Number(form.vendor_id) : undefined,
      category_id: Number(form.category_id),
      subcategory_id: form.subcategory_id ? Number(form.subcategory_id) : null,
      original_price: Number(form.original_price),
      selling_price: Number(form.selling_price),
      cost_price: Number(form.cost_price),
      low_stock_threshold: Number(form.low_stock_threshold),
      images,
      variants: variants.map((v) => ({
        ...(v.id ? { id: v.id } : {}),
        size: v.size,
        color: v.color,
        color_hex: v.color_hex || '#111111',
        stock_qty: Math.max(0, Number(v.stock_qty) || 0),
        price_adjustment: Number(v.price_adjustment) || 0,
      })),
    };

    try {
      const base = mode === 'vendor' ? '/vendor/products' : '/ops/products';
      const res = isEdit
        ? await api.put(`${base}/${product.id}`, payload)
        : await api.post(base, payload);
      toast.success(res.message || 'Product saved');
      onSaved();
      onClose();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const discountPreview =
    Number(form.original_price) > Number(form.selling_price)
      ? Math.round(((Number(form.original_price) - Number(form.selling_price)) / Number(form.original_price)) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/65 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-md border border-sand bg-white shadow-luxury">
        <div className="flex items-center justify-between border-b border-sand bg-ivory px-6 py-4">
          <div>
            <h2 className="font-serif text-xl font-bold text-obsidian">
              {isEdit ? 'Edit Product' : 'Add New Product'}
            </h2>
            <p className="text-xs text-obsidian/55">
              {mode === 'vendor'
                ? 'New products are submitted for Admin review before storefront publication.'
                : 'Manage full catalog attributes, multi-image gallery, and size/colour inventory.'}
            </p>
          </div>
          <button onClick={onClose} className="rounded-sm p-1.5 hover:bg-sand/50">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">Product Name *</label>
              <input
                required
                className="input-luxury"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g., Champagne Silk Bias-Cut Midi Dress"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">SKU *</label>
              <input
                required
                disabled={isEdit}
                className="input-luxury disabled:bg-ivory-warm"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">Brand *</label>
              <input
                required
                className="input-luxury"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                placeholder="e.g., Maison Belle"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">Category *</label>
              <select
                className="input-luxury"
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
              >
                {parentCats.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">Subcategory</label>
              <select
                className="input-luxury"
                value={form.subcategory_id || ''}
                onChange={(e) => setForm({ ...form, subcategory_id: e.target.value })}
              >
                <option value="">— None —</option>
                {subCats.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">Gender *</label>
              <select
                className="input-luxury"
                value={form.gender}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
              >
                <option value="men">Men</option>
                <option value="women">Women</option>
                <option value="kids">Kids</option>
                <option value="unisex">Unisex</option>
              </select>
            </div>
            {mode === 'ops' && vendors.length > 0 && (
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">Vendor</label>
                <select
                  className="input-luxury"
                  value={form.vendor_id}
                  onChange={(e) => setForm({ ...form, vendor_id: e.target.value })}
                >
                  {vendors.map((v) => (
                    <option key={v.id} value={v.id}>{v.store_name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Pricing */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">Original MRP (₹)</label>
              <input
                type="number"
                required
                min={1}
                className="input-luxury"
                value={form.original_price}
                onChange={(e) => setForm({ ...form, original_price: e.target.value as any })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">Selling Price (₹)</label>
              <input
                type="number"
                required
                min={1}
                className="input-luxury"
                value={form.selling_price}
                onChange={(e) => setForm({ ...form, selling_price: e.target.value as any })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">Cost Price (₹)</label>
              <input
                type="number"
                min={0}
                className="input-luxury"
                value={form.cost_price}
                onChange={(e) => setForm({ ...form, cost_price: e.target.value as any })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">Discount / Alert</label>
              <div className="flex h-[42px] items-center justify-center rounded-sm border border-gold/40 bg-gold-soft text-sm font-bold text-gold-dark">
                {discountPreview}% OFF
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">Description</label>
            <textarea
              rows={3}
              className="input-luxury"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Fabric composition, tailoring silhouette, care guidance…"
            />
          </div>

          {mode === 'ops' && (
            <div className="flex flex-wrap gap-4 rounded-sm border border-sand bg-ivory p-3 text-xs">
              {[
                ['is_featured', 'Featured'],
                ['is_trending', 'Trending'],
                ['is_new_arrival', 'New Arrival'],
                ['is_best_seller', 'Best Seller'],
                ['is_special_offer', 'Special Offer'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={(form as any)[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                    className="h-4 w-4 accent-obsidian"
                  />
                  {label}
                </label>
              ))}
            </div>
          )}

          {/* Multi-image uploader */}
          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">
              Product Images (Multiple Supported)
            </label>
            <div className="flex flex-wrap gap-2 mb-3">
              <label className="btn-outline cursor-pointer px-3 py-2 text-xs">
                {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                {uploading ? 'Uploading…' : 'Upload Images'}
                <input type="file" multiple accept="image/*" onChange={handleFileUpload} className="hidden" />
              </label>
              <div className="flex flex-1 min-w-[200px] gap-2">
                <input
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="Or paste image URL (https://…)"
                  className="input-luxury py-1.5 text-xs"
                />
                <button type="button" onClick={addImageUrl} className="btn-primary px-3 py-1.5 text-xs">
                  Add
                </button>
              </div>
            </div>
            {images.length > 0 && (
              <div className="flex flex-wrap gap-2.5">
                {images.map((url, idx) => (
                  <div key={idx} className="relative h-20 w-16 overflow-hidden rounded-sm border border-sand">
                    <img src={url} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute right-0.5 top-0.5 rounded-full bg-obsidian/80 p-0.5 text-white hover:bg-red-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Variants */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-semibold uppercase tracking-wider text-obsidian/70">
                Sizes, Colours &amp; Stock Variants
              </label>
              <button
                type="button"
                onClick={() =>
                  setVariants((prev) => [
                    ...prev,
                    { size: 'XL', color: 'Beige', color_hex: '#DFD3C3', stock_qty: 10, price_adjustment: 0 },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-gold-dark hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add Variant
              </button>
            </div>
            <div className="space-y-2">
              {variants.map((v, idx) => (
                <div key={idx} className="grid grid-cols-12 items-center gap-2 rounded-sm border border-sand bg-ivory p-2">
                  <input
                    className="input-luxury col-span-3 py-1.5 text-xs"
                    placeholder="Size"
                    value={v.size}
                    onChange={(e) => updateVariant(idx, 'size', e.target.value)}
                    required
                  />
                  <input
                    className="input-luxury col-span-3 py-1.5 text-xs"
                    placeholder="Colour"
                    value={v.color}
                    onChange={(e) => updateVariant(idx, 'color', e.target.value)}
                    required
                  />
                  <input
                    type="color"
                    className="col-span-2 h-8 w-full cursor-pointer rounded-sm border border-sand bg-white p-0.5"
                    value={v.color_hex || '#111111'}
                    onChange={(e) => updateVariant(idx, 'color_hex', e.target.value)}
                  />
                  <input
                    type="number"
                    min={0}
                    className="input-luxury col-span-3 py-1.5 text-xs"
                    placeholder="Stock"
                    value={v.stock_qty}
                    onChange={(e) => updateVariant(idx, 'stock_qty', e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    disabled={variants.length === 1}
                    onClick={() => setVariants((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 flex justify-center text-red-500 disabled:opacity-30"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-sand pt-4">
            <button type="button" onClick={onClose} className="btn-outline">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-gold">
              {saving ? 'Saving…' : isEdit ? 'Update Product' : mode === 'vendor' ? 'Submit for Approval' : 'Save Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
