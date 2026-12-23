import express from 'express';
import { z } from 'zod';
import { db, withTransaction, logActivity, createNotification } from '../db.js';
import { requireAuth, requireRole, requireVendorRecord, requireApprovedVendor, uploadImages } from '../middleware/auth.js';
import { hydrateProducts } from '../services/productQuery.js';
import { slugify, roundMoney, VENDOR_ALLOWED_ITEM_STATUSES } from '../utils/security.js';

const router = express.Router();
router.use(requireAuth, requireRole('vendor'), requireVendorRecord);

function calcVendorFinancials(vendorId) {
  const gross = db.prepare(`
    SELECT COALESCE(SUM(total_price), 0) as gross_sales,
           COALESCE(SUM(commission_amount), 0) as commission_total,
           COALESCE(SUM(vendor_earning), 0) as net_earnings,
           COALESCE(SUM(quantity), 0) as units_sold
    FROM order_items
    WHERE vendor_id = ? AND item_status NOT IN ('Cancelled', 'Returned', 'Refunded')
  `).get(vendorId);

  const paidOut = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total
    FROM vendor_payouts
    WHERE vendor_id = ? AND status IN ('paid', 'approved', 'processing', 'requested')
  `).get(vendorId).total;

  const actualPaid = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total
    FROM vendor_payouts
    WHERE vendor_id = ? AND status = 'paid'
  `).get(vendorId).total;

  return {
    grossSales: roundMoney(gross.gross_sales),
    commissionTotal: roundMoney(gross.commission_total),
    netEarnings: roundMoney(gross.net_earnings),
    unitsSold: Number(gross.units_sold),
    totalPaidOut: roundMoney(actualPaid),
    pendingPayouts: roundMoney(Math.max(0, paidOut - actualPaid)),
    availableBalance: roundMoney(Math.max(0, gross.net_earnings - paidOut)),
  };
}

router.get('/dashboard', (req, res) => {
  const vendorId = req.user.vendor.id;
  const financials = calcVendorFinancials(vendorId);
  const productCounts = db.prepare(`
    SELECT COUNT(*) as total,
           SUM(CASE WHEN approval_status = 'approved' THEN 1 ELSE 0 END) as approved,
           SUM(CASE WHEN approval_status = 'pending' THEN 1 ELSE 0 END) as pending,
           SUM(CASE WHEN approval_status = 'rejected' THEN 1 ELSE 0 END) as rejected
    FROM products WHERE vendor_id = ?
  `).get(vendorId);

  const lowStockCount = db.prepare(`
    SELECT COUNT(*) as cnt FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    WHERE p.vendor_id = ? AND pv.stock_qty <= p.low_stock_threshold
  `).get(vendorId).cnt;

  const openOrders = db.prepare(`
    SELECT COUNT(DISTINCT order_id) as cnt FROM order_items
    WHERE vendor_id = ? AND item_status IN ('Pending', 'Confirmed', 'Processing', 'Packed')
  `).get(vendorId).cnt;

  const openReturns = db.prepare(`
    SELECT COUNT(*) as cnt FROM returns WHERE vendor_id = ? AND status IN ('requested', 'approved')
  `).get(vendorId).cnt;

  const monthlySales = db.prepare(`
    SELECT strftime('%Y-%m', created_at) as month,
           ROUND(SUM(total_price), 2) as sales,
           ROUND(SUM(vendor_earning), 2) as earnings
    FROM order_items
    WHERE vendor_id = ? AND item_status NOT IN ('Cancelled', 'Refunded')
    GROUP BY month
    ORDER BY month ASC
    LIMIT 12
  `).all(vendorId);

  const recentOrders = db.prepare(`
    SELECT oi.*, o.order_number, o.payment_status, o.created_at as order_date, u.name as customer_name
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    JOIN users u ON u.id = o.customer_id
    WHERE oi.vendor_id = ?
    ORDER BY oi.created_at DESC
    LIMIT 8
  `).all(vendorId);

  return res.json({
    vendor: req.user.vendor,
    kpis: {
      ...financials,
      totalProducts: productCounts.total || 0,
      approvedProducts: productCounts.approved || 0,
      pendingProducts: productCounts.pending || 0,
      rejectedProducts: productCounts.rejected || 0,
      lowStockCount,
      openOrders,
      openReturns,
    },
    monthlySales,
    recentOrders,
  });
});

