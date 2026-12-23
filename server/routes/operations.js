import express from 'express';
import { z } from 'zod';
import { db, withTransaction, logActivity, createNotification } from '../db.js';
import { requireAuth, requireRole, uploadImages } from '../middleware/auth.js';
import { hydrateProducts } from '../services/productQuery.js';
import { slugify, roundMoney, ORDER_STATUSES, MANAGER_ALLOWED_ORDER_STATUSES } from '../utils/security.js';

const router = express.Router();
router.use(requireAuth, requireRole('admin', 'manager'));

// ===================== PRODUCTS MANAGEMENT =====================
router.get('/products', (req, res) => {
  const { q = '', approval = '', vendorId = '', stock = '', limit = '200' } = req.query;
  const where = ['1=1'];
  const params = [];
  if (q && String(q).trim()) {
    const like = `%${String(q).trim()}%`;
    where.push('(p.name LIKE ? OR p.sku LIKE ? OR p.brand LIKE ?)');
    params.push(like, like, like);
  }
  if (approval) {
    where.push('p.approval_status = ?');
    params.push(String(approval));
  }
  if (vendorId && /^\d+$/.test(String(vendorId))) {
    where.push('p.vendor_id = ?');
    params.push(Number(vendorId));
  }
  if (stock === 'low') {
    where.push('COALESCE((SELECT SUM(pv.stock_qty) FROM product_variants pv WHERE pv.product_id = p.id), 0) BETWEEN 1 AND p.low_stock_threshold');
  } else if (stock === 'out') {
    where.push('COALESCE((SELECT SUM(pv.stock_qty) FROM product_variants pv WHERE pv.product_id = p.id), 0) = 0');
  }

  const rows = db.prepare(`
    SELECT p.*, c.name as category_name, sc.name as subcategory_name, v.store_name as vendor_name
    FROM products p
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN categories sc ON sc.id = p.subcategory_id
    JOIN vendors v ON v.id = p.vendor_id
    WHERE ${where.join(' AND ')}
    ORDER BY (CASE WHEN p.approval_status = 'pending' THEN 0 ELSE 1 END), p.id DESC
    LIMIT ?
  `).all(...params, Math.min(300, Number(limit) || 200));

  return res.json({ products: hydrateProducts(rows) });
});

router.post('/upload-images', uploadImages.array('images', 8), (req, res) => {
  const files = req.files || [];
  if (!files.length) return res.status(400).json({ error: 'No image files uploaded.' });
  return res.status(201).json({ urls: files.map((f) => `/uploads/${f.filename}`) });
});

const opsProductSchema = z.object({
  vendor_id: z.coerce.number().int().positive().optional(),
  category_id: z.coerce.number().int().positive(),
  subcategory_id: z.coerce.number().int().positive().nullable().optional(),
  sku: z.string().trim().min(2).max(50),
  name: z.string().trim().min(3).max(160),
  brand: z.string().trim().min(1).max(80),
  gender: z.enum(['men', 'women', 'kids', 'unisex']),
  description: z.string().trim().max(2000).optional().default(''),
  original_price: z.coerce.number().positive(),
  selling_price: z.coerce.number().positive(),
  cost_price: z.coerce.number().nonnegative().optional().default(0),
  low_stock_threshold: z.coerce.number().int().min(1).max(200).optional().default(8),
  is_featured: z.boolean().optional().default(false),
  is_trending: z.boolean().optional().default(false),
  is_new_arrival: z.boolean().optional().default(false),
  is_best_seller: z.boolean().optional().default(false),
  is_special_offer: z.boolean().optional().default(false),
  status: z.enum(['active', 'draft', 'archived']).optional().default('active'),
  images: z.array(z.string().trim().min(1)).optional().default([]),
  variants: z.array(z.object({
    id: z.number().optional(),
    size: z.string().trim().min(1),
    color: z.string().trim().min(1),
    color_hex: z.string().optional().default('#111111'),
    stock_qty: z.coerce.number().int().min(0),
    price_adjustment: z.coerce.number().optional().default(0),
  })).min(1),
});

