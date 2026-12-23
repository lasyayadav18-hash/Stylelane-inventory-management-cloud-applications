/**
 * StyleLane — Single-File Full-Stack Application
 * Connects: Frontend (HTML/CSS/JS) + Backend (Node.js HTTP API) + Database (node:sqlite)
 * Zero external npm dependencies required! (Requires Node.js 22+)
 *
 * Run:
 *   node stylelane-all-in-one.mjs
 *
 * Optional env:
 *   PORT=5050  (default 5050 so it doesn't conflict with the main project on 5000)
 *   DB_PATH=./stylelane-singlefile.db
 *   JWT_SECRET=<your-strong-secret>
 */

import http from 'node:http';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

// ============================================================================
// 1. CONFIGURATION & SECURITY UTILITIES
// ============================================================================
const PORT = Number(process.env.PORT || 5050);
const DB_PATH = process.env.DB_PATH || './stylelane-singlefile.db';
const SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const COOKIE_NAME = 'sl_aio_token';

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(password, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hex] = parts;
  const derived = crypto.scryptSync(String(password), salt, 64);
  const orig = Buffer.from(hex, 'hex');
  return derived.length === orig.length && crypto.timingSafeEqual(derived, orig);
}

function b64u(str) {
  return Buffer.from(str).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}
function unb64u(str) {
  let s = str.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return Buffer.from(s, 'base64').toString('utf8');
}

function signToken(payload) {
  const head = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = b64u(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7 }));
  const sig = b64u(crypto.createHmac('sha256', SECRET).update(`${head}.${body}`).digest());
  return `${head}.${body}.${sig}`;
}

function verifyToken(token) {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [h, b, s] = parts;
  const expected = b64u(crypto.createHmac('sha256', SECRET).update(`${h}.${b}`).digest());
  if (s.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(s), Buffer.from(expected))) return null;
  try {
    const p = JSON.parse(unb64u(b));
    return p.exp > Math.floor(Date.now() / 1000) ? p : null;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const out = {};
  for (const part of String(req.headers.cookie || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1) out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
  }
  return out;
}