router.put('/profile', (req, res) => {
  const schema = z.object({
    store_name: z.string().trim().min(2).max(120),
    business_email: z.string().trim().email().optional().or(z.literal('')),
    phone: z.string().trim().max(30).optional().default(''),
    gst_number: z.string().trim().max(40).optional().default(''),
    address: z.string().trim().max(300).optional().default(''),
    description: z.string().trim().max(600).optional().default(''),
    payout_upi: z.string().trim().max(100).optional().default(''),
    bank_account_last4: z.string().trim().max(4).optional().default(''),
    bank_ifsc: z.string().trim().max(20).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid store details.' });
  const d = parsed.data;
  db.prepare(`
    UPDATE vendors
    SET store_name = ?, business_email = ?, phone = ?, gst_number = ?,
        address = ?, description = ?, payout_upi = ?, bank_account_last4 = ?, bank_ifsc = ?
    WHERE id = ?
  `).run(d.store_name, d.business_email || '', d.phone || '', d.gst_number || '', d.address || '', d.description || '', d.payout_upi || '', d.bank_account_last4 || '', d.bank_ifsc || '', req.user.vendor.id);
  const vendor = db.prepare('SELECT * FROM vendors WHERE id = ?').get(req.user.vendor.id);
  logActivity({ user: req.user, action: 'VENDOR_PROFILE_UPDATE', entityType: 'vendor', entityId: req.user.vendor.id, details: 'Updated vendor profile', ip: req.ip });
  return res.json({ vendor, message: 'Vendor store profile updated.' });
});

// Secure multiple image upload
router.post('/upload-images', uploadImages.array('images', 8), (req, res) => {
  const files = req.files || [];
  if (!files.length) return res.status(400).json({ error: 'Please select at least one image file.' });
  const urls = files.map((f) => `/uploads/${f.filename}`);
  return res.status(201).json({ urls, message: `${urls.length} image(s) uploaded.` });
});

// Own products ONLY
router.get('/products', (req, res) => {
  const vendorId = req.user.vendor.id;
  const q = String(req.query.q || '').trim();
  const params = [vendorId];
  let cond = 'p.vendor_id = ?';
  if (q) {
    cond += ' AND (p.name LIKE ? OR p.sku LIKE ? OR p.brand LIKE ?)';
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  const rows = db.prepare(`
    SELECT p.*, c.name as category_name, sc.name as subcategory_name, v.store_name as vendor_name
    FROM products p
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN categories sc ON sc.id = p.subcategory_id
    JOIN vendors v ON v.id = p.vendor_id
    WHERE ${cond}
    ORDER BY p.created_at DESC, p.id DESC
  `).all(...params);
  return res.json({ products: hydrateProducts(rows) });
});

const productPayloadSchema = z.object({
  name: z.string().trim().min(3).max(160),
  sku: z.string().trim().min(2).max(50),
  category_id: z.coerce.number().int().positive(),
  subcategory_id: z.coerce.number().int().positive().nullable().optional(),
  brand: z.string().trim().min(2).max(80),
  gender: z.enum(['men', 'women', 'kids', 'unisex']),
  description: z.string().trim().max(2000).optional().default(''),
  original_price: z.coerce.number().positive(),
  selling_price: z.coerce.number().positive(),
  cost_price: z.coerce.number().nonnegative().optional().default(0),
  low_stock_threshold: z.coerce.number().int().min(1).max(200).optional().default(8),
  images: z.array(z.string().trim().min(1)).optional().default([]),
  variants: z.array(z.object({
    id: z.number().optional(),
    size: z.string().trim().min(1),
    color: z.string().trim().min(1),
    color_hex: z.string().trim().optional().default('#111111'),
    stock_qty: z.coerce.number().int().min(0),
    price_adjustment: z.coerce.number().optional().default(0),
  })).min(1),
});

router.post('/products', requireApprovedVendor, (req, res) => {
  const parsed = productPayloadSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product details.' });
  const d = parsed.data;
  const vendorId = req.user.vendor.id;
  if (db.prepare('SELECT id FROM products WHERE sku = ?').get(d.sku)) {
    return res.status(409).json({ error: `SKU "${d.sku}" already exists.` });
  }
  const discount = d.original_price > d.selling_price
    ? Math.round(((d.original_price - d.selling_price) / d.original_price) * 100)
    : 0;
  const slug = `${slugify(d.name)}-${slugify(d.sku)}`;

  const productId = withTransaction(() => {
    const info = db.prepare(`
      INSERT INTO products (
        vendor_id, category_id, subcategory_id, sku, name, slug, brand, gender, description,
        original_price, selling_price, discount_percent, cost_price,
        approval_status, status, low_stock_threshold
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'active', ?)
    `).run(
      vendorId, d.category_id, d.subcategory_id || null, d.sku, d.name, slug, d.brand, d.gender, d.description || '',
      d.original_price, d.selling_price, discount, d.cost_price || roundMoney(d.selling_price * 0.55), d.low_stock_threshold || 8
    );
    const pid = Number(info.lastInsertRowid);

    const imgs = d.images.length ? d.images : ['https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=900&q=80'];
    imgs.forEach((url, i) => {
      db.prepare('INSERT INTO product_images (product_id, url, alt_text, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)').run(pid, url, d.name, i === 0 ? 1 : 0, i);
    });

    d.variants.forEach((v, idx) => {
      const skuVar = `${d.sku}-${v.color.slice(0, 2).toUpperCase()}-${v.size.replace(/[^A-Z0-9]/gi, '').toUpperCase()}-${idx + 1}`;
      const vInfo = db.prepare(`
        INSERT INTO product_variants (product_id, size, color, color_hex, sku_variant, price_adjustment, stock_qty)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(pid, v.size, v.color, v.color_hex || '#111111', skuVar, v.price_adjustment || 0, v.stock_qty);
      if (v.stock_qty > 0) {
        db.prepare(`
          INSERT INTO inventory_movements (product_id, variant_id, vendor_id, user_id, type, quantity_change, previous_qty, new_qty, unit_cost, reference_type, reference_id, note)
          VALUES (?, ?, ?, ?, 'initial', ?, 0, ?, ?, 'vendor_create', ?, 'Initial vendor stock')
        `).run(pid, Number(vInfo.lastInsertRowid), vendorId, req.user.id, v.stock_qty, v.stock_qty, d.cost_price || 0, d.sku);
      }
    });
    return pid;
  });

  createNotification({
    roleTarget: 'admin',
    type: 'warning',
    title: 'Vendor Product Awaiting Approval',
    message: `${req.user.vendor.store_name} submitted "${d.name}" (${d.sku}) for review.`,
    link: '/admin/products',
  });
  logActivity({ user: req.user, action: 'VENDOR_PRODUCT_CREATED', entityType: 'product', entityId: productId, details: `Submitted ${d.name} for approval`, ip: req.ip });
  return res.status(201).json({ productId, message: 'Product submitted! It will appear on the storefront once approved by Admin.' });
});

router.put('/products/:id', requireApprovedVendor, (req, res) => {
  const pid = Number(req.params.id);
  const existing = db.prepare('SELECT * FROM products WHERE id = ? AND vendor_id = ?').get(pid, req.user.vendor.id);
  if (!existing) return res.status(404).json({ error: 'Product not found in your store.' });

  const parsed = productPayloadSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product update.' });
  const d = parsed.data;
  const discount = d.original_price > d.selling_price
    ? Math.round(((d.original_price - d.selling_price) / d.original_price) * 100)
    : 0;

  withTransaction(() => {
    db.prepare(`
      UPDATE products
      SET name = ?, category_id = ?, subcategory_id = ?, brand = ?, gender = ?, description = ?,
          original_price = ?, selling_price = ?, discount_percent = ?, cost_price = ?,
          low_stock_threshold = ?, updated_at = datetime('now')
      WHERE id = ? AND vendor_id = ?
    `).run(
      d.name, d.category_id, d.subcategory_id || null, d.brand, d.gender, d.description || '',
      d.original_price, d.selling_price, discount, d.cost_price || existing.cost_price,
      d.low_stock_threshold || 8, pid, req.user.vendor.id
    );

    if (d.images && d.images.length > 0) {
      db.prepare('DELETE FROM product_images WHERE product_id = ?').run(pid);
      d.images.forEach((url, i) => {
        db.prepare('INSERT INTO product_images (product_id, url, alt_text, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)').run(pid, url, d.name, i === 0 ? 1 : 0, i);
      });
    }

    for (let idx = 0; idx < d.variants.length; idx++) {
      const v = d.variants[idx];
      if (v.id) {
        const oldVar = db.prepare('SELECT * FROM product_variants WHERE id = ? AND product_id = ?').get(v.id, pid);
        if (oldVar) {
          db.prepare(`
            UPDATE product_variants SET size = ?, color = ?, color_hex = ?, price_adjustment = ?, stock_qty = ? WHERE id = ?
          `).run(v.size, v.color, v.color_hex || '#111111', v.price_adjustment || 0, v.stock_qty, v.id);
          if (oldVar.stock_qty !== v.stock_qty) {
            db.prepare(`
              INSERT INTO inventory_movements (product_id, variant_id, vendor_id, user_id, type, quantity_change, previous_qty, new_qty, reference_type, reference_id, note)
              VALUES (?, ?, ?, ?, 'adjustment', ?, ?, ?, 'vendor_edit', ?, 'Vendor stock update')
            `).run(pid, v.id, req.user.vendor.id, req.user.id, v.stock_qty - oldVar.stock_qty, oldVar.stock_qty, v.stock_qty, existing.sku);
          }
        }
      } else {
        const skuVar = `${existing.sku}-${v.color.slice(0, 2).toUpperCase()}-${v.size.replace(/[^A-Z0-9]/gi, '').toUpperCase()}-${Date.now().toString().slice(-3)}${idx}`;
        const vInfo = db.prepare(`
          INSERT INTO product_variants (product_id, size, color, color_hex, sku_variant, price_adjustment, stock_qty)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(pid, v.size, v.color, v.color_hex || '#111111', skuVar, v.price_adjustment || 0, v.stock_qty);
        if (v.stock_qty > 0) {
          db.prepare(`
            INSERT INTO inventory_movements (product_id, variant_id, vendor_id, user_id, type, quantity_change, previous_qty, new_qty, reference_type, reference_id, note)
            VALUES (?, ?, ?, ?, 'incoming', ?, 0, ?, 'vendor_add_variant', ?, 'Added new variant')
          `).run(pid, Number(vInfo.lastInsertRowid), req.user.vendor.id, req.user.id, v.stock_qty, v.stock_qty, existing.sku);
        }
      }
    }
  });

  logActivity({ user: req.user, action: 'VENDOR_PRODUCT_UPDATED', entityType: 'product', entityId: pid, details: `Updated ${d.name}`, ip: req.ip });
  return res.json({ message: 'Product updated successfully.' });
});

router.delete('/products/:id', requireApprovedVendor, (req, res) => {
  const pid = Number(req.params.id);
  const existing = db.prepare('SELECT id, name FROM products WHERE id = ? AND vendor_id = ?').get(pid, req.user.vendor.id);
  if (!existing) return res.status(404).json({ error: 'Product not found in your store.' });
  const inOrders = db.prepare('SELECT COUNT(*) as cnt FROM order_items WHERE product_id = ?').get(pid).cnt;
  if (inOrders > 0) {
    db.prepare("UPDATE products SET status = 'archived', updated_at = datetime('now') WHERE id = ?").run(pid);
    return res.json({ message: 'Product archived (preserved for existing order history).' });
  }
  db.prepare('DELETE FROM products WHERE id = ? AND vendor_id = ?').run(pid, req.user.vendor.id);
  return res.json({ message: 'Product deleted.' });
});

// Own order items ONLY
router.get('/orders', (req, res) => {
  const vendorId = req.user.vendor.id;
  const rows = db.prepare(`
    SELECT oi.*, o.order_number, o.order_status as parent_order_status, o.payment_status,
           o.tracking_number, o.created_at as order_date, o.shipping_address_json,
           u.name as customer_name
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    JOIN users u ON u.id = o.customer_id
    WHERE oi.vendor_id = ?
    ORDER BY oi.created_at DESC, oi.id DESC
  `).all(vendorId);
  const orders = rows.map((r) => {
    const addr = JSON.parse(r.shipping_address_json || '{}');
    return {
      ...r,
      // Expose shipping city/state only for vendor privacy
      delivery_city: `${addr.city || ''}${addr.state ? `, ${addr.state}` : ''}`,
    };
  });
  return res.json({ items: orders });
});

router.put('/orders/:itemId/status', (req, res) => {
  const itemId = Number(req.params.itemId);
  const status = String(req.body?.status || '');
  if (!VENDOR_ALLOWED_ITEM_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Vendors can only update preparation status to: ${VENDOR_ALLOWED_ITEM_STATUSES.join(', ')}` });
  }
  const item = db.prepare('SELECT * FROM order_items WHERE id = ? AND vendor_id = ?').get(itemId, req.user.vendor.id);
  if (!item) return res.status(404).json({ error: 'Order item not found in your store.' });

  db.prepare("UPDATE order_items SET item_status = ?, updated_at = datetime('now') WHERE id = ?").run(status, itemId);
  db.prepare('INSERT INTO order_status_history (order_id, order_item_id, status, note, changed_by) VALUES (?, ?, ?, ?, ?)').run(
    item.order_id, itemId, status, `Vendor ${req.user.vendor.store_name} updated item to ${status}`, req.user.id
  );
  // If all items of the order reached this status, advance parent order when appropriate
  const siblingStatuses = db.prepare('SELECT item_status FROM order_items WHERE order_id = ?').all(item.order_id).map((s) => s.item_status);
  if (siblingStatuses.every((s) => s === status)) {
    db.prepare("UPDATE orders SET order_status = ?, updated_at = datetime('now') WHERE id = ?").run(status, item.order_id);
  }
  logActivity({ user: req.user, action: 'VENDOR_ITEM_STATUS', entityType: 'order_item', entityId: itemId, details: `Status -> ${status}`, ip: req.ip });
  return res.json({ message: `Item status updated to ${status}.` });
});

// Earnings & Payouts
router.get('/earnings', (req, res) => {
  const vendorId = req.user.vendor.id;
  const financials = calcVendorFinancials(vendorId);
  const payouts = db.prepare('SELECT * FROM vendor_payouts WHERE vendor_id = ? ORDER BY requested_at DESC').all(vendorId);
  const transactions = db.prepare(`
    SELECT oi.id, o.order_number, oi.product_name, oi.quantity, oi.total_price,
           oi.commission_rate, oi.commission_amount, oi.vendor_earning, oi.item_status, oi.created_at
    FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    WHERE oi.vendor_id = ?
    ORDER BY oi.created_at DESC
    LIMIT 50
  `).all(vendorId);
  return res.json({ financials, payouts, transactions });
});

router.post('/payouts', requireApprovedVendor, (req, res) => {
  const vendorId = req.user.vendor.id;
  const amount = roundMoney(Number(req.body?.amount || 0));
  const note = String(req.body?.note || '').slice(0, 300);
  const paymentMethod = String(req.body?.payment_method || 'Bank Transfer').slice(0, 60);
  const financials = calcVendorFinancials(vendorId);

  if (amount <= 0) return res.status(400).json({ error: 'Please enter a valid payout amount.' });
  if (amount > financials.availableBalance) {
    return res.status(400).json({ error: `Requested amount exceeds your available balance (₹${financials.availableBalance.toLocaleString('en-IN')}).` });
  }
  const commRate = Number(req.user.vendor.commission_rate || 12);
  const approxComm = roundMoney((amount * commRate) / (100 - commRate));
  const info = db.prepare(`
    INSERT INTO vendor_payouts (vendor_id, amount, commission_total, status, payment_method, note)
    VALUES (?, ?, ?, 'requested', ?, ?)
  `).run(vendorId, amount, approxComm, paymentMethod, note);

  createNotification({
    roleTarget: 'admin',
    type: 'warning',
    title: 'Vendor Payout Requested',
    message: `${req.user.vendor.store_name} requested a payout of ₹${amount.toLocaleString('en-IN')}.`,
    link: '/admin/payments',
  });
  logActivity({ user: req.user, action: 'PAYOUT_REQUESTED', entityType: 'vendor_payout', entityId: Number(info.lastInsertRowid), details: `Requested ₹${amount}`, ip: req.ip });
  return res.status(201).json({ message: 'Payout request submitted for Admin review.' });
});

// Own returns ONLY
router.get('/returns', (req, res) => {
  const rows = db.prepare(`
    SELECT ret.*, o.order_number, oi.product_name, oi.size, oi.color, oi.total_price, u.name as customer_name
    FROM returns ret
    JOIN orders o ON o.id = ret.order_id
    JOIN order_items oi ON oi.id = ret.order_item_id
    JOIN users u ON u.id = ret.user_id
    WHERE ret.vendor_id = ?
    ORDER BY ret.created_at DESC
  `).all(req.user.vendor.id);
  return res.json({ returns: rows });
});

router.put('/returns/:id', (req, res) => {
  const retId = Number(req.params.id);
  const ret = db.prepare('SELECT * FROM returns WHERE id = ? AND vendor_id = ?').get(retId, req.user.vendor.id);
  if (!ret) return res.status(404).json({ error: 'Return request not found.' });
  const status = String(req.body?.status || '');
  const note = String(req.body?.note || '').slice(0, 300);
  if (!['approved', 'rejected', 'received'].includes(status)) {
    return res.status(400).json({ error: 'Vendors can mark returns as approved, rejected, or received.' });
  }
  db.prepare("UPDATE returns SET status = ?, admin_note = ?, updated_at = datetime('now') WHERE id = ?").run(status, note || ret.admin_note, retId);
  logActivity({ user: req.user, action: 'VENDOR_RETURN_UPDATE', entityType: 'return', entityId: retId, details: `Return -> ${status}`, ip: req.ip });
  return res.json({ message: `Return marked as ${status}.` });
});

// Vendor sales report summary
router.get('/reports', (req, res) => {
  const vendorId = req.user.vendor.id;
  const topProducts = db.prepare(`
    SELECT product_name, sku, SUM(quantity) as units, ROUND(SUM(total_price), 2) as revenue, ROUND(SUM(vendor_earning), 2) as earning
    FROM order_items
    WHERE vendor_id = ? AND item_status NOT IN ('Cancelled', 'Refunded')
    GROUP BY product_id
    ORDER BY revenue DESC
    LIMIT 10
  `).all(vendorId);

  const byStatus = db.prepare(`
    SELECT item_status as status, COUNT(*) as count
    FROM order_items WHERE vendor_id = ?
    GROUP BY item_status
  `).all(vendorId);

  return res.json({ topProducts, byStatus, financials: calcVendorFinancials(vendorId) });
});

export default router;
