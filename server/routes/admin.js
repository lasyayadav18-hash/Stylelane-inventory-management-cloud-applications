import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { z } from 'zod';
import { db, withTransaction, logActivity, createNotification, getAllSettings } from '../db.js';
import { BACKUPS_DIR } from '../config.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { hashPassword, roundMoney } from '../utils/security.js';

const router = express.Router();
router.use(requireAuth, requireRole('admin'));

router.get('/dashboard', (_req, res) => {
  const totalProducts = db.prepare('SELECT COUNT(*) as cnt FROM products').get().cnt;
  const pendingProducts = db.prepare("SELECT COUNT(*) as cnt FROM products WHERE approval_status = 'pending'").get().cnt;
  const totalCustomers = db.prepare("SELECT COUNT(*) as cnt FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'customer'").get().cnt;
  const totalVendors = db.prepare('SELECT COUNT(*) as cnt FROM vendors').get().cnt;
  const pendingVendors = db.prepare("SELECT COUNT(*) as cnt FROM vendors WHERE approval_status = 'pending'").get().cnt;
  const totalManagers = db.prepare("SELECT COUNT(*) as cnt FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'manager'").get().cnt;
  const totalOrders = db.prepare('SELECT COUNT(*) as cnt FROM orders').get().cnt;
  const revenueRow = db.prepare(`
    SELECT ROUND(COALESCE(SUM(total_amount), 0), 2) as total_revenue
    FROM orders WHERE order_status NOT IN ('Cancelled', 'Refunded')
  `).get();
  const invValue = db.prepare(`
    SELECT ROUND(COALESCE(SUM(pv.stock_qty * p.selling_price), 0), 2) as retail_value,
           ROUND(COALESCE(SUM(pv.stock_qty * p.cost_price), 0), 2) as cost_value,
           COALESCE(SUM(pv.stock_qty), 0) as total_units
    FROM product_variants pv JOIN products p ON p.id = pv.product_id
  `).get();
  const lowStockAlerts = db.prepare(`
    SELECT COUNT(*) as cnt FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    WHERE pv.stock_qty <= p.low_stock_threshold
  `).get().cnt;
  const pendingPayouts = db.prepare("SELECT COUNT(*) as cnt, ROUND(COALESCE(SUM(amount), 0), 2) as total FROM vendor_payouts WHERE status = 'requested'").get();
  const recentLogs = db.prepare('SELECT * FROM activity_logs ORDER BY created_at DESC, id DESC LIMIT 10').all();
  const recentOrders = db.prepare(`
    SELECT o.id, o.order_number, o.order_status, o.payment_status, o.total_amount, o.created_at, u.name as customer_name
    FROM orders o JOIN users u ON u.id = o.customer_id
    ORDER BY o.created_at DESC, o.id DESC LIMIT 6
  `).all();

  const monthlyRevenue = db.prepare(`
    SELECT strftime('%Y-%m', created_at) as month,
           ROUND(SUM(total_amount), 2) as revenue,
           COUNT(*) as orders
    FROM orders
    WHERE order_status NOT IN ('Cancelled', 'Refunded')
    GROUP BY month
    ORDER BY month ASC
    LIMIT 12
  `).all();

  return res.json({
    kpis: {
      totalProducts,
      pendingProducts,
      totalCustomers,
      totalVendors,
      pendingVendors,
      totalManagers,
      totalOrders,
      totalRevenue: revenueRow.total_revenue,
      inventoryRetailValue: invValue.retail_value,
      inventoryCostValue: invValue.cost_value,
      totalUnitsInStock: invValue.total_units,
      lowStockAlerts,
      pendingPayoutCount: pendingPayouts.cnt,
      pendingPayoutAmount: pendingPayouts.total,
    },
    monthlyRevenue,
    recentOrders,
    recentLogs,
  });
});

