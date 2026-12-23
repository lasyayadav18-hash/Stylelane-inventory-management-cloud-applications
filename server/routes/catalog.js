import express from 'express';
import { db, getAllSettings } from '../db.js';
import { hydrateProducts, getProductByIdOrSlug } from '../services/productQuery.js';

const router = express.Router();

router.get('/settings/public', (_req, res) => {
  const { map } = getAllSettings();
  return res.json({
    store_name: map.store_name || 'StyleLane',
    tagline: map.tagline || 'Curated Luxury Fashion',
    support_email: map.support_email || 'concierge@stylelane.com',
    support_phone: map.support_phone || '',
    currency_symbol: map.currency_symbol || '₹',
    tax_rate_percent: Number(map.tax_rate_percent || 12),
    shipping_free_threshold: Number(map.shipping_free_threshold || 1999),
    shipping_standard_charge: Number(map.shipping_standard_charge || 149),
    return_window_days: Number(map.return_window_days || 14),
    maintenance_mode: map.maintenance_mode === 'true',
  });
});

router.get('/banners', (_req, res) => {
  const banners = db.prepare(`
    SELECT * FROM banners WHERE is_active = 1 ORDER BY placement, sort_order ASC, id ASC
  `).all();
  return res.json({ banners });
});

router.get('/categories', (_req, res) => {
  const rows = db.prepare(`
    SELECT c.*,
           (SELECT COUNT(*) FROM products p
            WHERE (p.category_id = c.id OR p.subcategory_id = c.id)
              AND p.approval_status = 'approved' AND p.status = 'active') as product_count
    FROM categories c
    WHERE c.is_active = 1
    ORDER BY COALESCE(c.parent_id, 0) ASC, c.sort_order ASC, c.name ASC
  `).all();

  const parents = rows.filter((r) => !r.parent_id).map((p) => ({
    ...p,
    children: rows.filter((c) => c.parent_id === p.id),
  }));
  return res.json({ categories: parents, flat: rows });
});

router.get('/facets', (_req, res) => {
  const brands = db.prepare(`
    SELECT DISTINCT brand FROM products
    WHERE approval_status = 'approved' AND status = 'active' AND brand != ''
    ORDER BY brand ASC
  `).all().map((r) => r.brand);

  const sizes = db.prepare(`
    SELECT DISTINCT pv.size FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    WHERE p.approval_status = 'approved' AND p.status = 'active'
    ORDER BY pv.size ASC
  `).all().map((r) => r.size);

  const colors = db.prepare(`
    SELECT pv.color as name, MAX(pv.color_hex) as hex FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
    WHERE p.approval_status = 'approved' AND p.status = 'active'
    GROUP BY pv.color
    ORDER BY pv.color ASC
  `).all();

  const priceBounds = db.prepare(`
    SELECT COALESCE(MIN(selling_price), 0) as min_price, COALESCE(MAX(selling_price), 30000) as max_price
    FROM products WHERE approval_status = 'approved' AND status = 'active'
  `).get();

  return res.json({ brands, sizes, colors, priceBounds });
});

