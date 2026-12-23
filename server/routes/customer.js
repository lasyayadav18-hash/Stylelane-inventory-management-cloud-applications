import crypto from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import { db, withTransaction, getAllSettings, logActivity, createNotification, recalculateProductRating } from '../db.js';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { generateOrderNumber, generateTrackingNumber, roundMoney } from '../utils/security.js';
import { hydrateProducts } from '../services/productQuery.js';
import { sendOrderConfirmationEmail } from '../services/email.js';

const router = express.Router();
router.use(requireAuth);

function computeTotals(subtotal, couponCode = '') {
  const { map } = getAllSettings();
  const taxRate = Number(map.tax_rate_percent || 12);
  const freeThreshold = Number(map.shipping_free_threshold || 1999);
  const standardShipping = Number(map.shipping_standard_charge || 149);

  let discount = 0;
  let appliedCoupon = null;
  let couponError = '';

  if (couponCode && String(couponCode).trim()) {
    const code = String(couponCode).trim().toUpperCase();
    const coupon = db.prepare('SELECT * FROM coupons WHERE upper(code) = ? AND is_active = 1').get(code);
    const today = new Date().toISOString().slice(0, 10);
    if (!coupon) {
      couponError = 'Invalid or inactive coupon code.';
    } else if (coupon.valid_from && coupon.valid_from > today) {
      couponError = 'This coupon is not active yet.';
    } else if (coupon.valid_until && coupon.valid_until < today) {
      couponError = 'This coupon has expired.';
    } else if (coupon.usage_limit && coupon.used_count >= coupon.usage_limit) {
      couponError = 'This coupon has reached its usage limit.';
    } else if (subtotal < Number(coupon.min_order_amount || 0)) {
      couponError = `Minimum order of ₹${Number(coupon.min_order_amount).toLocaleString('en-IN')} required for ${coupon.code}.`;
    } else {
      if (coupon.discount_type === 'percent') {
        discount = subtotal * (Number(coupon.discount_value) / 100);
        if (coupon.max_discount) discount = Math.min(discount, Number(coupon.max_discount));
      } else {
        discount = Math.min(subtotal, Number(coupon.discount_value));
      }
      discount = roundMoney(discount);
      appliedCoupon = coupon;
    }
  }

  const afterDiscount = Math.max(0, roundMoney(subtotal - discount));
  const deliveryCharge = subtotal === 0 ? 0 : afterDiscount >= freeThreshold ? 0 : standardShipping;
  const taxAmount = roundMoney(afterDiscount * (taxRate / 100));
  const totalAmount = roundMoney(afterDiscount + deliveryCharge + taxAmount);

  return {
    subtotal: roundMoney(subtotal),
    discountAmount: discount,
    couponCode: appliedCoupon ? appliedCoupon.code : '',
    couponError,
    appliedCoupon,
    deliveryCharge,
    taxRatePercent: taxRate,
    taxAmount,
    totalAmount,
    freeShippingThreshold: freeThreshold,
  };
}

function getCartSnapshot(userId, couponCode = '') {
  const rows = db.prepare(`
    SELECT ci.id as cart_item_id, ci.quantity, ci.product_id, ci.variant_id,
           p.name, p.slug, p.sku, p.brand, p.selling_price, p.original_price, p.discount_percent,
           p.vendor_id, v.store_name as vendor_name, v.commission_rate,
           pv.size, pv.color, pv.color_hex, pv.stock_qty, pv.price_adjustment,
           (SELECT url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.is_primary DESC, pi.sort_order ASC LIMIT 1) as image_url
    FROM cart_items ci
    JOIN products p ON p.id = ci.product_id
    JOIN product_variants pv ON pv.id = ci.variant_id
    JOIN vendors v ON v.id = p.vendor_id
    WHERE ci.user_id = ?
    ORDER BY ci.created_at DESC
  `).all(userId);

  const items = rows.map((r) => {
    const unitPrice = roundMoney(Number(r.selling_price) + Number(r.price_adjustment || 0));
    return {
      ...r,
      unit_price: unitPrice,
      line_total: roundMoney(unitPrice * Number(r.quantity)),
      in_stock: Number(r.stock_qty) >= Number(r.quantity),
    };
  });

  const subtotal = items.reduce((s, i) => s + i.line_total, 0);
  const summary = computeTotals(subtotal, couponCode);
  return { items, itemCount: items.reduce((s, i) => s + i.quantity, 0), summary };
}

