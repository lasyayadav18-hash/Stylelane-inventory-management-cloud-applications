import { db } from '../db.js';

export function hydrateProducts(rows) {
  if (!rows || rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const placeholders = ids.map(() => '?').join(',');

  const images = db.prepare(`
    SELECT id, product_id, url, alt_text, is_primary, sort_order
    FROM product_images
    WHERE product_id IN (${placeholders})
    ORDER BY is_primary DESC, sort_order ASC, id ASC
  `).all(...ids);

  const variants = db.prepare(`
    SELECT id, product_id, size, color, color_hex, sku_variant, price_adjustment, stock_qty, reserved_qty
    FROM product_variants
    WHERE product_id IN (${placeholders})
    ORDER BY id ASC
  `).all(...ids);

  const imgMap = new Map();
  for (const img of images) {
    if (!imgMap.has(img.product_id)) imgMap.set(img.product_id, []);
    imgMap.get(img.product_id).push(img);
  }

  const varMap = new Map();
  for (const v of variants) {
    if (!varMap.has(v.product_id)) varMap.set(v.product_id, []);
    varMap.get(v.product_id).push(v);
  }

  return rows.map((r) => {
    const pImages = imgMap.get(r.id) || [];
    const pVars = varMap.get(r.id) || [];
    const totalStock = pVars.reduce((sum, v) => sum + Number(v.stock_qty || 0), 0);
    const availableSizes = [...new Set(pVars.map((v) => v.size))];
    const availableColors = [];
    const seenColors = new Set();
    for (const v of pVars) {
      if (!seenColors.has(v.color)) {
        seenColors.add(v.color);
        availableColors.push({ name: v.color, hex: v.color_hex || '#111111' });
      }
    }
    const threshold = Number(r.low_stock_threshold ?? 8);
    const availability =
      totalStock <= 0 ? 'out_of_stock' : totalStock <= threshold ? 'low_stock' : 'in_stock';

    return {
      ...r,
      primary_image: pImages[0]?.url || '',
      images: pImages,
      variants: pVars,
      total_stock: totalStock,
      available_sizes: availableSizes,
      available_colors: availableColors,
      availability,
      is_featured: Boolean(r.is_featured),
      is_trending: Boolean(r.is_trending),
      is_new_arrival: Boolean(r.is_new_arrival),
      is_best_seller: Boolean(r.is_best_seller),
      is_special_offer: Boolean(r.is_special_offer),
    };
  });
}

export function getProductByIdOrSlug(idOrSlug, { includeUnapproved = false } = {}) {
  const isNum = /^\d+$/.test(String(idOrSlug));
  const cond = isNum ? 'p.id = ?' : 'p.slug = ?';
  const approvalCond = includeUnapproved ? '' : "AND p.approval_status = 'approved' AND p.status = 'active'";
  const row = db.prepare(`
    SELECT p.*,
           c.name as category_name, c.slug as category_slug,
           sc.name as subcategory_name, sc.slug as subcategory_slug,
           v.store_name as vendor_name, v.slug as vendor_slug,
           v.description as vendor_description, v.approval_status as vendor_approval_status,
           v.commission_rate as vendor_commission_rate
    FROM products p
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN categories sc ON sc.id = p.subcategory_id
    JOIN vendors v ON v.id = p.vendor_id
    WHERE ${cond} ${approvalCond}
  `).get(isNum ? Number(idOrSlug) : String(idOrSlug));
  if (!row) return null;
  return hydrateProducts([row])[0];
}