const escHtml = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ============================================================================
// 2. RELATIONAL DATABASE (SQLite) & SEED DATA
// ============================================================================
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('admin','manager','vendor','customer')),
    status TEXT NOT NULL DEFAULT 'active',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vendor_id INTEGER NOT NULL,
    sku TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    brand TEXT NOT NULL,
    gender TEXT NOT NULL CHECK (gender IN ('men','women','kids','unisex')),
    category TEXT NOT NULL,
    description TEXT DEFAULT '',
    original_price REAL NOT NULL,
    selling_price REAL NOT NULL,
    stock_qty INTEGER NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
    image_url TEXT DEFAULT '',
    approval_status TEXT NOT NULL DEFAULT 'approved' CHECK (approval_status IN ('pending','approved','rejected')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (vendor_id) REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS cart_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    UNIQUE (user_id, product_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS wishlist_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    UNIQUE (user_id, product_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS coupons (
    code TEXT PRIMARY KEY,
    discount_percent REAL NOT NULL,
    min_order REAL NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL,
    shipping_address TEXT NOT NULL,
    payment_method TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Confirmed',
    subtotal REAL NOT NULL,
    discount REAL NOT NULL DEFAULT 0,
    tax REAL NOT NULL DEFAULT 0,
    delivery REAL NOT NULL DEFAULT 0,
    total REAL NOT NULL,
    coupon_code TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    vendor_id INTEGER NOT NULL,
    product_name TEXT NOT NULL,
    quantity INTEGER NOT NULL,
    unit_price REAL NOT NULL,
    line_total REAL NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id)
  );
  CREATE TABLE IF NOT EXISTS activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor TEXT NOT NULL,
    role TEXT NOT NULL,
    action TEXT NOT NULL,
    details TEXT DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

function logAct(user, action, details = '') {
  db.prepare('INSERT INTO activity_logs (actor, role, action, details) VALUES (?, ?, ?, ?)').run(
    user?.name || 'System', user?.role || 'system', action, details
  );
}

// Seed once on empty DB
if (db.prepare('SELECT COUNT(*) c FROM users').get().c === 0) {
  const insU = db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)');
  insU.run('Aarav Mehta', 'admin@stylelane.com', hashPassword('Admin@123'), 'admin');
  insU.run('Riya Kapoor', 'manager@stylelane.com', hashPassword('Manager@123'), 'manager');
  const vendorId = Number(insU.run('Maison Belle Studio', 'vendor@stylelane.com', hashPassword('Vendor@123'), 'vendor').lastInsertRowid);
  insU.run('Priya Sharma', 'customer@stylelane.com', hashPassword('Customer@123'), 'customer');

  db.prepare('INSERT OR IGNORE INTO coupons (code, discount_percent, min_order, is_active) VALUES (?, ?, ?, 1)').run('WELCOME15', 15, 1999);
  db.prepare('INSERT OR IGNORE INTO coupons (code, discount_percent, min_order, is_active) VALUES (?, ?, ?, 1)').run('GOLD20', 20, 4999);

  const insP = db.prepare(`
    INSERT INTO products (vendor_id, sku, name, brand, gender, category, description, original_price, selling_price, stock_qty, image_url, approval_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const samples = [
    ['SL-M-001', 'Egyptian Cotton Oxford Shirt', 'Savile Loom', 'men', 'Shirts', 'Crisp woven oxford shirt with sculpted spread collar.', 3499, 2499, 24, 'https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?auto=format&fit=crop&w=800&q=80', 'approved'],
    ['SL-M-002', 'Italian Wool Double-Breasted Suit', 'Savile Loom', 'men', 'Formal Wear', 'Half-canvas tailored two-piece suit with peak lapels.', 18999, 13999, 10, 'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=800&q=80', 'approved'],
    ['SL-M-003', 'Full-Grain Lambskin Biker Jacket', 'Noir Atelier', 'men', 'Jackets', 'Supple ethically sourced leather jacket with gunmetal hardware.', 14999, 10999, 8, 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=80', 'approved'],
    ['SL-M-004', 'Aurelius Gold-Bezel Chronograph', 'Noir Atelier', 'men', 'Watches', 'Sapphire-crystal chronograph in brushed stainless steel.', 12999, 9499, 15, 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=800&q=80', 'approved'],
    ['SL-W-001', 'Ivory & Gold Banarasi Silk Saree', 'Zari Heritage', 'women', 'Sarees', 'Handwoven pure katan Banarasi saree with antique zari jaal.', 18999, 13999, 14, 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=800&q=80', 'approved'],
    ['SL-W-002', 'Gota Patti Sharara Kurta Set', 'Zari Heritage', 'women', 'Kurtas', 'Celebration-ready peplum kurta styled with flared sharara.', 7299, 5199, 20, 'https://images.unsplash.com/photo-1617627143750-d86bc21e42bb?auto=format&fit=crop&w=800&q=80', 'approved'],
    ['SL-W-003', 'Champagne Bias-Cut Silk Slip Dress', 'Atelier Noir', 'women', 'Dresses', 'Fluid mulberry satin midi dress sculpted on the bias.', 6999, 4999, 18, 'https://images.unsplash.com/photo-1595777457583-95e059d581b8?auto=format&fit=crop&w=800&q=80', 'approved'],
    ['SL-W-004', 'Quilted Leather Chain Tote', 'Maison Belle', 'women', 'Handbags', 'Structured quilted calfskin tote with braided gold straps.', 7999, 5699, 12, 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80', 'approved'],
    ['SL-W-005', 'Kundan & Pearl Bridal Choker Set', 'Zari Heritage', 'women', 'Jewellery', '22k gold-plated heritage necklace with matching jhumkas.', 8999, 6499, 9, 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=800&q=80', 'approved'],
    ['SL-K-001', 'Pastel Tulle Party Ballerina Dress', 'Maison Belle', 'kids', 'Kids Wear', 'Layered tulle occasion dress with soft satin bow.', 3499, 2499, 16, 'https://images.unsplash.com/photo-1518831959646-742c3a14ebf7?auto=format&fit=crop&w=800&q=80', 'approved'],
    ['SL-U-001', 'Court Classic Suede Sneakers', 'Noir Atelier', 'unisex', 'Footwear', 'Retro-modern cupsole trainers with memory foam footbed.', 6499, 4499, 22, 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=80', 'approved'],
    ['SL-U-002', 'Cashmere-Blend Travel Wrap', 'Savile Loom', 'unisex', 'Seasonal', 'Oversized Mongolian-blend shawl for winter travel.', 4999, 3499, 19, 'https://images.unsplash.com/photo-1539533018447-63fcce2678e3?auto=format&fit=crop&w=800&q=80', 'approved'],
    ['SL-P-001', 'Satin Couture Evening Gown (Pending)', 'Maison Belle', 'women', 'Dresses', 'Awaiting Admin review before storefront launch.', 11999, 8999, 6, 'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=800&q=80', 'pending'],
  ];
  for (const s of samples) insP.run(vendorId, ...s);
  logAct(null, 'DB_SEEDED', `Seeded ${samples.length} products and 4 demo role accounts`);
}

// ============================================================================
// 3. BACKEND HTTP HELPERS & ROUTER
// ============================================================================
function sendJson(res, status, data, headers = {}) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(JSON.stringify(data));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) reject(new Error('Payload too large'));
    });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); }
      catch { reject(new Error('Invalid JSON body')); }
    });
    req.on('error', reject);
  });
}

function getAuthUser(req) {
  const cookies = parseCookies(req);
  const bearer = (req.headers.authorization || '').startsWith('Bearer ') ? req.headers.authorization.slice(7).trim() : '';
  const payload = verifyToken(cookies[COOKIE_NAME] || bearer);
  if (!payload?.sub) return null;
  return db.prepare('SELECT id, name, email, role, status, created_at FROM users WHERE id = ? AND status = ?').get(payload.sub, 'active') || null;
}

function setCookieHeader(token) {
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${60 * 60 * 24 * 7}`;
}

function calcCartTotals(userId, couponCode = '') {
  const items = db.prepare(`
    SELECT c.id as cart_id, c.quantity, p.id as product_id, p.name, p.brand, p.selling_price, p.stock_qty, p.image_url, p.vendor_id
    FROM cart_items c JOIN products p ON p.id = c.product_id
    WHERE c.user_id = ?
  `).all(userId);
  const subtotal = items.reduce((s, i) => s + i.selling_price * i.quantity, 0);
  let discount = 0;
  let appliedCoupon = '';
  if (couponCode) {
    const cp = db.prepare('SELECT * FROM coupons WHERE upper(code) = ? AND is_active = 1').get(couponCode.trim().toUpperCase());
    if (cp && subtotal >= cp.min_order) {
      discount = Math.round(subtotal * (cp.discount_percent / 100));
      appliedCoupon = cp.code;
    }
  }
  const taxable = Math.max(0, subtotal - discount);
  const delivery = subtotal === 0 || taxable >= 1999 ? 0 : 149;
  const tax = Math.round(taxable * 0.12);
  const total = taxable + delivery + tax;
  return { items, subtotal, discount, appliedCoupon, delivery, tax, total, count: items.reduce((s, i) => s + i.quantity, 0) };
}

async function handleApi(req, res, url) {
  const path = url.pathname;
  const method = req.method;
  const user = getAuthUser(req);

  try {
    // Health
    if (path === '/api/health' && method === 'GET') {
      const counts = {
        users: db.prepare('SELECT COUNT(*) c FROM users').get().c,
        products: db.prepare('SELECT COUNT(*) c FROM products').get().c,
        orders: db.prepare('SELECT COUNT(*) c FROM orders').get().c,
      };
      return sendJson(res, 200, { ok: true, mode: 'single-file', database: DB_PATH, counts });
    }

    // Auth
    if (path === '/api/auth/me' && method === 'GET') return sendJson(res, 200, { user });

    if (path === '/api/auth/login' && method === 'POST') {
      const { email, password } = await readJson(req);
      const row = db.prepare('SELECT * FROM users WHERE lower(email) = ?').get(String(email || '').trim().toLowerCase());
      if (!row || !verifyPassword(password, row.password_hash)) return sendJson(res, 401, { error: 'Invalid email or password.' });
      const safe = { id: row.id, name: row.name, email: row.email, role: row.role };
      const token = signToken({ sub: safe.id, role: safe.role });
      logAct(safe, 'LOGIN', 'Signed in');
      return sendJson(res, 200, { user: safe, token }, { 'Set-Cookie': setCookieHeader(token) });
    }

    if (path === '/api/auth/register' && method === 'POST') {
      const { name, email, password } = await readJson(req);
      if (!name || !email || String(password || '').length < 6) return sendJson(res, 400, { error: 'Name, valid email, and password (6+ chars) required.' });
      const cleanEmail = String(email).trim().toLowerCase();
      if (db.prepare('SELECT id FROM users WHERE lower(email) = ?').get(cleanEmail)) return sendJson(res, 409, { error: 'Email already registered.' });
      const id = Number(db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)').run(String(name).trim(), cleanEmail, hashPassword(password), 'customer').lastInsertRowid);
      const safe = { id, name: String(name).trim(), email: cleanEmail, role: 'customer' };
      const token = signToken({ sub: id, role: 'customer' });
      logAct(safe, 'REGISTER', cleanEmail);
      return sendJson(res, 201, { user: safe, token }, { 'Set-Cookie': setCookieHeader(token) });
    }

    if (path === '/api/auth/logout' && method === 'POST') {
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0` });
    }

    // Public Catalog
    if (path === '/api/products' && method === 'GET') {
      const q = (url.searchParams.get('q') || '').trim();
      const gender = (url.searchParams.get('gender') || '').trim().toLowerCase();
      const sort = url.searchParams.get('sort') || 'newest';
      const where = ["p.approval_status = 'approved'"];
      const params = [];
      if (q) {
        where.push('(p.name LIKE ? OR p.brand LIKE ? OR p.category LIKE ?)');
        params.push(`%${q}%`, `%${q}%`, `%${q}%`);
      }
      if (['men', 'women', 'kids', 'unisex'].includes(gender)) {
        where.push('p.gender = ?');
        params.push(gender);
      }
      const orderBy = sort === 'price_asc' ? 'p.selling_price ASC' : sort === 'price_desc' ? 'p.selling_price DESC' : 'p.id DESC';
      const products = db.prepare(`SELECT p.*, u.name as vendor_name FROM products p JOIN users u ON u.id = p.vendor_id WHERE ${where.join(' AND ')} ORDER BY ${orderBy}`).all(...params);
      return sendJson(res, 200, { products });
    }

    // Protected routes below
    if (!user) return sendJson(res, 401, { error: 'Please sign in first.' });

    // Cart
    if (path === '/api/cart' && method === 'GET') {
      return sendJson(res, 200, calcCartTotals(user.id, url.searchParams.get('coupon') || ''));
    }
    if (path === '/api/cart' && method === 'POST') {
      const { product_id, quantity = 1 } = await readJson(req);
      const qty = Number(quantity);
      const p = db.prepare("SELECT * FROM products WHERE id = ? AND approval_status = 'approved'").get(Number(product_id));
      if (!p) return sendJson(res, 404, { error: 'Product not found.' });
      const ex = db.prepare('SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ?').get(user.id, p.id);
      const next = (ex?.quantity || 0) + qty;
      if (qty < 1 || next > p.stock_qty) return sendJson(res, 400, { error: `Only ${p.stock_qty} unit(s) available.` });
      if (ex) db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?').run(next, ex.id);
      else db.prepare('INSERT INTO cart_items (user_id, product_id, quantity) VALUES (?, ?, ?)').run(user.id, p.id, qty);
      return sendJson(res, 201, calcCartTotals(user.id));
    }
    if (path.startsWith('/api/cart/') && method === 'DELETE') {
      db.prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?').run(Number(path.split('/').pop()), user.id);
      return sendJson(res, 200, calcCartTotals(user.id));
    }

    // Wishlist
    if (path === '/api/wishlist' && method === 'GET') {
      const items = db.prepare('SELECT p.* FROM wishlist_items w JOIN products p ON p.id = w.product_id WHERE w.user_id = ?').all(user.id);
      return sendJson(res, 200, { items });
    }
    if (path === '/api/wishlist' && method === 'POST') {
      const { product_id } = await readJson(req);
      const ex = db.prepare('SELECT id FROM wishlist_items WHERE user_id = ? AND product_id = ?').get(user.id, Number(product_id));
      if (ex) { db.prepare('DELETE FROM wishlist_items WHERE id = ?').run(ex.id); return sendJson(res, 200, { saved: false }); }
      db.prepare('INSERT INTO wishlist_items (user_id, product_id) VALUES (?, ?)').run(user.id, Number(product_id));
      return sendJson(res, 201, { saved: true });
    }

    // Checkout & Atomic Orders
    if (path === '/api/orders' && method === 'POST') {
      const { shipping_address, payment_method = 'cod', coupon_code = '' } = await readJson(req);
      if (!shipping_address || String(shipping_address).trim().length < 5) return sendJson(res, 400, { error: 'Enter a valid delivery address.' });
      db.exec('BEGIN IMMEDIATE');
      try {
        const cart = calcCartTotals(user.id, coupon_code);
        if (!cart.items.length) throw Object.assign(new Error('Your bag is empty.'), { status: 400 });
        for (const it of cart.items) {
          const live = db.prepare('SELECT stock_qty FROM products WHERE id = ?').get(it.product_id);
          if (!live || live.stock_qty < it.quantity) throw Object.assign(new Error(`Insufficient stock for ${it.name}`), { status: 409 });
        }
        const orderNum = `SL-${Date.now().toString().slice(-6)}`;
        const oid = Number(db.prepare(`
          INSERT INTO orders (order_number, user_id, shipping_address, payment_method, status, subtotal, discount, tax, delivery, total, coupon_code)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(orderNum, user.id, String(shipping_address).trim(), payment_method, payment_method === 'cod' ? 'Pending' : 'Confirmed', cart.subtotal, cart.discount, cart.tax, cart.delivery, cart.total, cart.appliedCoupon).lastInsertRowid);
        for (const it of cart.items) {
          db.prepare('INSERT INTO order_items (order_id, product_id, vendor_id, product_name, quantity, unit_price, line_total) VALUES (?, ?, ?, ?, ?, ?, ?)').run(oid, it.product_id, it.vendor_id, it.name, it.quantity, it.selling_price, it.selling_price * it.quantity);
          db.prepare('UPDATE products SET stock_qty = stock_qty - ? WHERE id = ?').run(it.quantity, it.product_id);
        }
        db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(user.id);
        db.exec('COMMIT');
        logAct(user, 'ORDER_PLACED', `${orderNum} (₹${cart.total})`);
        return sendJson(res, 201, { order_number: orderNum, total: cart.total });
      } catch (e) {
        db.exec('ROLLBACK');
        return sendJson(res, e.status || 500, { error: e.message });
      }
    }

    if (path === '/api/orders' && method === 'GET') {
      const orders = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC').all(user.id).map((o) => ({
        ...o,
        items: db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(o.id),
      }));
      return sendJson(res, 200, { orders });
    }

    if (path.match(/^\/api\/orders\/\d+\/cancel$/) && method === 'POST') {
      const oid = Number(path.split('/')[3]);
      db.exec('BEGIN IMMEDIATE');
      try {
        const o = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(oid, user.id);
        if (!o) throw Object.assign(new Error('Order not found.'), { status: 404 });
        if (!['Pending', 'Confirmed'].includes(o.status)) throw Object.assign(new Error('Order cannot be cancelled now.'), { status: 400 });
        for (const it of db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(oid)) {
          db.prepare('UPDATE products SET stock_qty = stock_qty + ? WHERE id = ?').run(it.quantity, it.product_id);
        }
        db.prepare("UPDATE orders SET status = 'Cancelled' WHERE id = ?").run(oid);
        db.exec('COMMIT');
        logAct(user, 'ORDER_CANCELLED', o.order_number);
        return sendJson(res, 200, { ok: true });
      } catch (e) {
        db.exec('ROLLBACK');
        return sendJson(res, e.status || 500, { error: e.message });
      }
    }

    // Dashboard APIs (Admin / Manager / Vendor)
    if (path === '/api/dashboard' && method === 'GET') {
      if (!['admin', 'manager', 'vendor'].includes(user.role)) return sendJson(res, 403, { error: 'Dashboard access denied.' });
      if (user.role === 'vendor') {
        const products = db.prepare('SELECT * FROM products WHERE vendor_id = ? ORDER BY id DESC').all(user.id);
        const orderItems = db.prepare('SELECT oi.*, o.order_number, o.status FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE oi.vendor_id = ? ORDER BY oi.id DESC').all(user.id);
        return sendJson(res, 200, { role: 'vendor', products, orderItems });
      }
      const products = db.prepare('SELECT p.*, u.name as vendor_name FROM products p JOIN users u ON u.id = p.vendor_id ORDER BY p.id DESC').all();
      const orders = db.prepare('SELECT o.*, u.name as customer_name FROM orders o JOIN users u ON u.id = o.user_id ORDER BY o.id DESC').all();
      const users = user.role === 'admin' ? db.prepare('SELECT id, name, email, role, status, created_at FROM users ORDER BY id DESC').all() : [];
      const logs = user.role === 'admin' ? db.prepare('SELECT * FROM activity_logs ORDER BY id DESC LIMIT 20').all() : [];
      const revenue = db.prepare("SELECT COALESCE(SUM(total), 0) s FROM orders WHERE status != 'Cancelled'").get().s;
      return sendJson(res, 200, { role: user.role, kpis: { revenue, products: products.length, orders: orders.length, pending: products.filter((p) => p.approval_status === 'pending').length }, products, orders, users, logs });
    }

    // Product CRUD (Vendor creates pending, Admin creates approved)
    if (path === '/api/manage/products' && method === 'POST') {
      if (!['admin', 'vendor'].includes(user.role)) return sendJson(res, 403, { error: 'Forbidden.' });
      const { name, sku, brand, gender, category, description = '', original_price, selling_price, stock_qty, image_url = '' } = await readJson(req);
      if (!name || !sku || !selling_price) return sendJson(res, 400, { error: 'Name, SKU, and selling price required.' });
      const approval = user.role === 'admin' ? 'approved' : 'pending';
      try {
        const id = Number(db.prepare(`
          INSERT INTO products (vendor_id, sku, name, brand, gender, category, description, original_price, selling_price, stock_qty, image_url, approval_status)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(user.id, sku, name, brand || 'StyleLane', gender || 'women', category || 'Collection', description, Number(original_price || selling_price), Number(selling_price), Number(stock_qty || 0), image_url || 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=800&q=80', approval).lastInsertRowid);
        logAct(user, 'PRODUCT_CREATED', `${name} (${approval})`);
        return sendJson(res, 201, { id, approval_status: approval });
      } catch (e) {
        return sendJson(res, 409, { error: 'SKU already exists.' });
      }
    }

    if (path.match(/^\/api\/manage\/products\/\d+\/approve$/) && method === 'PATCH') {
      if (user.role !== 'admin') return sendJson(res, 403, { error: 'Only Admin can approve products.' });
      const pid = Number(path.split('/')[4]);
      const { status } = await readJson(req);
      if (!['approved', 'rejected'].includes(status)) return sendJson(res, 400, { error: 'Invalid status.' });
      db.prepare('UPDATE products SET approval_status = ? WHERE id = ?').run(status, pid);
      logAct(user, `PRODUCT_${status.toUpperCase()}`, `Product #${pid}`);
      return sendJson(res, 200, { ok: true });
    }

    if (path.match(/^\/api\/manage\/products\/\d+\/stock$/) && method === 'PATCH') {
      if (!['admin', 'manager', 'vendor'].includes(user.role)) return sendJson(res, 403, { error: 'Forbidden.' });
      const pid = Number(path.split('/')[4]);
      const { delta } = await readJson(req);
      const p = db.prepare('SELECT * FROM products WHERE id = ?').get(pid);
      if (!p) return sendJson(res, 404, { error: 'Product not found.' });
      if (user.role === 'vendor' && p.vendor_id !== user.id) return sendJson(res, 403, { error: 'Not your product.' });
      const next = Math.max(0, p.stock_qty + Number(delta || 0));
      db.prepare('UPDATE products SET stock_qty = ? WHERE id = ?').run(next, pid);
      logAct(user, 'STOCK_UPDATED', `${p.sku}: ${p.stock_qty} -> ${next}`);
      return sendJson(res, 200, { stock_qty: next });
    }

    if (path.match(/^\/api\/manage\/orders\/\d+\/status$/) && method === 'PATCH') {
      if (!['admin', 'manager'].includes(user.role)) return sendJson(res, 403, { error: 'Forbidden.' });
      const oid = Number(path.split('/')[4]);
      const { status } = await readJson(req);
      db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(String(status), oid);
      logAct(user, 'ORDER_STATUS', `Order #${oid} -> ${status}`);
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 404, { error: 'API route not found.' });
  } catch (err) {
    return sendJson(res, 500, { error: err.message || 'Server error.' });
  }
}

// ============================================================================
// 4. FRONTEND (HTML + CSS + JS) — SERVED DIRECTLY FROM THIS SINGLE FILE
// ============================================================================
const HTML_APP = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>StyleLane — All-in-One Fashion Store &amp; Dashboards</title>
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>
    :root { --obs:#111111; --ivory:#FAF8F5; --sand:#EAE1D3; --gold:#C5A059; --gold-d:#9B7732; }
    * { box-sizing:border-box; margin:0; padding:0; }
    body { font-family:'Plus Jakarta Sans',system-ui,sans-serif; background:var(--ivory); color:var(--obs); line-height:1.45; }
    h1,h2,h3,.serif { font-family:'Playfair Display',Georgia,serif; }
    .strip { background:var(--obs); color:var(--gold); text-align:center; padding:7px 12px; font-size:11px; letter-spacing:.14em; }
    header { position:sticky; top:0; z-index:20; background:#fff; border-bottom:1px solid var(--sand); }
    .nav { max-width:1240px; margin:auto; display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; padding:12px 18px; }
    .brand { display:flex; align-items:center; gap:9px; text-decoration:none; color:var(--obs); font-weight:700; font-size:21px; letter-spacing:.08em; cursor:pointer; }
    .brand b { background:var(--obs); color:var(--gold); padding:3px 10px; border-radius:3px; font-family:'Playfair Display',serif; }
    .brand span { color:var(--gold-d); }
    .nav-links { display:flex; flex-wrap:wrap; gap:6px; align-items:center; }
    button,.btn { cursor:pointer; border:1px solid transparent; border-radius:3px; padding:8px 14px; font-size:12px; font-weight:600; transition:.15s; font-family:inherit; }
    .btn-dark { background:var(--obs); color:#fff; } .btn-dark:hover { background:#2a2a2a; }
    .btn-gold { background:var(--gold); color:var(--obs); } .btn-gold:hover { background:#d8b774; }
    .btn-out { background:#fff; border-color:var(--sand); color:var(--obs); } .btn-out:hover { border-color:var(--obs); }
    .btn-red { background:#dc2626; color:#fff; }
    .container { max-width:1240px; margin:auto; padding:24px 18px 60px; }
    .hero { background:linear-gradient(120deg,#111 0%,#262118 65%,#5e4720 100%); color:#fff; padding:54px 36px; border-radius:6px; margin-bottom:28px; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:20px; }
    .hero h1 { font-size:clamp(28px,4vw,46px); max-width:600px; line-height:1.12; }
    .hero p { color:#e2d9cb; font-size:14px; max-width:520px; margin:12px 0 22px; }
    .kicker { font-size:10px; font-weight:700; letter-spacing:.24em; text-transform:uppercase; color:var(--gold); margin-bottom:8px; }
    .filters { display:flex; flex-wrap:wrap; gap:10px; margin-bottom:22px; align-items:center; }
    input,select,textarea { border:1px solid #d5cab8; border-radius:3px; padding:9px 12px; font-size:13px; background:#fff; font-family:inherit; color:var(--obs); }
    input:focus,select:focus,textarea:focus { outline:2px solid rgba(197,160,89,.35); border-color:var(--gold); }
    .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(235px,1fr)); gap:18px; }
    .card { background:#fff; border:1px solid var(--sand); border-radius:5px; overflow:hidden; display:flex; flex-direction:column; transition:.2s; }
    .card:hover { box-shadow:0 12px 30px -12px rgba(0,0,0,.15); border-color:var(--gold); }
    .card img { width:100%; aspect-ratio:3/4; object-fit:cover; object-position:top; background:#efe9df; }
    .card-body { padding:12px; display:flex; flex-direction:column; gap:5px; flex:1; }
    .price { font-weight:700; font-size:15px; } .mrp { color:#888; text-decoration:line-through; font-size:12px; margin-left:6px; }
    .badge { display:inline-block; padding:2px 8px; border-radius:99px; font-size:10px; font-weight:700; text-transform:uppercase; background:var(--sand); }
    .b-ok { background:#dcfce7; color:#166534; } .b-warn { background:#fef3c7; color:#92400e; } .b-err { background:#fee2e2; color:#991b1b; }
    .panel { background:#fff; border:1px solid var(--sand); border-radius:6px; padding:20px; margin-bottom:20px; }
    .kpis { display:grid; grid-template-columns:repeat(auto-fit,minmax(170px,1fr)); gap:14px; margin-bottom:20px; }
    .kpi { background:#fff; border:1px solid var(--sand); border-radius:5px; padding:16px; }
    .kpi small { text-transform:uppercase; font-size:10px; letter-spacing:.14em; color:#666; font-weight:700; }
    .kpi div { font-family:'Playfair Display',serif; font-size:26px; font-weight:700; margin-top:4px; }
    table { width:100%; border-collapse:collapse; font-size:12px; }
    th,td { padding:10px; text-align:left; border-bottom:1px solid var(--sand); }
    th { background:var(--ivory); text-transform:uppercase; font-size:10px; letter-spacing:.1em; color:#666; }
    .table-wrap { overflow-x:auto; }
    .modal-bg { position:fixed; inset:0; background:rgba(17,17,17,.65); display:flex; align-items:center; justify-content:center; padding:16px; z-index:50; }
    .modal { background:#fff; border:1px solid var(--sand); border-radius:6px; max-width:440px; width:100%; padding:24px; max-height:90vh; overflow-y:auto; }
    .toast { position:fixed; right:18px; bottom:18px; background:var(--obs); color:#fff; border:1px solid var(--gold); padding:11px 16px; border-radius:4px; font-size:13px; z-index:100; }
    .row { display:flex; gap:8px; flex-wrap:wrap; align-items:center; }
    .form-col { display:flex; flex-direction:column; gap:10px; margin-top:12px; }
    .hidden { display:none !important; }
    footer { background:var(--obs); color:#bbb; text-align:center; padding:22px; font-size:12px; }
  </style>
</head>
<body>
  <div class="strip">STYLELANE ALL-IN-ONE · COMPLIMENTARY SHIPPING OVER ₹1,999 · COUPON: WELCOME15 (15% OFF) &amp; GOLD20 (20% OFF)</div>
  <header>
    <div class="nav">
      <a class="brand" onclick="showView('shop')"><b>S</b> STYLE<span>LANE</span></a>
      <div class="nav-links" id="nav-actions"></div>
    </div>
  </header>

  <main class="container" id="app"></main>
  <footer>StyleLane Single-File Full-Stack Platform · Connected Frontend + Node.js Backend + SQLite Database</footer>
  <div id="modal-root"></div>
  <div id="toast-root"></div>

<script>
const state = { user:null, view:'shop', products:[], cart:{items:[],count:0,total:0}, orders:[], gender:'', q:'', sort:'newest', coupon:'' };
const money = n => '₹' + Number(n || 0).toLocaleString('en-IN');

function toast(msg, err=false) {
  const el = document.createElement('div');
  el.className = 'toast';
  if (err) el.style.borderColor = '#ef4444';
  el.textContent = msg;
  document.getElementById('toast-root').appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

async function api(path, opts={}) {
  const r = await fetch('/api' + path, {
    method: opts.method || 'GET',
    headers: opts.body ? { 'Content-Type':'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: 'include'
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Request failed');
  return d;
}

function renderNav() {
  const el = document.getElementById('nav-actions');
  const u = state.user;
  let html = \`
    <button class="btn-out" onclick="setGender('')">All</button>
    <button class="btn-out" onclick="setGender('men')">Men</button>
    <button class="btn-out" onclick="setGender('women')">Women</button>
    <button class="btn-out" onclick="showView('cart')">Bag (\${state.cart.count || 0})</button>\`;
  if (!u) {
    html += \`<button class="btn-dark" onclick="openAuth('login')">Sign In</button>
             <button class="btn-gold" onclick="openAuth('register')">Register</button>\`;
  } else {
    if (['admin','manager','vendor'].includes(u.role)) {
      html += \`<button class="btn-gold" onclick="showView('dashboard')">\${u.role.toUpperCase()} Dashboard</button>\`;
    }
    html += \`<button class="btn-out" onclick="showView('orders')">Orders</button>
             <button class="btn-dark" onclick="doLogout()">Logout (\${u.name.split(' ')[0]})</button>\`;
  }
  el.innerHTML = html;
}

async function loadMe() {
  const d = await api('/auth/me');
  state.user = d.user;
  if (state.user) {
    state.cart = await api('/cart' + (state.coupon ? '?coupon=' + encodeURIComponent(state.coupon) : ''));
  } else {
    state.cart = { items:[], count:0, total:0 };
  }
  renderNav();
}

async function loadProducts() {
  const qs = new URLSearchParams();
  if (state.q) qs.set('q', state.q);
  if (state.gender) qs.set('gender', state.gender);
  qs.set('sort', state.sort);
  const d = await api('/products?' + qs);
  state.products = d.products || [];
}

function setGender(g) { state.gender = g; state.view = 'shop'; render(); }

async function showView(v) {
  state.view = v;
  if (v === 'cart' && state.user) state.cart = await api('/cart' + (state.coupon ? '?coupon=' + encodeURIComponent(state.coupon) : ''));
  if (v === 'orders' && state.user) state.orders = (await api('/orders')).orders || [];
  render();
}

async function render() {
  renderNav();
  const app = document.getElementById('app');

  if (state.view === 'shop') {
    await loadProducts();
    app.innerHTML = \`
      <section class="hero">
        <div>
          <div class="kicker">Autumn / Winter Atelier 2026</div>
          <h1>Luxury Fashion Connected End-to-End</h1>
          <p>Browse live products pulled directly from SQLite, add to bag with real stock checks, and manage operations across Admin, Manager, Vendor, and Customer roles.</p>
          <div class="row">
            <button class="btn-gold" onclick="setGender('women')">Shop Women</button>
            <button class="btn-out" onclick="setGender('men')">Shop Men</button>
          </div>
        </div>
      </section>
      <div class="filters">
        <input style="flex:1;min-width:200px" placeholder="Search sarees, suits, watches…" value="\${state.q.replace(/"/g,'&quot;')}" oninput="state.q=this.value" onkeydown="if(event.key==='Enter')render()" />
        <select onchange="state.gender=this.value;render()">
          <option value="">All Genders</option>
          <option value="men" \${state.gender==='men'?'selected':''}>Men</option>
          <option value="women" \${state.gender==='women'?'selected':''}>Women</option>
          <option value="kids" \${state.gender==='kids'?'selected':''}>Kids</option>
          <option value="unisex" \${state.gender==='unisex'?'selected':''}>Unisex</option>
        </select>
        <select onchange="state.sort=this.value;render()">
          <option value="newest" \${state.sort==='newest'?'selected':''}>Newest</option>
          <option value="price_asc" \${state.sort==='price_asc'?'selected':''}>Price: Low → High</option>
          <option value="price_desc" \${state.sort==='price_desc'?'selected':''}>Price: High → Low</option>
        </select>
        <button class="btn-dark" onclick="render()">Search</button>
      </div>
      <div class="grid">
        \${state.products.map(p => \`
          <div class="card">
            <img src="\${p.image_url}" alt="\${p.name}" onerror="this.style.display='none'" />
            <div class="card-body">
              <small style="color:var(--gold-d);font-weight:700;letter-spacing:.1em;text-transform:uppercase">\${p.brand}</small>
              <strong style="font-size:14px">\${p.name}</strong>
              <small style="color:#666">\${p.category} · \${p.gender} · Stock: \${p.stock_qty}</small>
              <div style="margin:6px 0"><span class="price">\${money(p.selling_price)}</span><span class="mrp">\${money(p.original_price)}</span></div>
              <div class="row" style="margin-top:auto">
                <button class="btn-dark" style="flex:1" \${p.stock_qty<=0?'disabled':''} onclick="addToCart(\${p.id})">\${p.stock_qty>0?'Add to Bag':'Out of Stock'}</button>
                <button class="btn-out" onclick="toggleWish(\${p.id})">♡</button>
              </div>
            </div>
          </div>\`).join('') || '<div class="panel">No matching products found.</div>'}
      </div>\`;
    return;
  }

  if (state.view === 'cart') {
    if (!state.user) { app.innerHTML = '<div class="panel" style="text-align:center;padding:48px"><h2>Your Shopping Bag</h2><p style="margin:10px 0 18px;color:#666">Please sign in to view your bag and place orders.</p><button class="btn-gold" onclick="openAuth(\\'login\\')">Sign In</button></div>'; return; }
    const c = state.cart;
    app.innerHTML = \`
      <h1 style="margin-bottom:16px">Shopping Bag &amp; Checkout</h1>
      \${!c.items.length ? '<div class="panel">Your bag is empty. <button class="btn-gold" onclick="showView(\\'shop\\')">Shop Now</button></div>' : \`
      <div class="panel table-wrap">
        <table>
          <thead><tr><th>Product</th><th>Price</th><th>Qty</th><th>Total</th><th></th></tr></thead>
          <tbody>\${c.items.map(i => \`<tr><td><b>\${i.name}</b></td><td>\${money(i.selling_price)}</td><td>\${i.quantity}</td><td><b>\${money(i.selling_price*i.quantity)}</b></td><td><button class="btn-out" onclick="rmCart(\${i.cart_id})">Remove</button></td></tr>\`).join('')}</tbody>
        </table>
      </div>
      <div class="panel">
        <div class="row" style="margin-bottom:14px">
          <input id="coup-in" placeholder="Coupon (WELCOME15 / GOLD20)" value="\${state.coupon}" />
          <button class="btn-out" onclick="applyCoupon()">Apply Coupon</button>
        </div>
        <p>Subtotal: <b>\${money(c.subtotal)}</b> · Discount: <b style="color:#166534">−\${money(c.discount)}</b> · Delivery: <b>\${c.delivery===0?'FREE':money(c.delivery)}</b> · GST (12%): <b>\${money(c.tax)}</b></p>
        <h2 style="margin:10px 0 14px">Total Payable: \${money(c.total)}</h2>
        <div class="form-col" style="max-width:460px">
          <input id="ship-addr" placeholder="Full delivery address (street, city, state, pincode)" />
          <select id="pay-method">
            <option value="cod">Cash on Delivery</option>
            <option value="upi">UPI (Test Mode — No card stored)</option>
            <option value="card">Card / Net Banking (Test Mode)</option>
          </select>
          <button class="btn-gold" onclick="placeOrder()">Place Order · \${money(c.total)}</button>
        </div>
      </div>\`}\`;
    return;
  }

  if (state.view === 'orders') {
    if (!state.user) return openAuth('login');
    app.innerHTML = \`
      <h1 style="margin-bottom:16px">My Orders</h1>
      \${!state.orders.length ? '<div class="panel">No orders yet.</div>' : state.orders.map(o => \`
        <div class="panel">
          <div class="row" style="justify-content:space-between;margin-bottom:10px">
            <span><b>\${o.order_number}</b> · \${o.created_at}</span>
            <span><span class="badge \${o.status==='Cancelled'?'b-err':'b-ok'}">\${o.status}</span> <b style="margin-left:8px">\${money(o.total)}</b></span>
          </div>
          <p style="font-size:12px;color:#555">\${o.items.map(i => \`\${i.quantity}× \${i.product_name}\`).join(', ')} · Pay: \${o.payment_method.toUpperCase()} · Addr: \${o.shipping_address}</p>
          \${['Pending','Confirmed'].includes(o.status) ? \`<button class="btn-red" style="margin-top:10px" onclick="cancelOrd(\${o.id})">Cancel Order (Restore Stock)</button>\` : ''}
        </div>\`).join('')}\`;
    return;
  }

  if (state.view === 'dashboard') {
    const d = await api('/dashboard');
    if (d.role === 'vendor') {
      app.innerHTML = \`
        <div class="row" style="justify-content:space-between;margin-bottom:16px">
          <h1>Vendor Studio</h1>
          <button class="btn-gold" onclick="openAddProduct()">+ Add Product (Pending Admin Approval)</button>
        </div>
        <div class="panel table-wrap">
          <h3>My Products (\${d.products.length})</h3>
          <table><thead><tr><th>SKU</th><th>Name</th><th>Price</th><th>Stock</th><th>Approval</th><th>Adjust</th></tr></thead>
          <tbody>\${d.products.map(p => \`<tr><td>\${p.sku}</td><td>\${p.name}</td><td>\${money(p.selling_price)}</td><td><b>\${p.stock_qty}</b></td><td><span class="badge \${p.approval_status==='approved'?'b-ok':'b-warn'}">\${p.approval_status}</span></td><td><button class="btn-out" onclick="adjStock(\${p.id},5)">+5</button> <button class="btn-out" onclick="adjStock(\${p.id},-1)">-1</button></td></tr>\`).join('')}</tbody></table>
        </div>\`;
      return;
    }
    app.innerHTML = \`
      <div class="row" style="justify-content:space-between;margin-bottom:16px">
        <h1>\${d.role.toUpperCase()} Dashboard</h1>
        \${d.role==='admin' ? '<button class="btn-gold" onclick="openAddProduct()">+ Add Product</button>' : ''}
      </div>
      <div class="kpis">
        <div class="kpi"><small>Revenue</small><div>\${money(d.kpis.revenue)}</div></div>
        <div class="kpi"><small>Products</small><div>\${d.kpis.products}</div></div>
        <div class="kpi"><small>Orders</small><div>\${d.kpis.orders}</div></div>
        <div class="kpi"><small>Pending Approvals</small><div>\${d.kpis.pending}</div></div>
      </div>
      <div class="panel table-wrap">
        <h3>Products &amp; Inventory</h3>
        <table><thead><tr><th>SKU</th><th>Name</th><th>Vendor</th><th>Price</th><th>Stock</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>\${d.products.map(p => \`<tr>
          <td>\${p.sku}</td><td><b>\${p.name}</b></td><td>\${p.vendor_name}</td><td>\${money(p.selling_price)}</td>
          <td><b>\${p.stock_qty}</b></td><td><span class="badge \${p.approval_status==='approved'?'b-ok':p.approval_status==='pending'?'b-warn':'b-err'}">\${p.approval_status}</span></td>
          <td class="row">
            <button class="btn-out" onclick="adjStock(\${p.id},5)">+5</button>
            <button class="btn-out" onclick="adjStock(\${p.id},-1)">-1</button>
            \${d.role==='admin' && p.approval_status==='pending' ? \`<button class="btn-gold" onclick="approveProd(\${p.id},'approved')">Approve</button><button class="btn-red" onclick="approveProd(\${p.id},'rejected')">Reject</button>\` : ''}
          </td></tr>\`).join('')}</tbody></table>
      </div>
      <div class="panel table-wrap">
        <h3>Orders</h3>
        <table><thead><tr><th>Order</th><th>Customer</th><th>Total</th><th>Status</th><th>Update</th></tr></thead>
        <tbody>\${d.orders.map(o => \`<tr><td><b>\${o.order_number}</b></td><td>\${o.customer_name}</td><td>\${money(o.total)}</td><td><span class="badge">\${o.status}</span></td>
          <td><select onchange="updOrd(\${o.id},this.value)">\${['Pending','Confirmed','Processing','Packed','Shipped','Delivered','Cancelled'].map(s => \`<option \${o.status===s?'selected':''}>\${s}</option>\`).join('')}</select></td></tr>\`).join('') || '<tr><td colspan="5">No orders yet.</td></tr>'}</tbody></table>
      </div>
      \${d.role==='admin' ? \`<div class="panel table-wrap"><h3>Activity Logs</h3><table><thead><tr><th>Actor</th><th>Role</th><th>Action</th><th>Details</th></tr></thead><tbody>\${d.logs.map(l => \`<tr><td>\${l.actor}</td><td>\${l.role}</td><td><b>\${l.action}</b></td><td>\${l.details}</td></tr>\`).join('')}</tbody></table></div>\` : ''}\`;
  }
}

async function addToCart(pid) {
  if (!state.user) return openAuth('login');
  try { state.cart = await api('/cart', { method:'POST', body:{ product_id:pid, quantity:1 } }); renderNav(); toast('Added to bag!'); }
  catch (e) { toast(e.message, true); }
}
async function rmCart(id) { state.cart = await api('/cart/' + id, { method:'DELETE' }); render(); }
async function toggleWish(pid) {
  if (!state.user) return openAuth('login');
  const d = await api('/wishlist', { method:'POST', body:{ product_id:pid } });
  toast(d.saved ? 'Saved to wishlist' : 'Removed from wishlist');
}
async function applyCoupon() {
  state.coupon = document.getElementById('coup-in').value.trim();
  state.cart = await api('/cart?coupon=' + encodeURIComponent(state.coupon));
  toast(state.cart.appliedCoupon ? 'Coupon applied!' : 'Coupon not eligible');
  render();
}
async function placeOrder() {
  try {
    const d = await api('/orders', { method:'POST', body:{ shipping_address:document.getElementById('ship-addr').value, payment_method:document.getElementById('pay-method').value, coupon_code:state.coupon } });
    toast('Order confirmed: ' + d.order_number);
    state.coupon = '';
    await loadMe();
    await showView('orders');
  } catch (e) { toast(e.message, true); }
}
async function cancelOrd(id) {
  try { await api('/orders/' + id + '/cancel', { method:'POST' }); toast('Order cancelled & stock restored'); showView('orders'); }
  catch (e) { toast(e.message, true); }
}
async function adjStock(id, delta) {
  try { await api('/manage/products/' + id + '/stock', { method:'PATCH', body:{ delta } }); toast('Stock updated'); render(); }
  catch (e) { toast(e.message, true); }
}
async function approveProd(id, status) {
  try { await api('/manage/products/' + id + '/approve', { method:'PATCH', body:{ status } }); toast('Product ' + status); render(); }
  catch (e) { toast(e.message, true); }
}
async function updOrd(id, status) {
  try { await api('/manage/orders/' + id + '/status', { method:'PATCH', body:{ status } }); toast('Order updated'); render(); }
  catch (e) { toast(e.message, true); }
}
async function doLogout() {
  await api('/auth/logout', { method:'POST' });
  state.user = null; state.cart = { items:[], count:0 }; state.view = 'shop'; toast('Signed out'); render();
}

function openAuth(mode) {
  document.getElementById('modal-root').innerHTML = \`
    <div class="modal-bg" onclick="if(event.target===this)this.remove()">
      <div class="modal">
        <h2>\${mode==='login'?'Sign In':'Create Customer Account'}</h2>
        <div class="form-col">
          \${mode==='register' ? '<input id="a-name" placeholder="Full Name" />' : ''}
          <input id="a-email" type="email" placeholder="Email Address" />
          <input id="a-pw" type="password" placeholder="Password" />
          <button class="btn-gold" onclick="submitAuth('\${mode}')">\${mode==='login'?'Sign In':'Register'}</button>
          \${mode==='login' ? \`<div class="row" style="margin-top:6px">
            <button class="btn-out" onclick="fillDemo('admin@stylelane.com','Admin@123')">Admin</button>
            <button class="btn-out" onclick="fillDemo('manager@stylelane.com','Manager@123')">Manager</button>
            <button class="btn-out" onclick="fillDemo('vendor@stylelane.com','Vendor@123')">Vendor</button>
            <button class="btn-out" onclick="fillDemo('customer@stylelane.com','Customer@123')">Customer</button>
          </div>\` : ''}
        </div>
      </div>
    </div>\`;
}
function fillDemo(e, p) { document.getElementById('a-email').value = e; document.getElementById('a-pw').value = p; }
async function submitAuth(mode) {
  try {
    const body = { email:document.getElementById('a-email').value, password:document.getElementById('a-pw').value };
    if (mode === 'register') body.name = document.getElementById('a-name').value;
    const d = await api('/auth/' + mode, { method:'POST', body });
    state.user = d.user;
    document.getElementById('modal-root').innerHTML = '';
    await loadMe();
    toast('Welcome, ' + d.user.name + '!');
    state.view = ['admin','manager','vendor'].includes(d.user.role) ? 'dashboard' : 'shop';
    render();
  } catch (e) { toast(e.message, true); }
}

function openAddProduct() {
  document.getElementById('modal-root').innerHTML = \`
    <div class="modal-bg" onclick="if(event.target===this)this.remove()">
      <div class="modal">
        <h2>Add Product</h2>
        <div class="form-col">
          <input id="p-name" placeholder="Product Name" />
          <input id="p-sku" placeholder="SKU (e.g. SL-NEW-101)" />
          <input id="p-brand" placeholder="Brand" />
          <select id="p-gender"><option value="women">Women</option><option value="men">Men</option><option value="kids">Kids</option><option value="unisex">Unisex</option></select>
          <input id="p-cat" placeholder="Category (e.g. Dresses)" />
          <input id="p-price" type="number" placeholder="Selling Price ₹" />
          <input id="p-stock" type="number" placeholder="Initial Stock Qty" value="10" />
          <input id="p-img" placeholder="Image URL (optional)" />
          <button class="btn-gold" onclick="submitProduct()">Save Product</button>
        </div>
      </div>
    </div>\`;
}
async function submitProduct() {
  try {
    await api('/manage/products', { method:'POST', body:{
      name:document.getElementById('p-name').value, sku:document.getElementById('p-sku').value,
      brand:document.getElementById('p-brand').value, gender:document.getElementById('p-gender').value,
      category:document.getElementById('p-cat').value, selling_price:Number(document.getElementById('p-price').value),
      original_price:Number(document.getElementById('p-price').value)*1.3, stock_qty:Number(document.getElementById('p-stock').value),
      image_url:document.getElementById('p-img').value
    }});
    document.getElementById('modal-root').innerHTML = '';
    toast('Product saved!');
    render();
  } catch (e) { toast(e.message, true); }
}

(async () => { await loadMe(); await render(); })();
</script>
</body>
</html>`;

// ============================================================================
// 5. START UNIFIED HTTP SERVER
// ============================================================================
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/')) return handleApi(req, res, url);
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(HTML_APP);
});

server.listen(PORT, () => {
  console.log(`StyleLane All-in-One (Frontend + Backend + SQLite) running on http://localhost:${PORT}`);
  console.log(`Database file: ${DB_PATH}`);
});