router.post('/products', (req, res) => {
  const parsed = opsProductSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product payload.' });
  const d = parsed.data;
  if (db.prepare('SELECT id FROM products WHERE sku = ?').get(d.sku)) {
    return res.status(409).json({ error: `SKU "${d.sku}" already exists.` });
  }
  const vendorId = d.vendor_id || db.prepare("SELECT id FROM vendors WHERE approval_status = 'approved' ORDER BY id ASC LIMIT 1").get()?.id;
  if (!vendorId) return res.status(400).json({ error: 'No approved vendor available to assign this product.' });

  const discount = d.original_price > d.selling_price
    ? Math.round(((d.original_price - d.selling_price) / d.original_price) * 100)
    : 0;
  const slug = `${slugify(d.name)}-${slugify(d.sku)}`;
  const approvalStatus = req.user.role === 'admin' ? 'approved' : 'pending';

  const pid = withTransaction(() => {
    const info = db.prepare(`
      INSERT INTO products (
        vendor_id, category_id, subcategory_id, sku, name, slug, brand, gender, description,
        original_price, selling_price, discount_percent, cost_price,
        is_featured, is_trending, is_new_arrival, is_best_seller, is_special_offer,
        approval_status, status, low_stock_threshold
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      vendorId, d.category_id, d.subcategory_id || null, d.sku, d.name, slug, d.brand, d.gender, d.description || '',
      d.original_price, d.selling_price, discount, d.cost_price || roundMoney(d.selling_price * 0.55),
      d.is_featured ? 1 : 0, d.is_trending ? 1 : 0, d.is_new_arrival ? 1 : 0, d.is_best_seller ? 1 : 0, d.is_special_offer ? 1 : 0,
      approvalStatus, d.status, d.low_stock_threshold
    );
    const id = Number(info.lastInsertRowid);
    const imgs = d.images.length ? d.images : ['https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=900&q=80'];
    imgs.forEach((url, i) => {
      db.prepare('INSERT INTO product_images (product_id, url, alt_text, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)').run(id, url, d.name, i === 0 ? 1 : 0, i);
    });
    d.variants.forEach((v, idx) => {
      const skuVar = `${d.sku}-${v.color.slice(0, 2).toUpperCase()}-${v.size.replace(/[^A-Z0-9]/gi, '').toUpperCase()}-${idx + 1}`;
      const vi = db.prepare(`
        INSERT INTO product_variants (product_id, size, color, color_hex, sku_variant, price_adjustment, stock_qty)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(id, v.size, v.color, v.color_hex || '#111111', skuVar, v.price_adjustment || 0, v.stock_qty);
      if (v.stock_qty > 0) {
        db.prepare(`
          INSERT INTO inventory_movements (product_id, variant_id, vendor_id, user_id, type, quantity_change, previous_qty, new_qty, unit_cost, reference_type, reference_id, note)
          VALUES (?, ?, ?, ?, 'initial', ?, 0, ?, ?, 'ops_create', ?, 'Created in operations console')
        `).run(id, Number(vi.lastInsertRowid), vendorId, req.user.id, v.stock_qty, v.stock_qty, d.cost_price || 0, d.sku);
      }
    });
    return id;
  });

  logActivity({ user: req.user, action: 'PRODUCT_CREATED', entityType: 'product', entityId: pid, details: `Created ${d.name} (${approvalStatus})`, ip: req.ip });
  return res.status(201).json({ productId: pid, message: approvalStatus === 'approved' ? 'Product published to storefront.' : 'Product created and queued for Admin approval.' });
});