// ===================== USER & ACCOUNT MANAGEMENT =====================
router.get('/users', (req, res) => {
  const roleFilter = String(req.query.role || '');
  const where = roleFilter ? 'WHERE r.name = ?' : '';
  const params = roleFilter ? [roleFilter] : [];
  const users = db.prepare(`
    SELECT u.id, u.name, u.email, u.phone, u.status, u.created_at, r.name as role,
           m.department, m.employee_code
    FROM users u
    JOIN roles r ON r.id = u.role_id
    LEFT JOIN managers m ON m.user_id = u.id
    ${where}
    ORDER BY r.id ASC, u.created_at DESC
  `).all(...params);
  return res.json({ users });
});

router.post('/users/manager', (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(120),
    email: z.string().trim().email(),
    password: z.string().min(6).max(100),
    phone: z.string().trim().max(30).optional().default(''),
    department: z.string().trim().max(80).optional().default('Operations'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid manager details.' });
  const d = parsed.data;
  const email = d.email.toLowerCase();
  if (db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(email)) {
    return res.status(409).json({ error: 'Email already exists.' });
  }
  const role = db.prepare("SELECT id FROM roles WHERE name = 'manager'").get();
  const info = db.prepare(`
    INSERT INTO users (role_id, name, email, password_hash, phone, status)
    VALUES (?, ?, ?, ?, ?, 'active')
  `).run(role.id, d.name, email, hashPassword(d.password), d.phone || '');
  const uid = Number(info.lastInsertRowid);
  db.prepare('INSERT INTO managers (user_id, department, employee_code, permissions_json) VALUES (?, ?, ?, ?)').run(
    uid, d.department, `SL-MGR-${String(uid).padStart(3, '0')}`, JSON.stringify({ inventory: true, orders: true, returns: true, reports: true })
  );
  logActivity({ user: req.user, action: 'MANAGER_CREATED', entityType: 'user', entityId: uid, details: `Created manager ${email}`, ip: req.ip });
  return res.status(201).json({ id: uid, message: 'Manager account created successfully.' });
});

router.put('/users/:id/status', (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  if (!['active', 'inactive'].includes(status)) return res.status(400).json({ error: 'Invalid status.' });
  if (id === req.user.id && status === 'inactive') return res.status(400).json({ error: 'You cannot deactivate your own admin account.' });
  const target = db.prepare('SELECT u.id, u.email, r.name as role FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?').get(id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  db.prepare("UPDATE users SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, id);
  logActivity({ user: req.user, action: `USER_${status.toUpperCase()}`, entityType: 'user', entityId: id, details: `${target.email} (${target.role}) -> ${status}`, ip: req.ip });
  return res.json({ message: `Account ${status === 'active' ? 'activated' : 'deactivated'}.` });
});

router.delete('/users/:id', (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id) return res.status(400).json({ error: 'You cannot delete your own account.' });
  const target = db.prepare('SELECT u.id, u.email, r.name as role FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?').get(id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  if (target.role === 'admin') return res.status(403).json({ error: 'Admin accounts cannot be deleted.' });
  db.prepare("UPDATE users SET status = 'inactive', updated_at = datetime('now') WHERE id = ?").run(id);
  logActivity({ user: req.user, action: 'USER_DEACTIVATED', entityType: 'user', entityId: id, details: `Removed access for ${target.email}`, ip: req.ip });
  return res.json({ message: 'User access revoked (account deactivated to preserve order integrity).' });
});

// ===================== VENDOR APPROVAL & COMMISSION =====================
router.put('/vendors/:id/approval', (req, res) => {
  const vendorId = Number(req.params.id);
  const { approval_status, rejection_reason = '', commission_rate } = req.body || {};
  if (!['approved', 'rejected', 'suspended', 'pending'].includes(approval_status)) {
    return res.status(400).json({ error: 'Invalid approval status.' });
  }
  const vendor = db.prepare('SELECT * FROM vendors WHERE id = ?').get(vendorId);
  if (!vendor) return res.status(404).json({ error: 'Vendor not found.' });

  const comm = commission_rate !== undefined && !Number.isNaN(Number(commission_rate))
    ? Math.max(0, Math.min(50, Number(commission_rate)))
    : vendor.commission_rate;

  db.prepare(`
    UPDATE vendors SET approval_status = ?, rejection_reason = ?, commission_rate = ? WHERE id = ?
  `).run(approval_status, rejection_reason, comm, vendorId);

  const userStatus = approval_status === 'approved' ? 'active' : approval_status === 'rejected' ? 'rejected' : approval_status === 'suspended' ? 'inactive' : 'pending';
  db.prepare("UPDATE users SET status = ?, updated_at = datetime('now') WHERE id = ?").run(userStatus, vendor.user_id);

  createNotification({
    userId: vendor.user_id,
    roleTarget: 'vendor',
    type: approval_status === 'approved' ? 'success' : 'warning',
    title: `Vendor Store ${approval_status.toUpperCase()}`,
    message: approval_status === 'approved'
      ? `Congratulations! ${vendor.store_name} is now approved with a ${comm}% platform commission.`
      : `Your store status was updated to ${approval_status}. ${rejection_reason}`,
    link: '/vendor',
  });
  logActivity({ user: req.user, action: `VENDOR_${approval_status.toUpperCase()}`, entityType: 'vendor', entityId: vendorId, details: `${vendor.store_name} (commission ${comm}%)`, ip: req.ip });
  return res.json({ message: `Vendor ${vendor.store_name} updated to ${approval_status}.` });
});

// ===================== COUPONS =====================
router.get('/coupons', (_req, res) => {
  return res.json({ coupons: db.prepare('SELECT * FROM coupons ORDER BY id DESC').all() });
});

router.post('/coupons', (req, res) => {
  const schema = z.object({
    code: z.string().trim().min(3).max(30),
    description: z.string().trim().max(200).optional().default(''),
    discount_type: z.enum(['percent', 'fixed']),
    discount_value: z.coerce.number().positive(),
    min_order_amount: z.coerce.number().nonnegative().optional().default(0),
    max_discount: z.coerce.number().positive().nullable().optional(),
    usage_limit: z.coerce.number().int().positive().nullable().optional(),
    valid_from: z.string().optional().default(''),
    valid_until: z.string().optional().default(''),
    is_active: z.boolean().optional().default(true),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid coupon.' });
  const d = parsed.data;
  const code = d.code.toUpperCase();
  if (db.prepare('SELECT id FROM coupons WHERE upper(code) = ?').get(code)) {
    return res.status(409).json({ error: 'Coupon code already exists.' });
  }
  const info = db.prepare(`
    INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount, usage_limit, valid_from, valid_until, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(code, d.description, d.discount_type, d.discount_value, d.min_order_amount, d.max_discount ?? null, d.usage_limit ?? null, d.valid_from || null, d.valid_until || null, d.is_active ? 1 : 0);
  logActivity({ user: req.user, action: 'COUPON_CREATED', entityType: 'coupon', entityId: code, details: d.description, ip: req.ip });
  return res.status(201).json({ id: Number(info.lastInsertRowid), message: `Coupon ${code} created.` });
});

router.put('/coupons/:id/toggle', (req, res) => {
  const id = Number(req.params.id);
  const c = db.prepare('SELECT * FROM coupons WHERE id = ?').get(id);
  if (!c) return res.status(404).json({ error: 'Coupon not found.' });
  const next = c.is_active ? 0 : 1;
  db.prepare('UPDATE coupons SET is_active = ? WHERE id = ?').run(next, id);
  return res.json({ message: `Coupon ${c.code} ${next ? 'activated' : 'deactivated'}.` });
});

router.delete('/coupons/:id', (req, res) => {
  db.prepare('DELETE FROM coupons WHERE id = ?').run(Number(req.params.id));
  return res.json({ message: 'Coupon deleted.' });
});

// ===================== BANNERS =====================
router.get('/banners', (_req, res) => {
  return res.json({ banners: db.prepare('SELECT * FROM banners ORDER BY placement, sort_order ASC, id ASC').all() });
});

router.post('/banners', (req, res) => {
  const { title, subtitle = '', cta_text = 'Shop Now', cta_link = '/shop', image_url = '', badge_text = '', placement = 'hero', sort_order = 1, is_active = true } = req.body || {};
  if (!title) return res.status(400).json({ error: 'Banner title is required.' });
  const info = db.prepare(`
    INSERT INTO banners (title, subtitle, cta_text, cta_link, image_url, badge_text, placement, sort_order, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(title, subtitle, cta_text, cta_link, image_url, badge_text, placement, Number(sort_order) || 1, is_active ? 1 : 0);
  logActivity({ user: req.user, action: 'BANNER_CREATED', entityType: 'banner', entityId: Number(info.lastInsertRowid), details: title, ip: req.ip });
  return res.status(201).json({ id: Number(info.lastInsertRowid), message: 'Banner published.' });
});

router.put('/banners/:id/toggle', (req, res) => {
  const id = Number(req.params.id);
  const b = db.prepare('SELECT is_active FROM banners WHERE id = ?').get(id);
  if (!b) return res.status(404).json({ error: 'Banner not found.' });
  db.prepare('UPDATE banners SET is_active = ? WHERE id = ?').run(b.is_active ? 0 : 1, id);
  return res.json({ message: 'Banner visibility updated.' });
});

router.delete('/banners/:id', (req, res) => {
  db.prepare('DELETE FROM banners WHERE id = ?').run(Number(req.params.id));
  return res.json({ message: 'Banner deleted.' });
});

// ===================== PAYMENTS, REFUNDS & PAYOUTS =====================
router.get('/payments', (_req, res) => {
  const payments = db.prepare(`
    SELECT pay.*, o.order_number, o.order_status, u.name as customer_name, u.email as customer_email
    FROM payments pay
    JOIN orders o ON o.id = pay.order_id
    JOIN users u ON u.id = pay.user_id
    ORDER BY pay.created_at DESC, pay.id DESC
    LIMIT 150
  `).all();
  const payouts = db.prepare(`
    SELECT vp.*, v.store_name, v.payout_upi, v.bank_account_last4, v.bank_ifsc
    FROM vendor_payouts vp
    JOIN vendors v ON v.id = vp.vendor_id
    ORDER BY vp.requested_at DESC
  `).all();
  return res.json({ payments, payouts });
});

router.post('/payments/:id/refund', (req, res) => {
  const payId = Number(req.params.id);
  const amount = roundMoney(Number(req.body?.amount || 0));
  const reason = String(req.body?.reason || 'Refund processed by Admin').slice(0, 300);

  try {
    withTransaction(() => {
      const pay = db.prepare('SELECT * FROM payments WHERE id = ?').get(payId);
      if (!pay) throw Object.assign(new Error('Payment record not found.'), { status: 404 });
      if (pay.status === 'refunded') throw Object.assign(new Error('Payment is already fully refunded.'), { status: 400 });
      const maxRefund = roundMoney(pay.amount - pay.refund_amount);
      const refundAmt = amount > 0 ? Math.min(amount, maxRefund) : maxRefund;
      const totalRefunded = roundMoney(pay.refund_amount + refundAmt);
      const isFull = totalRefunded >= pay.amount - 0.01;
      const nextStatus = isFull ? 'refunded' : 'partial_refund';

      db.prepare(`
        UPDATE payments SET status = ?, refund_amount = ?, refund_reason = ?, updated_at = datetime('now') WHERE id = ?
      `).run(nextStatus, totalRefunded, reason, payId);

      db.prepare(`
        UPDATE orders SET payment_status = ?, order_status = CASE WHEN ? = 'refunded' THEN 'Refunded' ELSE order_status END, updated_at = datetime('now')
        WHERE id = ?
      `).run(nextStatus, nextStatus, pay.order_id);

      createNotification({
        userId: pay.user_id,
        roleTarget: 'customer',
        type: 'success',
        title: `Refund Processed (₹${refundAmt.toLocaleString('en-IN')})`,
        message: reason,
        link: '/account/orders',
      });
    });
    logActivity({ user: req.user, action: 'PAYMENT_REFUND', entityType: 'payment', entityId: payId, details: reason, ip: req.ip });
    return res.json({ message: 'Refund processed successfully.' });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
});

router.put('/payouts/:id', (req, res) => {
  const id = Number(req.params.id);
  const { status, reference_number = '', note = '' } = req.body || {};
  if (!['approved', 'processing', 'paid', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Invalid payout status.' });
  }
  const vp = db.prepare('SELECT vp.*, v.user_id, v.store_name FROM vendor_payouts vp JOIN vendors v ON v.id = vp.vendor_id WHERE vp.id = ?').get(id);
  if (!vp) return res.status(404).json({ error: 'Payout request not found.' });
  const ref = status === 'paid' && !reference_number ? `UTR${Date.now().toString().slice(-10)}` : reference_number;
  db.prepare(`
    UPDATE vendor_payouts SET status = ?, reference_number = ?, note = ?, processed_by = ?, processed_at = datetime('now') WHERE id = ?
  `).run(status, ref, note || vp.note, req.user.id, id);

  createNotification({
    userId: vp.user_id,
    roleTarget: 'vendor',
    type: status === 'rejected' ? 'warning' : 'success',
    title: `Payout ${status.toUpperCase()}`,
    message: `Your payout of ₹${Number(vp.amount).toLocaleString('en-IN')} is now ${status}${ref ? ` (Ref: ${ref})` : ''}.`,
    link: '/vendor/earnings',
  });
  logActivity({ user: req.user, action: `PAYOUT_${status.toUpperCase()}`, entityType: 'vendor_payout', entityId: id, details: `${vp.store_name} ₹${vp.amount} ${ref}`, ip: req.ip });
  return res.json({ message: `Payout marked as ${status}.` });
});

// ===================== SETTINGS =====================
router.get('/settings', (_req, res) => {
  return res.json(getAllSettings());
});

router.put('/settings', (req, res) => {
  const updates = req.body?.settings || {};
  const stmt = db.prepare("INSERT OR REPLACE INTO settings (key, value, description, updated_at) VALUES (?, ?, COALESCE((SELECT description FROM settings WHERE key = ?), ''), datetime('now'))");
  for (const [k, v] of Object.entries(updates)) {
    if (/^[a-z0-9_]+$/i.test(k)) {
      stmt.run(k, String(v), k);
    }
  }
  logActivity({ user: req.user, action: 'SETTINGS_UPDATED', entityType: 'settings', entityId: 'global', details: Object.keys(updates).join(', '), ip: req.ip });
  return res.json({ message: 'Platform settings saved.', ...getAllSettings() });
});

// ===================== ACTIVITY LOGS =====================
router.get('/activity-logs', (req, res) => {
  const { role = '', q = '', limit = '120' } = req.query;
  const where = ['1=1'];
  const params = [];
  if (role) {
    where.push('user_role = ?');
    params.push(String(role));
  }
  if (q && String(q).trim()) {
    const like = `%${String(q).trim()}%`;
    where.push('(action LIKE ? OR details LIKE ? OR user_name LIKE ?)');
    params.push(like, like, like);
  }
  const logs = db.prepare(`
    SELECT * FROM activity_logs WHERE ${where.join(' AND ')}
    ORDER BY created_at DESC, id DESC LIMIT ?
  `).all(...params, Math.min(300, Number(limit) || 120));
  return res.json({ logs });
});

// ===================== DATABASE BACKUPS =====================
router.get('/backups', (_req, res) => {
  const files = fs.readdirSync(BACKUPS_DIR)
    .filter((f) => f.endsWith('.db'))
    .map((f) => {
      const stat = fs.statSync(path.join(BACKUPS_DIR, f));
      return { filename: f, sizeBytes: stat.size, createdAt: stat.mtime.toISOString() };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return res.json({ backups: files });
});

router.post('/backups', (req, res) => {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `stylelane-backup-${stamp}.db`;
  const dest = path.join(BACKUPS_DIR, filename).replace(/'/g, "''");
  db.exec(`VACUUM INTO '${dest}'`);
  logActivity({ user: req.user, action: 'DATABASE_BACKUP', entityType: 'backup', entityId: filename, details: 'Created SQLite database snapshot', ip: req.ip });
  return res.status(201).json({ filename, message: `Database backup created: ${filename}` });
});

router.get('/backups/:filename', (req, res) => {
  const safeName = path.basename(req.params.filename);
  const fullPath = path.join(BACKUPS_DIR, safeName);
  if (!safeName.endsWith('.db') || !fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Backup file not found.' });
  }
  return res.download(fullPath, safeName);
});

export default router;