router.get('/products', (req, res) => {
  const {
    q = '',
    gender = '',
    category = '',
    sub = '',
    brand = '',
    size = '',
    color = '',
    minPrice = '',
    maxPrice = '',
    minRating = '',
    minDiscount = '',
    availability = '',
    trending = '',
    newArrival = '',
    bestSeller = '',
    featured = '',
    specialOffer = '',
    vendor = '',
    sort = 'featured',
    page = '1',
    limit = '24',
  } = req.query;

  const where = ["p.approval_status = 'approved'", "p.status = 'active'", "v.approval_status = 'approved'"];
  const params = [];

  if (q && String(q).trim()) {
    const like = `%${String(q).trim()}%`;
    where.push('(p.name LIKE ? OR p.brand LIKE ? OR p.sku LIKE ? OR p.description LIKE ? OR c.name LIKE ? OR sc.name LIKE ?)');
    params.push(like, like, like, like, like, like);
  }
  if (gender && ['men', 'women', 'kids', 'unisex'].includes(String(gender).toLowerCase())) {
    where.push('p.gender = ?');
    params.push(String(gender).toLowerCase());
  }
  if (category) {
    if (/^\d+$/.test(String(category))) {
      where.push('(p.category_id = ? OR p.subcategory_id = ?)');
      params.push(Number(category), Number(category));
    } else {
      where.push('(c.slug = ? OR sc.slug = ?)');
      params.push(String(category), String(category));
    }
  }
  if (sub) {
    if (/^\d+$/.test(String(sub))) {
      where.push('p.subcategory_id = ?');
      params.push(Number(sub));
    } else {
      where.push('sc.slug = ?');
      params.push(String(sub));
    }
  }
  if (brand) {
    const brandList = String(brand).split(',').map((b) => b.trim()).filter(Boolean);
    if (brandList.length) {
      where.push(`p.brand IN (${brandList.map(() => '?').join(',')})`);
      params.push(...brandList);
    }
  }
  if (size) {
    const sizeList = String(size).split(',').map((s) => s.trim()).filter(Boolean);
    if (sizeList.length) {
      where.push(`EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND pv.size IN (${sizeList.map(() => '?').join(',')}))`);
      params.push(...sizeList);
    }
  }
  if (color) {
    const colorList = String(color).split(',').map((c) => c.trim()).filter(Boolean);
    if (colorList.length) {
      where.push(`EXISTS (SELECT 1 FROM product_variants pv WHERE pv.product_id = p.id AND pv.color IN (${colorList.map(() => '?').join(',')}))`);
      params.push(...colorList);
    }
  }
  if (minPrice !== '' && !Number.isNaN(Number(minPrice))) {
    where.push('p.selling_price >= ?');
    params.push(Number(minPrice));
  }
  if (maxPrice !== '' && !Number.isNaN(Number(maxPrice))) {
    where.push('p.selling_price <= ?');
    params.push(Number(maxPrice));
  }
  if (minRating !== '' && !Number.isNaN(Number(minRating))) {
    where.push('p.rating_avg >= ?');
    params.push(Number(minRating));
  }
  if (minDiscount !== '' && !Number.isNaN(Number(minDiscount))) {
    where.push('p.discount_percent >= ?');
    params.push(Number(minDiscount));
  }
  if (availability === 'in_stock') {
    where.push('COALESCE((SELECT SUM(pv.stock_qty) FROM product_variants pv WHERE pv.product_id = p.id), 0) > 0');
  } else if (availability === 'out_of_stock') {
    where.push('COALESCE((SELECT SUM(pv.stock_qty) FROM product_variants pv WHERE pv.product_id = p.id), 0) <= 0');
  }
  if (trending === 'true' || trending === '1') where.push('p.is_trending = 1');
  if (newArrival === 'true' || newArrival === '1') where.push('p.is_new_arrival = 1');
  if (bestSeller === 'true' || bestSeller === '1') where.push('p.is_best_seller = 1');
  if (featured === 'true' || featured === '1') where.push('p.is_featured = 1');
  if (specialOffer === 'true' || specialOffer === '1') where.push('p.is_special_offer = 1');
  if (vendor) {
    where.push('(v.slug = ? OR v.id = ?)');
    params.push(String(vendor), /^\d+$/.test(String(vendor)) ? Number(vendor) : -1);
  }

  let orderBy = 'p.is_featured DESC, p.created_at DESC, p.id DESC';
  switch (sort) {
    case 'price_asc': orderBy = 'p.selling_price ASC, p.id DESC'; break;
    case 'price_desc': orderBy = 'p.selling_price DESC, p.id DESC'; break;
    case 'newest': orderBy = 'p.created_at DESC, p.id DESC'; break;
    case 'rating': orderBy = 'p.rating_avg DESC, p.review_count DESC'; break;
    case 'discount': orderBy = 'p.discount_percent DESC, p.id DESC'; break;
    case 'popular': orderBy = 'p.is_best_seller DESC, p.rating_avg DESC, p.review_count DESC'; break;
    default: break;
  }

  const pageNum = Math.max(1, parseInt(String(page), 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 24));
  const offset = (pageNum - 1) * limitNum;

  const whereSql = where.join(' AND ');
  const total = db.prepare(`
    SELECT COUNT(*) as cnt
    FROM products p
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN categories sc ON sc.id = p.subcategory_id
    JOIN vendors v ON v.id = p.vendor_id
    WHERE ${whereSql}
  `).get(...params).cnt;

  const rows = db.prepare(`
    SELECT p.*,
           c.name as category_name, c.slug as category_slug,
           sc.name as subcategory_name, sc.slug as subcategory_slug,
           v.store_name as vendor_name, v.slug as vendor_slug
    FROM products p
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN categories sc ON sc.id = p.subcategory_id
    JOIN vendors v ON v.id = p.vendor_id
    WHERE ${whereSql}
    ORDER BY ${orderBy}
    LIMIT ? OFFSET ?
  `).all(...params, limitNum, offset);

  return res.json({
    products: hydrateProducts(rows),
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    },
  });
});

router.get('/products/:idOrSlug', (req, res) => {
  const allowUnapproved = req.user && (req.user.role === 'admin' || req.user.role === 'manager');
  const product = getProductByIdOrSlug(req.params.idOrSlug, { includeUnapproved: Boolean(allowUnapproved) });
  if (!product) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  const reviews = db.prepare(`
    SELECT r.*, u.name as reviewer_name
    FROM reviews r
    JOIN users u ON u.id = r.user_id
    WHERE r.product_id = ? AND r.status = 'approved'
    ORDER BY r.created_at DESC
  `).all(product.id);

  const relatedRows = db.prepare(`
    SELECT p.*,
           c.name as category_name, c.slug as category_slug,
           sc.name as subcategory_name, sc.slug as subcategory_slug,
           v.store_name as vendor_name, v.slug as vendor_slug
    FROM products p
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN categories sc ON sc.id = p.subcategory_id
    JOIN vendors v ON v.id = p.vendor_id
    WHERE p.approval_status = 'approved' AND p.status = 'active'
      AND p.id != ? AND (p.subcategory_id = ? OR p.category_id = ?)
    ORDER BY p.is_best_seller DESC, p.rating_avg DESC
    LIMIT 4
  `).all(product.id, product.subcategory_id || -1, product.category_id);

  return res.json({
    product,
    reviews,
    related: hydrateProducts(relatedRows),
  });
});

router.get('/coupons/active', (_req, res) => {
  const today = new Date().toISOString().slice(0, 10);
  const coupons = db.prepare(`
    SELECT code, description, discount_type, discount_value, min_order_amount, max_discount, valid_until
    FROM coupons
    WHERE is_active = 1
      AND (valid_from IS NULL OR valid_from = '' OR valid_from <= ?)
      AND (valid_until IS NULL OR valid_until = '' OR valid_until >= ?)
    ORDER BY min_order_amount ASC
  `).all(today, today);
  return res.json({ coupons });
});

export default router;