router.put('/products/:id', (req, res) => {
  const pid = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(pid);
  if (!existing) return res.status(404).json({ error: 'Product not found.' });

  const parsed = opsProductSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update data.' });
  const d = parsed.data;
  const discount = d.original_price > d.selling_price
    ? Math.round(((d.original_price - d.selling_price) / d.original_price) * 100)
    : 0;

  withTransaction(() => {
    db.prepare(`
      UPDATE products
      SET vendor_id = ?, category_id = ?, subcategory_id = ?, name = ?, brand = ?, gender = ?, description = ?,
          original_price = ?, selling_price = ?, discount_percent = ?, cost_price = ?,
          is_featured = ?, is_trending = ?, is_new_arrival = ?, is_best_seller = ?, is_special_offer = ?,
          status = ?, low_stock_threshold = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      d.vendor_id || existing.vendor_id, d.category_id, d.subcategory_id || null, d.name, d.brand, d.gender, d.description || '',
      d.original_price, d.selling_price, discount, d.cost_price || existing.cost_price,
      d.is_featured ? 1 : 0, d.is_trending ? 1 : 0, d.is_new_arrival ? 1 : 0, d.is_best_seller ? 1 : 0, d.is_special_offer ? 1 : 0,
      d.status, d.low_stock_threshold, pid
    );

    if (d.images && d.images.length) {
      db.prepare('DELETE FROM product_images WHERE product_id = ?').run(pid);
      d.images.forEach((url, i) => {
        db.prepare('INSERT INTO product_images (product_id, url, alt_text, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)').run(pid, url, d.name, i === 0 ? 1 : 0, i);
      });
    }

    for (let idx = 0; idx < d.variants.length; idx++) {
      const v = d.variants[idx];
      if (v.id) {
        const oldV = db.prepare('SELECT * FROM product_variants WHERE id = ? AND product_id = ?').get(v.id, pid);
        if (oldV) {
          db.prepare('UPDATE product_variants SET size = ?, color = ?, color_hex = ?, price_adjustment = ?, stock_qty = ? WHERE id = ?').run(v.size, v.color, v.color_hex || '#111111', v.price_adjustment || 0, v.stock_qty, v.id);
          if (oldV.stock_qty !== v.stock_qty) {
            db.prepare(`
              INSERT INTO inventory_movements (product_id, variant_id, vendor_id, user_id, type, quantity_change, previous_qty, new_qty, reference_type, reference_id, note)
              VALUES (?, ?, ?, ?, 'adjustment', ?, ?, ?, 'ops_edit', ?, 'Updated via product editor')
            `).run(pid, v.id, existing.vendor_id, req.user.id, v.stock_qty - oldV.stock_qty, oldV.stock_qty, v.stock_qty, existing.sku);
          }
        }
      } else {
        const skuVar = `${existing.sku}-${v.color.slice(0, 2).toUpperCase()}-${v.size.replace(/[^A-Z0-9]/gi, '').toUpperCase()}-${Date.now().toString().slice(-3)}${idx}`;
        db.prepare('INSERT INTO product_variants (product_id, size, color, color_hex, sku_variant, price_adjustment, stock_qty) VALUES (?, ?, ?, ?, ?, ?, ?)').run(pid, v.size, v.color, v.color_hex || '#111111', skuVar, v.price_adjustment || 0, v.stock_qty);
      }
    }
  });

  logActivity({ user: req.user, action: 'PRODUCT_UPDATED', entityType: 'product', entityId: pid, details: `Updated ${d.name}`, ip: req.ip });
  return res.json({ message: 'Product updated successfully.' });
});

router.patch('/products/:id/approval', requireRole('admin'), (req, res) => {
  const pid = Number(req.params.id);
  const { approval_status, rejection_reason = '' } = req.body || {};
  if (!['approved', 'rejected', 'pending'].includes(approval_status)) {
    return res.status(400).json({ error: 'Invalid approval status.' });
  }
  const prod = db.prepare('SELECT p.*, v.user_id as vendor_user_id FROM products p JOIN vendors v ON v.id = p.vendor_id WHERE p.id = ?').get(pid);
  if (!prod) return res.status(404).json({ error: 'Product not found.' });
  db.prepare("UPDATE products SET approval_status = ?, rejection_reason = ?, updated_at = datetime('now') WHERE id = ?").run(approval_status, rejection_reason, pid);

  createNotification({
    userId: prod.vendor_user_id,
    roleTarget: 'vendor',
    type: approval_status === 'approved' ? 'success' : 'warning',
    title: `Product ${approval_status.toUpperCase()}`,
    message: `Your product "${prod.name}" has been ${approval_status}${rejection_reason ? `: ${rejection_reason}` : '.'}`,
    link: '/vendor/products',
  });
  logActivity({ user: req.user, action: `PRODUCT_${approval_status.toUpperCase()}`, entityType: 'product', entityId: pid, details: rejection_reason || prod.name, ip: req.ip });
  return res.json({ message: `Product marked as ${approval_status}.` });
});

router.delete('/products/:id', (req, res) => {
  const pid = Number(req.params.id);
  const prod = db.prepare('SELECT id, name FROM products WHERE id = ?').get(pid);
  if (!prod) return res.status(404).json({ error: 'Product not found.' });
  const inOrders = db.prepare('SELECT COUNT(*) as cnt FROM order_items WHERE product_id = ?').get(pid).cnt;
  if (inOrders > 0) {
    db.prepare("UPDATE products SET status = 'archived', updated_at = datetime('now') WHERE id = ?").run(pid);
    return res.json({ message: 'Product archived (preserved for order history).' });
  }
  db.prepare('DELETE FROM products WHERE id = ?').run(pid);
  logActivity({ user: req.user, action: 'PRODUCT_DELETED', entityType: 'product', entityId: pid, details: `Deleted ${prod.name}`, ip: req.ip });
  return res.json({ message: 'Product deleted.' });
});

// ===================== CATEGORIES =====================
router.get('/categories', (_req, res) => {
  const rows = db.prepare(`
    SELECT c.*, pc.name as parent_name,
           (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id OR p.subcategory_id = c.id) as product_count
    FROM categories c
    LEFT JOIN categories pc ON pc.id = c.parent_id
    ORDER BY COALESCE(c.parent_id, 0) ASC, c.sort_order ASC, c.name ASC
  `).all();
  return res.json({ categories: rows });
});

router.post('/categories', requireRole('admin'), (req, res) => {
  const { name, parent_id = null, gender = 'unisex', description = '', image = '' } = req.body || {};
  if (!name || String(name).trim().length < 2) return res.status(400).json({ error: 'Category name is required.' });
  let slug = slugify(name);
  if (parent_id) {
    const parent = db.prepare('SELECT slug FROM categories WHERE id = ?').get(Number(parent_id));
    if (parent) slug = `${parent.slug}-${slug}`;
  }
  if (db.prepare('SELECT id FROM categories WHERE slug = ?').get(slug)) {
    slug = `${slug}-${Date.now().toString().slice(-3)}`;
  }
  const info = db.prepare('INSERT INTO categories (parent_id, name, slug, gender, description, image) VALUES (?, ?, ?, ?, ?, ?)').run(parent_id ? Number(parent_id) : null, String(name).trim(), slug, gender, description, image);
  logActivity({ user: req.user, action: 'CATEGORY_CREATED', entityType: 'category', entityId: Number(info.lastInsertRowid), details: name, ip: req.ip });
  return res.status(201).json({ id: Number(info.lastInsertRowid), message: 'Category created.' });
});

router.put('/categories/:id', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const { name, gender, description, is_active } = req.body || {};
  db.prepare('UPDATE categories SET name = COALESCE(?, name), gender = COALESCE(?, gender), description = COALESCE(?, description), is_active = COALESCE(?, is_active) WHERE id = ?').run(name ?? null, gender ?? null, description ?? null, is_active !== undefined ? (is_active ? 1 : 0) : null, id);
  return res.json({ message: 'Category updated.' });
});

router.delete('/categories/:id', requireRole('admin'), (req, res) => {
  const id = Number(req.params.id);
  const used = db.prepare('SELECT COUNT(*) as cnt FROM products WHERE category_id = ? OR subcategory_id = ?').get(id, id).cnt;
  if (used > 0) return res.status(400).json({ error: `Cannot delete category with ${used} linked product(s).` });
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  return res.json({ message: 'Category deleted.' });
});

// ===================== INVENTORY & STOCK =====================
router.get('/inventory', (req, res) => {
  const q = String(req.query.q || '').trim();
  const filter = String(req.query.filter || '');
  const where = ['1=1'];
  const params = [];
  if (q) {
    const like = `%${q}%`;
    where.push('(p.name LIKE ? OR p.sku LIKE ? OR pv.sku_variant LIKE ? OR v.store_name LIKE ?)');
    params.push(like, like, like, like);
  }
  if (filter === 'low') where.push('pv.stock_qty > 0 AND pv.stock_qty <= p.low_stock_threshold');
  if (filter === 'out') where.push('pv.stock_qty = 0');

  const variants = db.prepare(`
    SELECT pv.*, p.name as product_name, p.sku, p.brand, p.cost_price, p.selling_price,
           p.low_stock_threshold, p.vendor_id, v.store_name as vendor_name, c.name as category_name
    FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    JOIN vendors v ON v.id = p.vendor_id
    JOIN categories c ON c.id = p.category_id
    WHERE ${where.join(' AND ')}
    ORDER BY pv.stock_qty ASC, p.name ASC
    LIMIT 300
  `).all(...params);

  const valuation = db.prepare(`
    SELECT COALESCE(SUM(pv.stock_qty), 0) as total_units,
           COALESCE(SUM(pv.stock_qty * p.cost_price), 0) as cost_value,
           COALESCE(SUM(pv.stock_qty * p.selling_price), 0) as retail_value,
           SUM(CASE WHEN pv.stock_qty = 0 THEN 1 ELSE 0 END) as out_of_stock_variants,
           SUM(CASE WHEN pv.stock_qty > 0 AND pv.stock_qty <= p.low_stock_threshold THEN 1 ELSE 0 END) as low_stock_variants
    FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
  `).get();

  const vendorStock = db.prepare(`
    SELECT v.id, v.store_name,
           COUNT(DISTINCT p.id) as product_count,
           COALESCE(SUM(pv.stock_qty), 0) as total_units,
           ROUND(COALESCE(SUM(pv.stock_qty * p.selling_price), 0), 2) as retail_value
    FROM vendors v
    LEFT JOIN products p ON p.vendor_id = v.id
    LEFT JOIN product_variants pv ON pv.product_id = p.id
    GROUP BY v.id
    ORDER BY retail_value DESC
  `).all();

  const movements = db.prepare(`
    SELECT im.*, p.name as product_name, pv.size, pv.color, u.name as actor_name, v.store_name as vendor_name
    FROM inventory_movements im
    JOIN products p ON p.id = im.product_id
    LEFT JOIN product_variants pv ON pv.id = im.variant_id
    LEFT JOIN users u ON u.id = im.user_id
    LEFT JOIN vendors v ON v.id = im.vendor_id
    ORDER BY im.created_at DESC, im.id DESC
    LIMIT 80
  `).all();

  return res.json({ variants, valuation, vendorStock, movements });
});

router.post('/inventory/adjust', (req, res) => {
  const schema = z.object({
    variant_id: z.coerce.number().int().positive(),
    type: z.enum(['incoming', 'outgoing', 'adjustment']),
    quantity: z.coerce.number().int(),
    note: z.string().trim().max(300).optional().default('Manual stock adjustment'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid stock adjustment.' });
  const { variant_id, type, quantity, note } = parsed.data;

  try {
    const result = withTransaction(() => {
      const v = db.prepare(`
        SELECT pv.*, p.vendor_id, p.name, p.sku, p.cost_price FROM product_variants pv
        JOIN products p ON p.id = pv.product_id WHERE pv.id = ?
      `).get(variant_id);
      if (!v) {
        const e = new Error('Variant not found.');
        e.status = 404;
        throw e;
      }
      const prev = v.stock_qty;
      let nextQty = prev;
      let delta = quantity;
      if (type === 'incoming') {
        delta = Math.abs(quantity);
        nextQty = prev + delta;
      } else if (type === 'outgoing') {
        delta = -Math.abs(quantity);
        nextQty = prev + delta;
      } else {
        nextQty = Math.max(0, quantity);
        delta = nextQty - prev;
      }
      if (nextQty < 0) {
        const e = new Error(`Cannot reduce below 0. Current stock is ${prev}.`);
        e.status = 400;
        throw e;
      }
      db.prepare('UPDATE product_variants SET stock_qty = ? WHERE id = ?').run(nextQty, variant_id);
      db.prepare(`
        INSERT INTO inventory_movements (product_id, variant_id, vendor_id, user_id, type, quantity_change, previous_qty, new_qty, unit_cost, reference_type, reference_id, note)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual', ?, ?)
      `).run(v.product_id, variant_id, v.vendor_id, req.user.id, type, delta, prev, nextQty, v.cost_price, v.sku, note);

      return { previous: prev, current: nextQty, name: v.name };
    });

    logActivity({ user: req.user, action: 'STOCK_ADJUSTED', entityType: 'variant', entityId: variant_id, details: `${type} (${result.previous} -> ${result.current}): ${note}`, ip: req.ip });
    return res.json({ message: `Stock updated: ${result.previous} → ${result.current}`, ...result });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
});

// ===================== SUPPLIERS & PURCHASE ORDERS =====================
router.get('/suppliers', (_req, res) => {
  return res.json({ suppliers: db.prepare('SELECT * FROM suppliers ORDER BY id DESC').all() });
});

router.post('/suppliers', (req, res) => {
  const { name, contact_person = '', email = '', phone = '', address = '', gst_number = '', notes = '' } = req.body || {};
  if (!name || String(name).trim().length < 2) return res.status(400).json({ error: 'Supplier name is required.' });
  const info = db.prepare(`
    INSERT INTO suppliers (name, contact_person, email, phone, address, gst_number, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(String(name).trim(), contact_person, email, phone, address, gst_number, notes);
  return res.status(201).json({ id: Number(info.lastInsertRowid), message: 'Supplier added.' });
});

router.delete('/suppliers/:id', (req, res) => {
  const id = Number(req.params.id);
  const used = db.prepare('SELECT COUNT(*) as cnt FROM purchase_orders WHERE supplier_id = ?').get(id).cnt;
  if (used > 0) return res.status(400).json({ error: 'Cannot delete supplier with purchase orders.' });
  db.prepare('DELETE FROM suppliers WHERE id = ?').run(id);
  return res.json({ message: 'Supplier deleted.' });
});

router.get('/purchase-orders', (_req, res) => {
  const rows = db.prepare(`
    SELECT po.*, s.name as supplier_name, p.name as product_name, p.sku, pv.size, pv.color, u.name as ordered_by_name
    FROM purchase_orders po
    JOIN suppliers s ON s.id = po.supplier_id
    JOIN products p ON p.id = po.product_id
    JOIN product_variants pv ON pv.id = po.variant_id
    LEFT JOIN users u ON u.id = po.ordered_by
    ORDER BY po.created_at DESC, po.id DESC
  `).all();
  return res.json({ purchaseOrders: rows });
});

router.post('/purchase-orders', (req, res) => {
  const schema = z.object({
    supplier_id: z.coerce.number().int().positive(),
    variant_id: z.coerce.number().int().positive(),
    quantity: z.coerce.number().int().positive(),
    unit_cost: z.coerce.number().nonnegative(),
    notes: z.string().max(300).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid purchase order fields.' });
  const d = parsed.data;
  const v = db.prepare('SELECT product_id FROM product_variants WHERE id = ?').get(d.variant_id);
  if (!v) return res.status(404).json({ error: 'Product variant not found.' });
  const totalCost = roundMoney(d.quantity * d.unit_cost);
  const info = db.prepare(`
    INSERT INTO purchase_orders (supplier_id, product_id, variant_id, quantity, unit_cost, total_cost, status, ordered_by, notes)
    VALUES (?, ?, ?, ?, ?, ?, 'ordered', ?, ?)
  `).run(d.supplier_id, v.product_id, d.variant_id, d.quantity, d.unit_cost, totalCost, req.user.id, d.notes);
  return res.status(201).json({ id: Number(info.lastInsertRowid), message: 'Purchase order created.' });
});

router.put('/purchase-orders/:id/receive', (req, res) => {
  const poId = Number(req.params.id);
  try {
    withTransaction(() => {
      const po = db.prepare('SELECT * FROM purchase_orders WHERE id = ?').get(poId);
      if (!po) throw Object.assign(new Error('Purchase order not found.'), { status: 404 });
      if (po.status !== 'ordered') throw Object.assign(new Error(`Purchase order is already ${po.status}.`), { status: 400 });
      const v = db.prepare('SELECT stock_qty FROM product_variants WHERE id = ?').get(po.variant_id);
      const p = db.prepare('SELECT vendor_id, sku FROM products WHERE id = ?').get(po.product_id);
      const nextQty = v.stock_qty + po.quantity;
      db.prepare('UPDATE product_variants SET stock_qty = ? WHERE id = ?').run(nextQty, po.variant_id);
      db.prepare("UPDATE purchase_orders SET status = 'received', received_at = datetime('now') WHERE id = ?").run(poId);
      db.prepare(`
        INSERT INTO inventory_movements (product_id, variant_id, vendor_id, user_id, type, quantity_change, previous_qty, new_qty, unit_cost, reference_type, reference_id, note)
        VALUES (?, ?, ?, ?, 'incoming', ?, ?, ?, ?, 'purchase_order', ?, 'Purchase order stock received')
      `).run(po.product_id, po.variant_id, p.vendor_id, req.user.id, po.quantity, v.stock_qty, nextQty, po.unit_cost, `PO-${poId}`);
    });
    logActivity({ user: req.user, action: 'PO_RECEIVED', entityType: 'purchase_order', entityId: poId, details: 'Received stock from supplier', ip: req.ip });
    return res.json({ message: 'Purchase order received and inventory updated!' });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
});

// ===================== ORDERS MANAGEMENT =====================
router.get('/orders', (req, res) => {
  const { status = '', q = '' } = req.query;
  const where = ['1=1'];
  const params = [];
  if (status) {
    where.push('o.order_status = ?');
    params.push(String(status));
  }
  if (q && String(q).trim()) {
    const like = `%${String(q).trim()}%`;
    where.push('(o.order_number LIKE ? OR u.name LIKE ? OR u.email LIKE ?)');
    params.push(like, like, like);
  }
  const rows = db.prepare(`
    SELECT o.*, u.name as customer_name, u.email as customer_email, u.phone as customer_phone
    FROM orders o
    JOIN users u ON u.id = o.customer_id
    WHERE ${where.join(' AND ')}
    ORDER BY o.created_at DESC, o.id DESC
    LIMIT 150
  `).all(...params);

  const orders = rows.map((o) => ({
    ...o,
    shipping_address: JSON.parse(o.shipping_address_json || '{}'),
    items: db.prepare('SELECT oi.*, v.store_name as vendor_name FROM order_items oi JOIN vendors v ON v.id = oi.vendor_id WHERE oi.order_id = ?').all(o.id),
    payment: db.prepare('SELECT id, gateway, gateway_payment_id, method, amount, status, refund_amount, refund_reason FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1').get(o.id) || null,
  }));
  return res.json({ orders });
});

router.get('/orders/:id', (req, res) => {
  const orderId = Number(req.params.id);
  const order = db.prepare(`
    SELECT o.*, u.name as customer_name, u.email as customer_email, u.phone as customer_phone
    FROM orders o
    JOIN users u ON u.id = o.customer_id
    WHERE o.id = ?
  `).get(orderId);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  return res.json({
    order: {
      ...order,
      shipping_address: JSON.parse(order.shipping_address_json || '{}'),
      items: db.prepare('SELECT oi.*, v.store_name as vendor_name FROM order_items oi JOIN vendors v ON v.id = oi.vendor_id WHERE oi.order_id = ?').all(orderId),
      payment: db.prepare('SELECT id, gateway, gateway_order_id, gateway_payment_id, method, amount, status, refund_amount, refund_reason, metadata_json, created_at FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1').get(orderId) || null,
      history: db.prepare(`
        SELECT h.id, h.status, h.note, h.created_at, u.name as changed_by_name
        FROM order_status_history h
        LEFT JOIN users u ON u.id = h.changed_by
        WHERE h.order_id = ?
        ORDER BY h.id ASC
      `).all(orderId),
    },
  });
});

router.put('/orders/:id/status', (req, res) => {
  const orderId = Number(req.params.id);
  const status = String(req.body?.status || '');
  const note = String(req.body?.note || '').slice(0, 300);
  const allowed = req.user.role === 'admin' ? ORDER_STATUSES : MANAGER_ALLOWED_ORDER_STATUSES;
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: `Your role cannot set status to "${status}".` });
  }

  try {
    withTransaction(() => {
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
      if (!order) throw Object.assign(new Error('Order not found.'), { status: 404 });

      const prevStatus = order.order_status;
      // Restore stock automatically when transitioning into Cancelled/Returned from an active state
      const shouldRestore = ['Cancelled', 'Returned'].includes(status) && !['Cancelled', 'Returned', 'Refunded'].includes(prevStatus);
      if (shouldRestore) {
        const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
        for (const item of items) {
          if (item.variant_id) {
            const v = db.prepare('SELECT stock_qty FROM product_variants WHERE id = ?').get(item.variant_id);
            if (v) {
              const newQty = v.stock_qty + item.quantity;
              db.prepare('UPDATE product_variants SET stock_qty = ? WHERE id = ?').run(newQty, item.variant_id);
              db.prepare(`
                INSERT INTO inventory_movements (product_id, variant_id, vendor_id, user_id, type, quantity_change, previous_qty, new_qty, reference_type, reference_id, note)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'order', ?, ?)
              `).run(item.product_id, item.variant_id, item.vendor_id, req.user.id, status === 'Cancelled' ? 'cancel_restore' : 'return_restore', item.quantity, v.stock_qty, newQty, order.order_number, `Auto-restored on ${status}`);
            }
          }
        }
      }

      const newPayStatus = status === 'Delivered' && order.payment_method === 'cod'
        ? 'paid'
        : status === 'Refunded'
        ? 'refunded'
        : order.payment_status;

      db.prepare("UPDATE orders SET order_status = ?, payment_status = ?, updated_at = datetime('now') WHERE id = ?").run(status, newPayStatus, orderId);
      db.prepare("UPDATE order_items SET item_status = ?, updated_at = datetime('now') WHERE order_id = ?").run(status, orderId);
      if (status === 'Delivered' && order.payment_method === 'cod') {
        db.prepare("UPDATE payments SET status = 'captured', updated_at = datetime('now') WHERE order_id = ?").run(orderId);
      }
      db.prepare('INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES (?, ?, ?, ?)').run(orderId, status, note || `Status updated from ${prevStatus} to ${status}`, req.user.id);

      createNotification({
        userId: order.customer_id,
        roleTarget: 'customer',
        type: ['Delivered', 'Confirmed'].includes(status) ? 'success' : status === 'Cancelled' ? 'warning' : 'info',
        title: `Order ${order.order_number}: ${status}`,
        message: note || `Your order status has been updated to ${status}.`,
        link: '/account/orders',
      });
    });

    logActivity({ user: req.user, action: 'ORDER_STATUS_UPDATED', entityType: 'order', entityId: orderId, details: `Status -> ${status} ${note}`, ip: req.ip });
    return res.json({ message: `Order updated to ${status}.` });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
});

// ===================== RETURNS & EXCHANGES =====================
router.get('/returns', (_req, res) => {
  const rows = db.prepare(`
    SELECT ret.*, o.order_number, oi.product_name, oi.size, oi.color, oi.total_price, oi.quantity,
           oi.variant_id, oi.product_id, u.name as customer_name, u.email as customer_email,
           v.store_name as vendor_name
    FROM returns ret
    JOIN orders o ON o.id = ret.order_id
    JOIN order_items oi ON oi.id = ret.order_item_id
    JOIN users u ON u.id = ret.user_id
    JOIN vendors v ON v.id = ret.vendor_id
    ORDER BY ret.created_at DESC
  `).all();
  return res.json({ returns: rows });
});

router.put('/returns/:id', (req, res) => {
  const id = Number(req.params.id);
  const { status, admin_note = '' } = req.body || {};
  const valid = ['approved', 'rejected', 'pickup_scheduled', 'received', 'refunded', 'exchanged'];
  if (!valid.includes(status)) return res.status(400).json({ error: 'Invalid return status.' });

  try {
    withTransaction(() => {
      const ret = db.prepare(`
        SELECT ret.*, oi.variant_id, oi.product_id, oi.quantity, o.order_number
        FROM returns ret
        JOIN order_items oi ON oi.id = ret.order_item_id
        JOIN orders o ON o.id = ret.order_id
        WHERE ret.id = ?
      `).get(id);
      if (!ret) throw Object.assign(new Error('Return request not found.'), { status: 404 });

      if (['received', 'refunded'].includes(status) && !['received', 'refunded'].includes(ret.status) && ret.variant_id) {
        const v = db.prepare('SELECT stock_qty FROM product_variants WHERE id = ?').get(ret.variant_id);
        if (v) {
          db.prepare('UPDATE product_variants SET stock_qty = ? WHERE id = ?').run(v.stock_qty + ret.quantity, ret.variant_id);
          db.prepare(`
            INSERT INTO inventory_movements (product_id, variant_id, vendor_id, user_id, type, quantity_change, previous_qty, new_qty, reference_type, reference_id, note)
            VALUES (?, ?, ?, ?, 'return_restore', ?, ?, ?, 'return', ?, ?)
          `).run(ret.product_id, ret.variant_id, ret.vendor_id, req.user.id, ret.quantity, v.stock_qty, v.stock_qty + ret.quantity, ret.order_number, 'Stock restored on verified return');
        }
      }

      db.prepare("UPDATE returns SET status = ?, admin_note = ?, resolved_by = ?, updated_at = datetime('now') WHERE id = ?").run(status, admin_note, req.user.id, id);
      if (status === 'refunded') {
        db.prepare("UPDATE order_items SET item_status = 'Refunded', updated_at = datetime('now') WHERE id = ?").run(ret.order_item_id);
      }

      createNotification({
        userId: ret.user_id,
        roleTarget: 'customer',
        type: status === 'rejected' ? 'warning' : 'success',
        title: `Return Request ${status.replace('_', ' ')}`,
        message: `Order ${ret.order_number}: ${admin_note || `Your ${ret.type} request is now ${status.replace('_', ' ')}.`}`,
        link: '/account/orders',
      });
    });
    logActivity({ user: req.user, action: 'RETURN_RESOLVED', entityType: 'return', entityId: id, details: `Status -> ${status}`, ip: req.ip });
    return res.json({ message: `Return updated to ${status.replace('_', ' ')}.` });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
});

// ===================== CUSTOMERS & VENDORS (READ) =====================
router.get('/customers', (_req, res) => {
  const customers = db.prepare(`
    SELECT u.id, u.name, u.email, u.phone, u.status, u.created_at,
           c.gender, c.loyalty_points,
           COUNT(DISTINCT o.id) as order_count,
           ROUND(COALESCE(SUM(CASE WHEN o.order_status NOT IN ('Cancelled') THEN o.total_amount ELSE 0 END), 0), 2) as total_spent
    FROM users u
    JOIN roles r ON r.id = u.role_id
    LEFT JOIN customers c ON c.user_id = u.id
    LEFT JOIN orders o ON o.customer_id = u.id
    WHERE r.name = 'customer'
    GROUP BY u.id
    ORDER BY u.created_at DESC
  `).all();
  return res.json({ customers });
});

router.get('/vendors', (_req, res) => {
  const vendors = db.prepare(`
    SELECT v.*, u.name as owner_name, u.email as owner_email, u.status as account_status,
           (SELECT COUNT(*) FROM products p WHERE p.vendor_id = v.id) as product_count,
           (SELECT ROUND(COALESCE(SUM(oi.total_price), 0), 2) FROM order_items oi WHERE oi.vendor_id = v.id AND oi.item_status NOT IN ('Cancelled', 'Refunded')) as gross_sales,
           (SELECT ROUND(COALESCE(SUM(oi.vendor_earning), 0), 2) FROM order_items oi WHERE oi.vendor_id = v.id AND oi.item_status NOT IN ('Cancelled', 'Refunded')) as net_earnings
    FROM vendors v
    JOIN users u ON u.id = v.user_id
    ORDER BY (CASE WHEN v.approval_status = 'pending' THEN 0 ELSE 1 END), v.created_at DESC
  `).all();
  return res.json({ vendors });
});

export default router;