// ===================== CART =====================
router.get('/cart', (req, res) => {
  const couponCode = String(req.query.coupon || '');
  return res.json(getCartSnapshot(req.user.id, couponCode));
});

router.post('/cart', (req, res) => {
  const schema = z.object({
    product_id: z.coerce.number().int().positive(),
    variant_id: z.coerce.number().int().positive(),
    quantity: z.coerce.number().int().min(1).max(20).default(1),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid cart item payload.' });

  const { product_id, variant_id, quantity } = parsed.data;
  const variant = db.prepare(`
    SELECT pv.*, p.approval_status, p.status, p.name
    FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    WHERE pv.id = ? AND pv.product_id = ?
  `).get(variant_id, product_id);

  if (!variant || variant.approval_status !== 'approved' || variant.status !== 'active') {
    return res.status(404).json({ error: 'Product variant is not available.' });
  }
  const existing = db.prepare('SELECT id, quantity FROM cart_items WHERE user_id = ? AND variant_id = ?').get(req.user.id, variant_id);
  const newQty = (existing ? existing.quantity : 0) + quantity;
  if (newQty > variant.stock_qty) {
    return res.status(400).json({
      error: variant.stock_qty <= 0
        ? 'This item is currently out of stock.'
        : `Only ${variant.stock_qty} unit(s) available in stock.`,
    });
  }

  if (existing) {
    db.prepare("UPDATE cart_items SET quantity = ?, updated_at = datetime('now') WHERE id = ?").run(newQty, existing.id);
  } else {
    db.prepare('INSERT INTO cart_items (user_id, product_id, variant_id, quantity) VALUES (?, ?, ?, ?)').run(req.user.id, product_id, variant_id, quantity);
  }
  return res.status(201).json({ message: `Added ${variant.name} to your bag.`, ...getCartSnapshot(req.user.id) });
});

router.put('/cart/:id', (req, res) => {
  const id = Number(req.params.id);
  const rawQty = Number(req.body?.quantity);
  if (!Number.isInteger(rawQty) || rawQty < 1) {
    return res.status(400).json({ error: 'Quantity must be a whole number of at least 1.' });
  }
  const item = db.prepare(`
    SELECT ci.id, pv.stock_qty FROM cart_items ci
    JOIN product_variants pv ON pv.id = ci.variant_id
    WHERE ci.id = ? AND ci.user_id = ?
  `).get(id, req.user.id);
  if (!item) return res.status(404).json({ error: 'Cart item not found.' });
  if (rawQty > item.stock_qty) {
    return res.status(400).json({ error: `Only ${item.stock_qty} unit(s) available in stock.` });
  }
  if (rawQty > 20) {
    return res.status(400).json({ error: 'Maximum 20 units per item allowed per order.' });
  }
  db.prepare("UPDATE cart_items SET quantity = ?, updated_at = datetime('now') WHERE id = ?").run(rawQty, id);
  return res.json(getCartSnapshot(req.user.id, String(req.body?.coupon || '')));
});

router.delete('/cart/:id', (req, res) => {
  const id = Number(req.params.id);
  db.prepare('DELETE FROM cart_items WHERE id = ? AND user_id = ?').run(id, req.user.id);
  return res.json(getCartSnapshot(req.user.id, String(req.query.coupon || '')));
});

router.delete('/cart', (req, res) => {
  db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);
  return res.json(getCartSnapshot(req.user.id));
});

// ===================== COUPON VALIDATE =====================
router.post('/coupons/validate', (req, res) => {
  const code = String(req.body?.code || '').trim();
  const snapshot = getCartSnapshot(req.user.id, code);
  if (snapshot.summary.couponError) {
    return res.status(400).json({ error: snapshot.summary.couponError, summary: snapshot.summary });
  }
  return res.json({ message: `Coupon ${snapshot.summary.couponCode} applied!`, summary: snapshot.summary });
});

// ===================== WISHLIST =====================
router.get('/wishlist', (req, res) => {
  const rows = db.prepare(`
    SELECT p.*,
           c.name as category_name, c.slug as category_slug,
           sc.name as subcategory_name, sc.slug as subcategory_slug,
           v.store_name as vendor_name, v.slug as vendor_slug
    FROM wishlist_items wi
    JOIN products p ON p.id = wi.product_id
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN categories sc ON sc.id = p.subcategory_id
    JOIN vendors v ON v.id = p.vendor_id
    WHERE wi.user_id = ?
    ORDER BY wi.created_at DESC
  `).all(req.user.id);
  return res.json({ items: hydrateProducts(rows) });
});

router.post('/wishlist', (req, res) => {
  const productId = Number(req.body?.product_id);
  if (!productId) return res.status(400).json({ error: 'product_id is required.' });
  const existing = db.prepare('SELECT id FROM wishlist_items WHERE user_id = ? AND product_id = ?').get(req.user.id, productId);
  if (existing) {
    db.prepare('DELETE FROM wishlist_items WHERE id = ?').run(existing.id);
    return res.json({ saved: false, message: 'Removed from wishlist.' });
  }
  db.prepare('INSERT INTO wishlist_items (user_id, product_id) VALUES (?, ?)').run(req.user.id, productId);
  return res.status(201).json({ saved: true, message: 'Saved to wishlist.' });
});

router.delete('/wishlist/:productId', (req, res) => {
  db.prepare('DELETE FROM wishlist_items WHERE user_id = ? AND product_id = ?').run(req.user.id, Number(req.params.productId));
  return res.json({ message: 'Removed from wishlist.' });
});

// ===================== ADDRESSES =====================
router.get('/addresses', (req, res) => {
  const addresses = db.prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC').all(req.user.id);
  return res.json({ addresses });
});

const addressSchema = z.object({
  label: z.string().trim().min(1).max(40).default('Home'),
  full_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(6).max(30),
  line1: z.string().trim().min(3).max(200),
  line2: z.string().trim().max(200).optional().default(''),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postal_code: z.string().trim().min(4).max(15),
  country: z.string().trim().default('India'),
  is_default: z.boolean().optional().default(false),
});

router.post('/addresses', (req, res) => {
  const parsed = addressSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid address.' });
  const d = parsed.data;
  const count = db.prepare('SELECT COUNT(*) as cnt FROM addresses WHERE user_id = ?').get(req.user.id).cnt;
  const makeDefault = d.is_default || count === 0 ? 1 : 0;
  if (makeDefault) db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user.id);
  const info = db.prepare(`
    INSERT INTO addresses (user_id, label, full_name, phone, line1, line2, city, state, postal_code, country, is_default)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(req.user.id, d.label, d.full_name, d.phone, d.line1, d.line2 || '', d.city, d.state, d.postal_code, d.country, makeDefault);
  const address = db.prepare('SELECT * FROM addresses WHERE id = ?').get(Number(info.lastInsertRowid));
  return res.status(201).json({ address, message: 'Address saved.' });
});

router.put('/addresses/:id', (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM addresses WHERE id = ? AND user_id = ?').get(id, req.user.id);
  if (!existing) return res.status(404).json({ error: 'Address not found.' });
  const parsed = addressSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid address.' });
  const d = parsed.data;
  if (d.is_default) db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user.id);
  db.prepare(`
    UPDATE addresses SET label = ?, full_name = ?, phone = ?, line1 = ?, line2 = ?, city = ?, state = ?, postal_code = ?, country = ?, is_default = ?
    WHERE id = ? AND user_id = ?
  `).run(d.label, d.full_name, d.phone, d.line1, d.line2 || '', d.city, d.state, d.postal_code, d.country, d.is_default ? 1 : 0, id, req.user.id);
  const address = db.prepare('SELECT * FROM addresses WHERE id = ?').get(id);
  return res.json({ address, message: 'Address updated.' });
});

router.delete('/addresses/:id', (req, res) => {
  db.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?').run(Number(req.params.id), req.user.id);
  return res.json({ message: 'Address deleted.' });
});

// ===================== PAYMENTS (Razorpay-ready + Safe Test Gateway) =====================
router.post('/payments/create-order', async (req, res) => {
  const couponCode = String(req.body?.coupon_code || '');
  const snapshot = getCartSnapshot(req.user.id, couponCode);
  if (snapshot.items.length === 0) {
    return res.status(400).json({ error: 'Your shopping bag is empty.' });
  }
  const amountPaise = Math.round(snapshot.summary.totalAmount * 100);

  if (config.razorpayEnabled) {
    try {
      const auth = Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString('base64');
      const r = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: `SL-${Date.now()}`,
        }),
      });
      if (!r.ok) throw new Error('Razorpay API rejected order creation');
      const rzOrder = await r.json();
      return res.json({
        gateway: 'razorpay',
        keyId: config.razorpayKeyId,
        gatewayOrderId: rzOrder.id,
        amount: snapshot.summary.totalAmount,
        amountPaise,
        currency: 'INR',
      });
    } catch (err) {
      return res.status(502).json({ error: 'Failed to initialize Razorpay gateway.', detail: err.message });
    }
  }

  // Safe test gateway mode (never accepts/stores card numbers or CVV)
  return res.json({
    gateway: 'stylelane_demo',
    keyId: 'sl_test_mode',
    gatewayOrderId: `order_SL_${crypto.randomBytes(6).toString('hex')}`,
    amount: snapshot.summary.totalAmount,
    amountPaise,
    currency: 'INR',
    note: 'Razorpay test gateway active (no real card charged, no card credentials stored).',
  });
});

// ===================== ORDERS =====================
const placeOrderSchema = z.object({
  address_id: z.coerce.number().int().positive(),
  payment_method: z.enum(['upi', 'debit_card', 'credit_card', 'net_banking', 'cod']),
  coupon_code: z.string().optional().default(''),
  notes: z.string().max(400).optional().default(''),
  payment_reference: z.object({
    gateway: z.string().optional(),
    gateway_order_id: z.string().optional(),
    gateway_payment_id: z.string().optional(),
    razorpay_signature: z.string().optional(),
    method_label: z.string().optional(), // e.g., "UPI (name@upi)" or "VISA •••• 4242" — NEVER raw card/CVV!
  }).optional(),
});

router.post('/orders', (req, res) => {
  const parsed = placeOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid checkout details.' });
  }
  const { address_id, payment_method, coupon_code, notes, payment_reference } = parsed.data;

  const address = db.prepare('SELECT * FROM addresses WHERE id = ? AND user_id = ?').get(address_id, req.user.id);
  if (!address) {
    return res.status(400).json({ error: 'Please select a valid delivery address.' });
  }

  // If Razorpay real mode is enabled and non-COD, verify HMAC signature
  if (payment_method !== 'cod' && config.razorpayEnabled && payment_reference?.gateway === 'razorpay') {
    const body = `${payment_reference.gateway_order_id}|${payment_reference.gateway_payment_id}`;
    const expected = crypto.createHmac('sha256', config.razorpayKeySecret).update(body).digest('hex');
    if (!payment_reference.razorpay_signature || expected !== payment_reference.razorpay_signature) {
      return res.status(400).json({ error: 'Payment signature verification failed.' });
    }
  }

  try {
    const result = withTransaction(() => {
      const snapshot = getCartSnapshot(req.user.id, coupon_code);
      if (snapshot.items.length === 0) {
        const e = new Error('Your shopping bag is empty.');
        e.status = 400;
        throw e;
      }

      // Strictly re-validate stock inside IMMEDIATE transaction to prevent overselling
      for (const item of snapshot.items) {
        const liveVar = db.prepare('SELECT stock_qty, size, color FROM product_variants WHERE id = ?').get(item.variant_id);
        if (!liveVar || liveVar.stock_qty < item.quantity) {
          const e = new Error(
            `Insufficient stock for "${item.name}" (${item.color} / ${item.size}). Available: ${liveVar?.stock_qty ?? 0}.`
          );
          e.status = 409;
          throw e;
        }
      }

      const summary = snapshot.summary;
      if (coupon_code && summary.couponError) {
        const e = new Error(summary.couponError);
        e.status = 400;
        throw e;
      }

      const orderNumber = generateOrderNumber();
      const trackingNumber = generateTrackingNumber();
      const estDate = new Date();
      estDate.setDate(estDate.getDate() + 5);
      const isCod = payment_method === 'cod';
      const initialOrderStatus = isCod ? 'Pending' : 'Confirmed';
      const initialPayStatus = isCod ? 'pending' : 'paid';

      const orderInfo = db.prepare(`
        INSERT INTO orders (
          order_number, customer_id, shipping_address_json, payment_method, payment_status,
          order_status, subtotal, discount_amount, coupon_code, delivery_charge, tax_amount,
          total_amount, tracking_number, estimated_delivery, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        orderNumber,
        req.user.id,
        JSON.stringify({
          label: address.label,
          full_name: address.full_name,
          phone: address.phone,
          line1: address.line1,
          line2: address.line2,
          city: address.city,
          state: address.state,
          postal_code: address.postal_code,
          country: address.country,
        }),
        payment_method,
        initialPayStatus,
        initialOrderStatus,
        summary.subtotal,
        summary.discountAmount,
        summary.couponCode,
        summary.deliveryCharge,
        summary.taxAmount,
        summary.totalAmount,
        trackingNumber,
        estDate.toISOString().slice(0, 10),
        notes || ''
      );
      const orderId = Number(orderInfo.lastInsertRowid);

      const notifiedVendors = new Set();
      for (const item of snapshot.items) {
        const commRate = Number(item.commission_rate || 12);
        const commAmt = roundMoney(item.line_total * (commRate / 100));
        const vendorEarning = roundMoney(item.line_total - commAmt);

        db.prepare(`
          INSERT INTO order_items (
            order_id, product_id, variant_id, vendor_id, product_name, sku, image_url,
            size, color, quantity, unit_price, total_price, commission_rate,
            commission_amount, vendor_earning, item_status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          orderId, item.product_id, item.variant_id, item.vendor_id, item.name, item.sku,
          item.image_url || '', item.size, item.color, item.quantity, item.unit_price,
          item.line_total, commRate, commAmt, vendorEarning, initialOrderStatus
        );

        // Atomic stock reduction
        const prev = db.prepare('SELECT stock_qty FROM product_variants WHERE id = ?').get(item.variant_id).stock_qty;
        const nextQty = prev - item.quantity;
        db.prepare('UPDATE product_variants SET stock_qty = ? WHERE id = ?').run(nextQty, item.variant_id);

        db.prepare(`
          INSERT INTO inventory_movements (product_id, variant_id, vendor_id, user_id, type, quantity_change, previous_qty, new_qty, reference_type, reference_id, note)
          VALUES (?, ?, ?, ?, 'order_deduct', ?, ?, ?, 'order', ?, ?)
        `).run(item.product_id, item.variant_id, item.vendor_id, req.user.id, -item.quantity, prev, nextQty, orderNumber, `Order placed: ${orderNumber}`);

        // Low-stock / Out-of-stock notifications
        if (nextQty <= 8) {
          const thresholdMsg = nextQty === 0
            ? `${item.name} (${item.color}/${item.size}) is now OUT OF STOCK.`
            : `${item.name} (${item.color}/${item.size}) is running low (${nextQty} left).`;
          createNotification({ roleTarget: 'manager', type: 'warning', title: nextQty === 0 ? 'Out of Stock Alert' : 'Low Stock Alert', message: thresholdMsg, link: '/manager/inventory' });
        }
        notifiedVendors.add(item.vendor_id);
      }

      // Increment coupon usage
      if (summary.appliedCoupon) {
        db.prepare('UPDATE coupons SET used_count = used_count + 1 WHERE id = ?').run(summary.appliedCoupon.id);
      }

      // Payment record (sanitized — NO card number / CVV ever stored!)
      const gateway = isCod ? 'cod' : payment_reference?.gateway || 'stylelane_demo';
      const gwOrderId = payment_reference?.gateway_order_id || `order_SL_${orderId}`;
      const gwPaymentId = isCod ? '' : (payment_reference?.gateway_payment_id || `pay_SL_${crypto.randomBytes(5).toString('hex')}`);
      db.prepare(`
        INSERT INTO payments (order_id, user_id, gateway, gateway_order_id, gateway_payment_id, method, amount, currency, status, metadata_json)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'INR', ?, ?)
      `).run(
        orderId,
        req.user.id,
        gateway,
        gwOrderId,
        gwPaymentId,
        payment_method,
        summary.totalAmount,
        isCod ? 'created' : 'captured',
        JSON.stringify({ label: payment_reference?.method_label || payment_method.toUpperCase() })
      );

      db.prepare('INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES (?, ?, ?, ?)').run(
        orderId, initialOrderStatus, isCod ? 'Cash on Delivery order placed' : `Payment captured via ${gateway}`, req.user.id
      );

      // Loyalty points bonus
      if (req.user.role === 'customer') {
        const pts = Math.max(10, Math.floor(summary.totalAmount / 100));
        db.prepare('UPDATE customers SET loyalty_points = loyalty_points + ? WHERE user_id = ?').run(pts, req.user.id);
      }

      // Clear customer cart
      db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);

      // Notifications
      createNotification({
        userId: req.user.id,
        roleTarget: 'customer',
        type: 'success',
        title: `Order ${orderNumber} Placed`,
        message: `Thank you for shopping with StyleLane! Total: ₹${summary.totalAmount.toLocaleString('en-IN')}.`,
        link: `/account/orders`,
      });
      for (const vid of notifiedVendors) {
        const vUser = db.prepare('SELECT user_id FROM vendors WHERE id = ?').get(vid);
        if (vUser) {
          createNotification({
            userId: vUser.user_id,
            roleTarget: 'vendor',
            type: 'info',
            title: `New Order ${orderNumber}`,
            message: 'A new customer order contains your product(s). Please prepare for dispatch.',
            link: '/vendor/orders',
          });
        }
      }

      logActivity({
        user: req.user,
        action: 'ORDER_PLACED',
        entityType: 'order',
        entityId: orderNumber,
        details: `Placed order ${orderNumber} (${payment_method}, ₹${summary.totalAmount})`,
        ip: req.ip,
      });

      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
      return { order: { ...order, shipping_address: JSON.parse(order.shipping_address_json), items } };
    });

    // Fire-and-forget confirmation email (SMTP if configured, dev log otherwise)
    void sendOrderConfirmationEmail({
      to: req.user.email,
      name: req.user.name,
      orderNumber: result.order.order_number,
      totalAmount: result.order.total_amount,
      trackingNumber: result.order.tracking_number,
    });

    return res.status(201).json({ message: 'Order placed successfully!', ...result });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Could not place order.' });
  }
});

router.get('/orders', (req, res) => {
  const orders = db.prepare(`
    SELECT * FROM orders WHERE customer_id = ? ORDER BY created_at DESC, id DESC
  `).all(req.user.id);

  const hydrated = orders.map((o) => ({
    ...o,
    shipping_address: JSON.parse(o.shipping_address_json || '{}'),
    items: db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(o.id),
    payment: db.prepare('SELECT id, gateway, gateway_payment_id, method, amount, status, refund_amount, refund_reason, created_at FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1').get(o.id) || null,
    history: db.prepare('SELECT status, note, created_at FROM order_status_history WHERE order_id = ? ORDER BY id ASC').all(o.id),
  }));
  return res.json({ orders: hydrated });
});

router.get('/orders/:id', (req, res) => {
  const id = req.params.id;
  const order = /^\d+$/.test(String(id))
    ? db.prepare('SELECT * FROM orders WHERE id = ? AND customer_id = ?').get(Number(id), req.user.id)
    : db.prepare('SELECT * FROM orders WHERE order_number = ? AND customer_id = ?').get(String(id), req.user.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  return res.json({
    order: {
      ...order,
      shipping_address: JSON.parse(order.shipping_address_json || '{}'),
      items: db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(order.id),
      payment: db.prepare('SELECT id, gateway, gateway_payment_id, method, amount, status, refund_amount, refund_reason, created_at FROM payments WHERE order_id = ? ORDER BY id DESC LIMIT 1').get(order.id) || null,
      history: db.prepare('SELECT status, note, created_at FROM order_status_history WHERE order_id = ? ORDER BY id ASC').all(order.id),
    },
  });
});

router.post('/orders/:id/cancel', (req, res) => {
  const orderId = Number(req.params.id);
  const reason = String(req.body?.reason || 'Cancelled by customer').slice(0, 300);

  try {
    withTransaction(() => {
      const order = db.prepare('SELECT * FROM orders WHERE id = ? AND customer_id = ?').get(orderId, req.user.id);
      if (!order) {
        const e = new Error('Order not found.');
        e.status = 404;
        throw e;
      }
      if (!['Pending', 'Confirmed', 'Processing'].includes(order.order_status)) {
        const e = new Error(`Order in status "${order.order_status}" can no longer be cancelled.`);
        e.status = 400;
        throw e;
      }

      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
      for (const item of items) {
        if (item.variant_id) {
          const v = db.prepare('SELECT stock_qty FROM product_variants WHERE id = ?').get(item.variant_id);
          if (v) {
            const newQty = v.stock_qty + item.quantity;
            db.prepare('UPDATE product_variants SET stock_qty = ? WHERE id = ?').run(newQty, item.variant_id);
            db.prepare(`
              INSERT INTO inventory_movements (product_id, variant_id, vendor_id, user_id, type, quantity_change, previous_qty, new_qty, reference_type, reference_id, note)
              VALUES (?, ?, ?, ?, 'cancel_restore', ?, ?, ?, 'order', ?, ?)
            `).run(item.product_id, item.variant_id, item.vendor_id, req.user.id, item.quantity, v.stock_qty, newQty, order.order_number, `Stock restored from cancelled order: ${reason}`);
          }
        }
      }

      const newPayStatus = order.payment_status === 'paid' ? 'refunded' : 'pending';
      db.prepare(`
        UPDATE orders SET order_status = 'Cancelled', payment_status = ?, updated_at = datetime('now') WHERE id = ?
      `).run(newPayStatus, orderId);
      db.prepare("UPDATE order_items SET item_status = 'Cancelled', updated_at = datetime('now') WHERE order_id = ?").run(orderId);
      if (order.payment_status === 'paid') {
        db.prepare(`
          UPDATE payments SET status = 'refunded', refund_amount = amount, refund_reason = ?, updated_at = datetime('now') WHERE order_id = ?
        `).run(`Auto-refund: ${reason}`, orderId);
      }
      db.prepare('INSERT INTO order_status_history (order_id, status, note, changed_by) VALUES (?, ?, ?, ?)').run(orderId, 'Cancelled', reason, req.user.id);
      logActivity({ user: req.user, action: 'ORDER_CANCELLED', entityType: 'order', entityId: order.order_number, details: reason, ip: req.ip });
    });
    return res.json({ message: 'Order cancelled and inventory restored successfully.' });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message });
  }
});

// ===================== RETURNS / EXCHANGES =====================
router.get('/returns', (req, res) => {
  const rows = db.prepare(`
    SELECT ret.*, o.order_number, oi.product_name, oi.size, oi.color, oi.image_url, oi.total_price
    FROM returns ret
    JOIN orders o ON o.id = ret.order_id
    JOIN order_items oi ON oi.id = ret.order_item_id
    WHERE ret.user_id = ?
    ORDER BY ret.created_at DESC
  `).all(req.user.id);
  return res.json({ returns: rows });
});

router.post('/returns', (req, res) => {
  const schema = z.object({
    order_id: z.coerce.number().int().positive(),
    order_item_id: z.coerce.number().int().positive(),
    type: z.enum(['return', 'exchange']),
    reason: z.string().trim().min(3).max(200),
    description: z.string().trim().max(500).optional().default(''),
    exchange_size: z.string().trim().max(30).optional().default(''),
    exchange_color: z.string().trim().max(40).optional().default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid return request.' });
  const d = parsed.data;
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND customer_id = ?').get(d.order_id, req.user.id);
  if (!order) return res.status(404).json({ error: 'Order not found.' });
  if (order.order_status !== 'Delivered') {
    return res.status(400).json({ error: 'Returns/exchanges can only be requested for delivered orders.' });
  }
  const item = db.prepare('SELECT * FROM order_items WHERE id = ? AND order_id = ?').get(d.order_item_id, d.order_id);
  if (!item) return res.status(404).json({ error: 'Order item not found.' });
  const existing = db.prepare("SELECT id FROM returns WHERE order_item_id = ? AND status NOT IN ('rejected')").get(d.order_item_id);
  if (existing) return res.status(409).json({ error: 'A return/exchange request already exists for this item.' });

  const info = db.prepare(`
    INSERT INTO returns (order_id, order_item_id, user_id, vendor_id, type, reason, description, exchange_size, exchange_color, refund_amount)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(d.order_id, d.order_item_id, req.user.id, item.vendor_id, d.type, d.reason, d.description || '', d.exchange_size || '', d.exchange_color || '', d.type === 'return' ? item.total_price : 0);

  createNotification({ roleTarget: 'manager', type: 'info', title: `New ${d.type} request`, message: `${order.order_number} · ${item.product_name}: ${d.reason}`, link: '/manager/returns' });
  logActivity({ user: req.user, action: 'RETURN_REQUESTED', entityType: 'return', entityId: Number(info.lastInsertRowid), details: `${d.type} for ${order.order_number}`, ip: req.ip });
  return res.status(201).json({ message: `${d.type === 'return' ? 'Return' : 'Exchange'} request submitted successfully.` });
});

// ===================== REVIEWS =====================
router.post('/reviews', (req, res) => {
  const schema = z.object({
    product_id: z.coerce.number().int().positive(),
    rating: z.coerce.number().int().min(1).max(5),
    title: z.string().trim().min(2).max(120),
    comment: z.string().trim().min(5).max(800),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review.' });
  const d = parsed.data;
  const purchased = db.prepare(`
    SELECT oi.order_id FROM order_items oi
    JOIN orders o ON o.id = oi.order_id
    WHERE o.customer_id = ? AND oi.product_id = ? AND o.order_status = 'Delivered'
    LIMIT 1
  `).get(req.user.id, d.product_id);

  db.prepare(`
    INSERT INTO reviews (product_id, user_id, order_id, rating, title, comment, is_verified_purchase, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'approved')
  `).run(d.product_id, req.user.id, purchased?.order_id ?? null, d.rating, d.title, d.comment, purchased ? 1 : 0);

  recalculateProductRating(d.product_id);
  return res.status(201).json({ message: 'Thank you for your review!' });
});

// ===================== NOTIFICATIONS =====================
router.get('/notifications', (req, res) => {
  const rows = db.prepare(`
    SELECT * FROM notifications
    WHERE user_id = ? OR (user_id IS NULL AND role_target = ?)
    ORDER BY created_at DESC, id DESC
    LIMIT 40
  `).all(req.user.id, req.user.role);
  const unread = rows.filter((n) => !n.is_read).length;
  return res.json({ notifications: rows, unreadCount: unread });
});

router.put('/notifications/:id/read', (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND (user_id = ? OR role_target = ?)').run(Number(req.params.id), req.user.id, req.user.role);
  return res.json({ ok: true });
});

router.put('/notifications/read-all', (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? OR (user_id IS NULL AND role_target = ?)').run(req.user.id, req.user.role);
  return res.json({ ok: true });
});

export default router;
