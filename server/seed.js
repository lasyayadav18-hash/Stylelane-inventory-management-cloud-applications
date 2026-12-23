import { db, initSchema, recalculateProductRating } from './db.js';
import { hashPassword, slugify, generateOrderNumber, generateTrackingNumber, roundMoney } from './utils/security.js';
import { CATEGORY_TREE, CATALOG_PRODUCTS, COLOR_HEX } from './seedData/catalog.js';

const forceReset = process.argv.includes('--reset');

export function seedDatabase({ reset = false } = {}) {
  initSchema();

  const existingUsers = db.prepare('SELECT COUNT(*) as cnt FROM users').get().cnt;
  if (existingUsers > 0 && !reset) {
    console.log(`Database already seeded (${existingUsers} users). Skipping seed.`);
    return;
  }

  console.log('Seeding StyleLane database...');
  db.exec('PRAGMA foreign_keys = OFF');
  if (reset) {
    const tables = [
      'activity_logs', 'notifications', 'vendor_payouts', 'returns', 'reviews',
      'payments', 'order_status_history', 'order_items', 'orders', 'coupons',
      'wishlist_items', 'cart_items', 'addresses', 'purchase_orders', 'suppliers',
      'inventory_movements', 'product_variants', 'product_images', 'products',
      'categories', 'vendors', 'managers', 'customers', 'users', 'roles',
      'banners', 'settings',
    ];
    for (const t of tables) {
      db.exec(`DELETE FROM ${t}`);
      try {
        db.exec(`DELETE FROM sqlite_sequence WHERE name='${t}'`);
      } catch {
        // ignore if sqlite_sequence missing
      }
    }
  }
  db.exec('PRAGMA foreign_keys = ON');

  db.exec('BEGIN TRANSACTION');
  try {
    // 1. Roles
    const roleInsert = db.prepare('INSERT INTO roles (name, description) VALUES (?, ?)');
    const roleIds = {};
    const roleDefs = [
      ['admin', 'Complete platform control over users, vendors, catalog, orders, finance, and settings'],
      ['manager', 'Daily operations management covering products, inventory, orders, returns, and reports'],
      ['vendor', 'Independent seller managing own products, stock, orders, earnings, and payouts'],
      ['customer', 'Shopper with access to storefront, cart, wishlist, orders, reviews, and returns'],
    ];
    for (const [name, desc] of roleDefs) {
      roleIds[name] = Number(roleInsert.run(name, desc).lastInsertRowid);
    }

    // 2. Settings
    const settingInsert = db.prepare('INSERT OR REPLACE INTO settings (key, value, description) VALUES (?, ?, ?)');
    const settingsDefs = [
      ['store_name', 'StyleLane', 'Public store brand name'],
      ['tagline', 'Curated Luxury Fashion & Multi-Vendor Marketplace', 'Storefront tagline'],
      ['support_email', 'concierge@stylelane.com', 'Customer support email'],
      ['support_phone', '+91 80 4120 8899', 'Support hotline'],
      ['currency_symbol', '₹', 'Display currency symbol'],
      ['tax_rate_percent', '12', 'GST / tax rate percentage applied at checkout'],
      ['shipping_free_threshold', '1999', 'Minimum order subtotal for free shipping'],
      ['shipping_standard_charge', '149', 'Flat shipping charge below free threshold'],
      ['default_commission_rate', '12', 'Default platform commission percentage on vendor sales'],
      ['low_stock_default_threshold', '8', 'Alert threshold for low-stock variants'],
      ['return_window_days', '14', 'Eligible return/exchange window after delivery'],
      ['maintenance_mode', 'false', 'Enable storefront maintenance banner'],
    ];
    for (const [k, v, d] of settingsDefs) settingInsert.run(k, v, d);

    // 3. Users (All 4 Roles!)
    const userInsert = db.prepare(`
      INSERT INTO users (role_id, name, email, password_hash, phone, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const demoPass = (pw) => hashPassword(pw);

    // Admin
    const adminId = Number(
      userInsert.run(roleIds.admin, 'Aarav Mehta', 'admin@stylelane.com', demoPass('Admin@123'), '+91 98200 10001', 'active', '2025-11-01 09:00:00').lastInsertRowid
    );

    // Managers
    const manager1Id = Number(
      userInsert.run(roleIds.manager, 'Riya Kapoor', 'manager@stylelane.com', demoPass('Manager@123'), '+91 98200 20001', 'active', '2025-11-10 10:00:00').lastInsertRowid
    );
    const manager2Id = Number(
      userInsert.run(roleIds.manager, 'Kabir Malhotra', 'kabir.ops@stylelane.com', demoPass('Manager@123'), '+91 98200 20002', 'active', '2025-12-05 10:00:00').lastInsertRowid
    );
    const mgrInsert = db.prepare('INSERT INTO managers (user_id, department, employee_code, permissions_json) VALUES (?, ?, ?, ?)');
    mgrInsert.run(manager1Id, 'Operations & Inventory', 'SL-MGR-001', JSON.stringify({ inventory: true, orders: true, returns: true, reports: true }));
    mgrInsert.run(manager2Id, 'Logistics & Fulfillment', 'SL-MGR-002', JSON.stringify({ inventory: true, orders: true, returns: true, reports: true }));

    // Vendors (3 approved + 1 pending approval so Admin can test approval flow immediately!)
    const vendorData = [
      {
        name: 'Vikramaditya Rao',
        email: 'vendor@stylelane.com',
        pass: 'Vendor@123',
        phone: '+91 98450 30001',
        status: 'active',
        store_name: 'Maison Belle & Savile',
        slug: 'maison-belle-savile',
        business_email: 'atelier@maisonbelle.in',
        gst: '29AABCM1234F1Z5',
        address: '42 Lavelle Road, Bengaluru, Karnataka 560001',
        description: 'Contemporary tailoring, pure linen essentials, and timeless leather accessories crafted in small ethical batches.',
        commission: 12.0,
        approval: 'approved',
        upi: 'maisonbelle@icici',
        last4: '4821',
        ifsc: 'ICIC0000142',
      },
      {
        name: 'Ananya Deshmukh',
        email: 'noir@stylelane.com',
        pass: 'Vendor@123',
        phone: '+91 98201 30002',
        status: 'active',
        store_name: 'Noir Atelier Studio',
        slug: 'noir-atelier-studio',
        business_email: 'hello@noiratelier.in',
        gst: '27AADCN5678G1Z9',
        address: '18 Kala Ghoda, Fort, Mumbai, Maharashtra 400001',
        description: 'Architectural luxury silhouettes, lambskin outerwear, bias-cut silk dresses, and signature fragrances.',
        commission: 10.5,
        approval: 'approved',
        upi: 'noiratelier@hdfc',
        last4: '9034',
        ifsc: 'HDFC0000240',
      },
      {
        name: 'Meenakshi Iyer',
        email: 'zari@stylelane.com',
        pass: 'Vendor@123',
        phone: '+91 98400 30003',
        status: 'active',
        store_name: 'Zari Heritage Looms',
        slug: 'zari-heritage-looms',
        business_email: 'orders@zariheritage.in',
        gst: '33AAECZ9123H1Z2',
        address: '77 Mylapore Heritage Lane, Chennai, Tamil Nadu 600004',
        description: 'Heirloom Banarasi sarees, royal embroidered sherwanis, handcrafted juttis, and bridal kundan jewellery.',
        commission: 14.0,
        approval: 'approved',
        upi: 'zariheritage@axis',
        last4: '7742',
        ifsc: 'UTIB0000315',
      },
      {
        name: 'Devansh Kulkarni',
        email: 'velvet@stylelane.com',
        pass: 'Vendor@123',
        phone: '+91 98110 30004',
        status: 'pending',
        store_name: 'Velvet Loom Collective',
        slug: 'velvet-loom-collective',
        business_email: 'contact@velvetloom.in',
        gst: '07AAFCV3344K1Z1',
        address: '14 Mehrauli Design District, New Delhi 110030',
        description: 'Sustainable resortwear, hand-dyed cashmere scarves, and boutique festive capsules awaiting approval.',
        commission: 12.0,
        approval: 'pending',
        upi: 'velvetloom@sbi',
        last4: '5519',
        ifsc: 'SBIN0001122',
      },
    ];

    const vendorInsert = db.prepare(`
      INSERT INTO vendors (
        user_id, store_name, slug, business_email, phone, gst_number, address,
        description, commission_rate, approval_status, bank_account_last4, bank_ifsc, payout_upi, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const vendorIds = [];
    const vendorUserIds = [];
    for (let i = 0; i < vendorData.length; i++) {
      const v = vendorData[i];
      const uid = Number(
        userInsert.run(roleIds.vendor, v.name, v.email, demoPass(v.pass), v.phone, v.status, `2025-11-${12 + i * 3} 11:00:00`).lastInsertRowid
      );
      const vid = Number(
        vendorInsert.run(
          uid, v.store_name, v.slug, v.business_email, v.phone, v.gst, v.address,
          v.description, v.commission, v.approval, v.last4, v.ifsc, v.upi, `2025-11-${12 + i * 3} 11:00:00`
        ).lastInsertRowid
      );
      vendorIds.push(vid);
      vendorUserIds.push(uid);
    }

    // Customers
    const customerSeed = [
      ['Priya Sharma', 'customer@stylelane.com', '+91 98765 40001', 'female', '1996-04-12', '2025-11-20'],
      ['Rohan Verma', 'rohan.verma@example.com', '+91 98765 40002', 'male', '1993-08-22', '2025-12-02'],
      ['Neha Nair', 'neha.nair@example.com', '+91 98765 40003', 'female', '1998-01-19', '2026-01-08'],
      ['Siddharth Joshi', 'sid.joshi@example.com', '+91 98765 40004', 'male', '1991-11-05', '2026-01-25'],
      ['Aditi Sengupta', 'aditi.s@example.com', '+91 98765 40005', 'female', '1995-07-30', '2026-03-11'],
      ['Arjun Reddy', 'arjun.reddy@example.com', '+91 98765 40006', 'male', '1994-03-17', '2026-05-04'],
      ['Kavya Menon', 'kavya.m@example.com', '+91 98765 40007', 'female', '1999-09-09', '2026-07-18'],
      ['Ishaan Patel', 'ishaan.patel@example.com', '+91 98765 40008', 'male', '1992-06-27', '2026-09-22'],
    ];
    const custInsert = db.prepare('INSERT INTO customers (user_id, gender, dob, loyalty_points) VALUES (?, ?, ?, ?)');
    const addrInsert = db.prepare(`
      INSERT INTO addresses (user_id, label, full_name, phone, line1, line2, city, state, postal_code, country, is_default)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'India', ?)
    `);
    const customerCities = [
      ['12B Indiranagar 100ft Rd', 'Near Metro Station', 'Bengaluru', 'Karnataka', '560038'],
      ['704 Sea Breeze Towers', 'Bandra West', 'Mumbai', 'Maharashtra', '400050'],
      ['28 Banjara Hills Rd 12', 'Opp Park Hyatt', 'Hyderabad', 'Telangana', '500034'],
      ['9B Vasant Vihar', 'Block C', 'New Delhi', 'Delhi', '110057'],
      ['15 Park Street', 'Suite 4A', 'Kolkata', 'West Bengal', '700016'],
      ['44 Koregaon Park', 'Lane 6', 'Pune', 'Maharashtra', '411001'],
      ['19 Boat Club Road', 'RA Puram', 'Chennai', 'Tamil Nadu', '600028'],
      ['81 CG Road', 'Navrangpura', 'Ahmedabad', 'Gujarat', '380009'],
    ];
    const customerIds = [];
    for (let i = 0; i < customerSeed.length; i++) {
      const [name, email, phone, gender, dob, created] = customerSeed[i];
      const uid = Number(
        userInsert.run(roleIds.customer, name, email, demoPass('Customer@123'), phone, 'active', `${created} 12:00:00`).lastInsertRowid
      );
      custInsert.run(uid, gender, dob, 150 + i * 75);
      const [l1, l2, city, state, pin] = customerCities[i];
      addrInsert.run(uid, 'Home', name, phone, l1, l2, city, state, pin, 1);
      if (i === 0) {
        addrInsert.run(uid, 'Work', name, phone, 'StyleLane Partner Plaza, MG Road', 'Floor 6', 'Bengaluru', 'Karnataka', '560001', 0);
      }
      customerIds.push(uid);
    }

    // 4. Categories & Subcategories
    const catInsert = db.prepare(`
      INSERT INTO categories (parent_id, name, slug, gender, description, image, is_active, sort_order)
      VALUES (?, ?, ?, ?, ?, ?, 1, ?)
    `);
    const catBySlug = {};
    for (let i = 0; i < CATEGORY_TREE.length; i++) {
      const c = CATEGORY_TREE[i];
      const pid = Number(catInsert.run(null, c.name, c.slug, c.gender, c.description, c.image, i + 1).lastInsertRowid);
      catBySlug[c.slug] = pid;
      for (let j = 0; j < c.children.length; j++) {
        const sub = c.children[j];
        const sid = Number(catInsert.run(pid, sub.name, sub.slug, c.gender, `${sub.name} in ${c.name}`, c.image, j + 1).lastInsertRowid);
        catBySlug[sub.slug] = sid;
      }
    }

    // 5. Products, Images, Variants & Initial Stock Movements (126 products!)
    const prodInsert = db.prepare(`
      INSERT INTO products (
        vendor_id, category_id, subcategory_id, sku, name, slug, brand, gender, description,
        original_price, selling_price, discount_percent, cost_price,
        is_featured, is_trending, is_new_arrival, is_best_seller, is_special_offer,
        approval_status, status, rating_avg, review_count, low_stock_threshold, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 8, ?)
    `);
    const imgInsert = db.prepare('INSERT INTO product_images (product_id, url, alt_text, is_primary, sort_order) VALUES (?, ?, ?, ?, ?)');
    const varInsert = db.prepare(`
      INSERT INTO product_variants (product_id, size, color, color_hex, sku_variant, price_adjustment, stock_qty, reserved_qty)
      VALUES (?, ?, ?, ?, ?, 0, ?, 0)
    `);
    const invInsert = db.prepare(`
      INSERT INTO inventory_movements (product_id, variant_id, vendor_id, user_id, type, quantity_change, previous_qty, new_qty, unit_cost, reference_type, reference_id, note, created_at)
      VALUES (?, ?, ?, ?, 'initial', ?, 0, ?, ?, 'seed', 'INIT', ?, ?)
    `);

    const seededProducts = [];
    for (let idx = 0; idx < CATALOG_PRODUCTS.length; idx++) {
      const p = CATALOG_PRODUCTS[idx];
      const vendorId = vendorIds[p.vendorIdx];
      const categoryId = catBySlug[p.catSlug];
      const subcategoryId = catBySlug[p.subSlug] || null;
      const slug = `${slugify(p.name)}-${p.sku.toLowerCase()}`;
      const baseRating = Number((4.1 + ((idx * 7) % 9) * 0.1).toFixed(1));
      const dayOffset = String((idx % 25) + 1).padStart(2, '0');
      const month = String((idx % 6) + 6).padStart(2, '0');
      const createdAt = `2026-${month}-${dayOffset} 10:30:00`;

      const productId = Number(
        prodInsert.run(
          vendorId, categoryId, subcategoryId, p.sku, p.name, slug, p.brand, p.gender, p.description,
          p.originalPrice, p.sellingPrice, p.discountPercent, p.costPrice,
          p.isFeatured, p.isTrending, p.isNewArrival, p.isBestSeller, p.isSpecialOffer,
          'approved', 'active', baseRating, 0, createdAt
        ).lastInsertRowid
      );

      for (let i = 0; i < p.images.length; i++) {
        imgInsert.run(productId, p.images[i], `${p.name} view ${i + 1}`, i === 0 ? 1 : 0, i);
      }

      const firstVariants = [];
      let vIdx = 0;
      const sizesToSeed = p.sizes.slice(0, 4);
      const colorsToSeed = p.colors.slice(0, 2);
      for (const color of colorsToSeed) {
        for (const size of sizesToSeed) {
          vIdx++;
          const skuVar = `${p.sku}-${color.slice(0, 2).toUpperCase()}-${size.replace(/[^A-Z0-9]/gi, '').toUpperCase()}-${vIdx}`;
          let stockQty = 18 + ((idx * 5 + vIdx * 3) % 30);
          if (p.stockProfile === 'out') stockQty = 0;
          else if (p.stockProfile === 'low') stockQty = 2 + (vIdx % 4);
          const hex = COLOR_HEX[color] || '#111111';
          const variantId = Number(varInsert.run(productId, size, color, hex, skuVar, stockQty).lastInsertRowid);
          if (stockQty > 0) {
            invInsert.run(productId, variantId, vendorId, vendorUserIds[p.vendorIdx], stockQty, stockQty, p.costPrice, 'Opening inventory batch', createdAt);
          }
          firstVariants.push({ variantId, size, color, stockQty });
        }
      }

      seededProducts.push({
        id: productId,
        vendorId,
        commission: vendorData[p.vendorIdx].commission,
        name: p.name,
        sku: p.sku,
        image: p.images[0],
        sellingPrice: p.sellingPrice,
        variants: firstVariants,
      });
    }

    // Add 2 pending vendor products so Admin can immediately test product approval!
    const pendingItems = [
      {
        vendorIdx: 0,
        catSlug: 'women',
        subSlug: 'women-dresses',
        gender: 'women',
        sku: 'SL-WPND-9001',
        name: 'Pearl-Cuff Satin Evening Gown (Pending Review)',
        brand: 'Maison Belle',
        orig: 11999,
        sell: 8499,
        img: 'https://images.unsplash.com/photo-1566174053879-31528523f8ae?auto=format&fit=crop&w=900&q=80',
        desc: 'New season couture gown submitted by Maison Belle awaiting Admin approval before storefront publication.',
      },
      {
        vendorIdx: 1,
        catSlug: 'men',
        subSlug: 'men-jackets',
        gender: 'men',
        sku: 'SL-MPND-9002',
        name: 'Cashmere-Collar Aviator Jacket (Pending Review)',
        brand: 'Noir Atelier',
        orig: 14499,
        sell: 10999,
        img: 'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?auto=format&fit=crop&w=900&q=80',
        desc: 'Limited drop winter jacket awaiting Admin quality check and approval.',
      },
    ];
    for (const pi of pendingItems) {
      const pid = Number(
        prodInsert.run(
          vendorIds[pi.vendorIdx], catBySlug[pi.catSlug], catBySlug[pi.subSlug], pi.sku,
          pi.name, slugify(pi.name), pi.brand, pi.gender, pi.desc,
          pi.orig, pi.sell, Math.round(((pi.orig - pi.sell) / pi.orig) * 100), Math.round(pi.sell * 0.55),
          0, 0, 1, 0, 0, 'pending', 'active', 0, 0, '2026-12-20 14:15:00'
        ).lastInsertRowid
      );
      imgInsert.run(pid, pi.img, pi.name, 1, 0);
      varInsert.run(pid, 'M', 'Black', '#111111', `${pi.sku}-BL-M`, 14);
      varInsert.run(pid, 'L', 'Black', '#111111', `${pi.sku}-BL-L`, 12);
    }

    // 6. Suppliers & Purchase Orders
    const supInsert = db.prepare(`
      INSERT INTO suppliers (name, contact_person, email, phone, address, gst_number, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const s1 = Number(supInsert.run('Raymond Luxury Textiles', 'Suresh Nair', 'supply@raymondtextiles.example', '+91 22 4001 5500', 'Thane Industrial Estate, Mumbai', '27AAACR4896A1Z2', 'Wool suiting and cotton shirting').lastInsertRowid);
    const s2 = Number(supInsert.run('Kashi Silk Looms Co.', 'Prakash Tiwari', 'bulk@kashilooms.example', '+91 542 230 9988', 'Madanpura, Varanasi, UP', '09AABCK7761M1Z5', 'Banarasi silk and zari weaves').lastInsertRowid);
    const s3 = Number(supInsert.run('Deccan Tanneries Ltd.', 'Farhan Mirza', 'trade@deccantanneries.example', '+91 44 2561 7744', 'Ambur Leather Hub, Tamil Nadu', '33AAACD8823Q1Z7', 'Full-grain leather goods & footwear').lastInsertRowid);

    const poInsert = db.prepare(`
      INSERT INTO purchase_orders (supplier_id, product_id, variant_id, quantity, unit_cost, total_cost, status, ordered_by, received_at, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    if (seededProducts.length > 10) {
      const pA = seededProducts[0];
      const pB = seededProducts[27];
      const pC = seededProducts[32];
      poInsert.run(s1, pA.id, pA.variants[0].variantId, 40, 560, 22400, 'received', manager1Id, '2026-12-10 14:00:00', 'Restock fast-moving Pima tees', '2026-12-04 09:00:00');
      poInsert.run(s2, pB.id, pB.variants[0].variantId, 20, 9500, 190000, 'ordered', manager1Id, null, 'Wedding season sherwani allocation', '2026-12-18 11:30:00');
      poInsert.run(s3, pC.id, pC.variants[0].variantId, 30, 2900, 87000, 'received', manager2Id, '2026-12-15 16:00:00', 'Burnished leather shoes Q4 batch', '2026-12-08 10:00:00');
    }

    // 7. Coupons
    const couponInsert = db.prepare(`
      INSERT INTO coupons (code, description, discount_type, discount_value, min_order_amount, max_discount, usage_limit, used_count, valid_from, valid_until, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    couponInsert.run('WELCOME15', '15% off on your first StyleLane luxury order', 'percent', 15, 1999, 1500, 500, 48, '2026-01-01', '2027-12-31');
    couponInsert.run('STYLE500', 'Flat ₹500 off on orders above ₹3,999', 'fixed', 500, 3999, 500, 300, 62, '2026-01-01', '2027-12-31');
    couponInsert.run('FESTIVE20', '20% off festive couture & seasonal drops', 'percent', 20, 4999, 3000, 200, 34, '2026-01-01', '2027-12-31');
    couponInsert.run('GOLD25', 'VIP Gold Member 25% off orders above ₹8,999', 'percent', 25, 8999, 5000, 100, 11, '2026-01-01', '2027-12-31');

    // 8. Banners
    const bannerInsert = db.prepare(`
      INSERT INTO banners (title, subtitle, cta_text, cta_link, image_url, badge_text, placement, sort_order, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    bannerInsert.run(
      'Autumn / Winter Atelier Edit',
      'Architectural silhouettes in obsidian wool, raw ivory silk, and warm camel tailoring crafted for effortless presence.',
      'Explore Collection',
      '/shop?category=seasonal-collections',
      'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1600&q=85',
      'NEW SEASON 2026',
      'hero',
      1
    );
    bannerInsert.run(
      'The Royal Heritage Couture',
      'Heirloom Banarasi silk sarees, embroidered sherwanis, and antique kundan sets woven by master Indian artisans.',
      'Shop Ethnic Edit',
      '/shop?sub=women-sarees',
      'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=1600&q=85',
      'FESTIVE EDITION',
      'hero',
      2
    );
    bannerInsert.run(
      'Complimentary Express Shipping over ₹1,999 · Use code WELCOME15 for 15% Off',
      'Authentic designer labels, seamless 14-day returns, and verified multi-vendor quality.',
      'Shop Offers',
      '/shop?specialOffer=true',
      '',
      'SPECIAL OFFER',
      'strip',
      1
    );
    bannerInsert.run(
      'Signature Menswear Tailoring',
      'Refined Italian-inspired suiting, Oxford shirts, full-grain oxfords, and sapphire chronographs.',
      'Shop Men',
      '/shop?gender=men',
      'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1200&q=85',
      'MENS EDIT',
      'promo',
      1
    );
    bannerInsert.run(
      'Elevated Womenswear Studio',
      'Bias-cut champagne silk, sculptural leather totes, timeless heels, and heirloom weaves.',
      'Shop Women',
      '/shop?gender=women',
      'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=85',
      'WOMENS EDIT',
      'promo',
      2
    );

    // 9. Historical Orders (48 realistic orders spread across 12 months so analytics shine!)
    const orderInsert = db.prepare(`
      INSERT INTO orders (
        order_number, customer_id, shipping_address_json, payment_method, payment_status,
        order_status, subtotal, discount_amount, coupon_code, delivery_charge, tax_amount,
        total_amount, tracking_number, estimated_delivery, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const itemInsert = db.prepare(`
      INSERT INTO order_items (
        order_id, product_id, variant_id, vendor_id, product_name, sku, image_url, size, color,
        quantity, unit_price, total_price, commission_rate, commission_amount, vendor_earning,
        item_status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const histInsert = db.prepare(`
      INSERT INTO order_status_history (order_id, status, note, changed_by, created_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    const payInsert = db.prepare(`
      INSERT INTO payments (order_id, user_id, gateway, gateway_order_id, gateway_payment_id, method, amount, currency, status, refund_amount, refund_reason, created_at, updated_at)
      VALUES (?, ?, 'stylelane_demo', ?, ?, ?, ?, 'INR', ?, ?, ?, ?, ?)
    `);

    const statusesPool = [
      'Delivered', 'Delivered', 'Delivered', 'Delivered', 'Delivered',
      'Shipped', 'Out for Delivery', 'Packed', 'Processing', 'Confirmed', 'Pending', 'Cancelled', 'Returned',
    ];
    const payMethods = ['upi', 'credit_card', 'debit_card', 'net_banking', 'cod'];
    const availableProducts = seededProducts.filter((sp) => sp.variants.some((v) => v.stockQty > 0));

    let sampleReturnOrder = null;
    for (let i = 0; i < 48; i++) {
      const custId = customerIds[i % customerIds.length];
      const custRow = customerSeed[i % customerIds.length];
      const city = customerCities[i % customerIds.length];
      const addrJson = JSON.stringify({
        label: 'Home',
        full_name: custRow[0],
        phone: custRow[2],
        line1: city[0],
        line2: city[1],
        city: city[2],
        state: city[3],
        postal_code: city[4],
        country: 'India',
      });

      // Spread across Jan-Dec 2026 with higher density in recent months
      const monthsAgo = i < 16 ? 0 : i < 26 ? 1 : Math.floor((i - 14) / 3);
      const d = new Date('2026-12-21T14:00:00Z');
      d.setMonth(d.getMonth() - Math.min(monthsAgo, 11));
      d.setDate(Math.max(1, 22 - ((i * 3) % 21)));
      d.setHours(9 + (i % 10), (i * 13) % 60, 0);
      const isoDate = d.toISOString().replace('T', ' ').slice(0, 19);

      const estDate = new Date(d);
      estDate.setDate(estDate.getDate() + 5);
      const estStr = estDate.toISOString().slice(0, 10);

      const status = i < 6 ? ['Pending', 'Confirmed', 'Processing', 'Packed', 'Shipped', 'Out for Delivery'][i] : statusesPool[i % statusesPool.length];
      const method = payMethods[i % payMethods.length];
      const payStatus =
        status === 'Cancelled' || status === 'Returned'
          ? 'refunded'
          : method === 'cod' && status !== 'Delivered'
          ? 'pending'
          : 'paid';

      // Pick 1–3 items per order
      const itemCount = 1 + (i % 3);
      const chosen = [];
      let subtotal = 0;
      for (let k = 0; k < itemCount; k++) {
        const prod = availableProducts[(i * 7 + k * 13) % availableProducts.length];
        const variant = prod.variants[k % prod.variants.length];
        const qty = k === 0 && i % 4 === 0 ? 2 : 1;
        const lineTotal = roundMoney(prod.sellingPrice * qty);
        subtotal += lineTotal;
        chosen.push({ prod, variant, qty, lineTotal });
      }
      const couponCode = i % 5 === 0 ? 'WELCOME15' : '';
      const discount = couponCode ? roundMoney(Math.min(1500, subtotal * 0.15)) : 0;
      const taxable = Math.max(0, subtotal - discount);
      const delivery = taxable >= 1999 ? 0 : 149;
      const tax = roundMoney(taxable * 0.12);
      const total = roundMoney(taxable + delivery + tax);
      const orderNum = `SL-26${String(1000 + i)}`;
      const tracking = generateTrackingNumber();

      const orderId = Number(
        orderInsert.run(
          orderNum, custId, addrJson, method, payStatus, status,
          roundMoney(subtotal), discount, couponCode, delivery, tax, total,
          tracking, estStr, isoDate, isoDate
        ).lastInsertRowid
      );

      for (const ch of chosen) {
        const commAmt = roundMoney(ch.lineTotal * (ch.prod.commission / 100));
        const earning = roundMoney(ch.lineTotal - commAmt);
        const oiId = Number(
          itemInsert.run(
            orderId, ch.prod.id, ch.variant.variantId, ch.prod.vendorId,
            ch.prod.name, ch.prod.sku, ch.prod.image, ch.variant.size, ch.variant.color,
            ch.qty, ch.prod.sellingPrice, ch.lineTotal, ch.prod.commission, commAmt, earning,
            status, isoDate, isoDate
          ).lastInsertRowid
        );
        if (!sampleReturnOrder && status === 'Delivered' && custId === customerIds[0]) {
          sampleReturnOrder = { orderId, oiId, vendorId: ch.prod.vendorId, userId: custId, amount: ch.lineTotal };
        }
      }

      histInsert.run(orderId, 'Pending', 'Order placed by customer', custId, isoDate);
      if (status !== 'Pending') {
        histInsert.run(orderId, status, `Order updated to ${status}`, manager1Id, isoDate);
      }

      const gwPayStatus = payStatus === 'refunded' ? 'refunded' : payStatus === 'paid' ? 'captured' : 'created';
      payInsert.run(
        orderId, custId, `order_SL${10000 + i}`,
        method === 'cod' && payStatus === 'pending' ? '' : `pay_SL${88000 + i}`,
        method, total, gwPayStatus,
        payStatus === 'refunded' ? total : 0,
        payStatus === 'refunded' ? 'Refund processed per order cancellation/return' : '',
        isoDate, isoDate
      );
    }

    // 10. Returns / Exchange sample
    const retInsert = db.prepare(`
      INSERT INTO returns (order_id, order_item_id, user_id, vendor_id, type, reason, description, exchange_size, status, refund_amount, admin_note, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    if (sampleReturnOrder) {
      retInsert.run(
        sampleReturnOrder.orderId, sampleReturnOrder.oiId, sampleReturnOrder.userId, sampleReturnOrder.vendorId,
        'exchange', 'Size too snug', 'Would love to exchange for one size up if available in stock.', 'L',
        'requested', 0, 'Awaiting inventory confirmation', '2026-12-19 15:20:00', '2026-12-19 15:20:00'
      );
    }

    // 11. Vendor Payouts
    const payoutInsert = db.prepare(`
      INSERT INTO vendor_payouts (vendor_id, amount, commission_total, status, payment_method, reference_number, note, processed_by, requested_at, processed_at)
      VALUES (?, ?, ?, ?, 'Bank Transfer', ?, ?, ?, ?, ?)
    `);
    payoutInsert.run(vendorIds[0], 45000, 6136, 'paid', 'UTR26119882104', 'November 2026 settlement', adminId, '2026-12-01 10:00:00', '2026-12-03 14:30:00');
    payoutInsert.run(vendorIds[1], 38500, 4518, 'paid', 'UTR26120144782', 'November 2026 settlement', adminId, '2026-12-02 10:00:00', '2026-12-04 16:00:00');
    payoutInsert.run(vendorIds[2], 22000, 3581, 'requested', '', 'Q4 festive settlement request', null, '2026-12-20 09:45:00', null);

    // 12. Product Reviews
    const revInsert = db.prepare(`
      INSERT INTO reviews (product_id, user_id, rating, title, comment, is_verified_purchase, status, created_at)
      VALUES (?, ?, ?, ?, ?, 1, 'approved', ?)
    `);
    const reviewSnippets = [
      [5, 'Exquisite tailoring & fabric', 'The drape feels unmistakably luxury. Stitching, packaging, and finish exceeded every expectation.'],
      [5, 'Worth every rupee', 'Arrived neatly folded in StyleLane tissue wrap. True to size and photographs beautifully.'],
      [4, 'Elegant silhouette', 'Subtle sheen and refined fit. Delivery was prompt and communication was seamless.'],
      [5, 'Instant wardrobe staple', 'Received so many compliments on the first wear. Ordering a second colourway shortly.'],
      [4, 'Premium quality finish', 'Rich texture and comfortable all-day wear. Sizing runs cleanly true to chart.'],
    ];
    for (let i = 0; i < Math.min(seededProducts.length, 40); i++) {
      const sp = seededProducts[i];
      const [rating, title, comment] = reviewSnippets[i % reviewSnippets.length];
      revInsert.run(sp.id, customerIds[i % customerIds.length], rating, title, comment, '2026-12-10 18:00:00');
      if (i % 2 === 0) {
        const alt = reviewSnippets[(i + 2) % reviewSnippets.length];
        revInsert.run(sp.id, customerIds[(i + 3) % customerIds.length], alt[0], alt[1], alt[2], '2026-12-14 11:30:00');
      }
      recalculateProductRating(sp.id);
    }

    // 13. Wishlist sample for demo customer
    const wishInsert = db.prepare('INSERT OR IGNORE INTO wishlist_items (user_id, product_id) VALUES (?, ?)');
    wishInsert.run(customerIds[0], seededProducts[0].id);
    wishInsert.run(customerIds[0], seededProducts[48].id);
    wishInsert.run(customerIds[0], seededProducts[60].id);
    wishInsert.run(customerIds[0], seededProducts[88].id);

    // 14. Notifications
    const notifInsert = db.prepare(`
      INSERT INTO notifications (user_id, role_target, type, title, message, link, is_read)
      VALUES (?, ?, ?, ?, ?, ?, 0)
    `);
    notifInsert.run(adminId, 'admin', 'warning', 'Pending Vendor Registration', 'Velvet Loom Collective submitted onboarding documents for approval.', '/admin/vendors');
    notifInsert.run(adminId, 'admin', 'info', '2 Products Awaiting Review', 'New vendor products require approval before appearing on the storefront.', '/admin/products');
    notifInsert.run(adminId, 'admin', 'warning', 'Payout Request Pending', 'Zari Heritage Looms requested a ₹22,000 settlement payout.', '/admin/payments');
    notifInsert.run(manager1Id, 'manager', 'warning', 'Low Stock Alert', 'Several fast-moving SKUs have dropped below threshold (8 units).', '/manager/inventory');
    notifInsert.run(vendorUserIds[0], 'vendor', 'info', 'New Order Confirmed', 'Orders containing Maison Belle & Savile items are ready for packing.', '/vendor/orders');
    notifInsert.run(customerIds[0], 'customer', 'success', 'Welcome to StyleLane', 'Use code WELCOME15 at checkout for 15% off your next luxury order.', '/shop');

    // 15. Activity Logs
    const actInsert = db.prepare(`
      INSERT INTO activity_logs (user_id, user_name, user_role, action, entity_type, entity_id, details, ip_address, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, '127.0.0.1', ?)
    `);
    actInsert.run(adminId, 'Aarav Mehta', 'admin', 'SYSTEM_SEED', 'database', 'v1', 'Initialized StyleLane relational database with demo catalog & accounts', '2026-12-20 08:00:00');
    actInsert.run(adminId, 'Aarav Mehta', 'admin', 'VENDOR_APPROVED', 'vendor', String(vendorIds[2]), 'Approved Zari Heritage Looms with 14% commission', '2026-12-20 09:15:00');
    actInsert.run(manager1Id, 'Riya Kapoor', 'manager', 'PURCHASE_ORDER_RECEIVED', 'purchase_order', '1', 'Received 40 units of Pima Cotton Supima Crew Tee', '2026-12-20 14:00:00');
    actInsert.run(vendorUserIds[1], 'Ananya Deshmukh', 'vendor', 'PRODUCT_SUBMITTED', 'product', 'SL-MPND-9002', 'Submitted Cashmere-Collar Aviator Jacket for Admin review', '2026-12-20 14:15:00');

    db.exec('COMMIT');
    console.log(`Seed complete: ${seededProducts.length + pendingItems.length} products, ${Object.keys(catBySlug).length} categories/subcategories, 48 orders, 4 roles.`);
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Seed failed:', err);
    throw err;
  }
}

// Allow running directly from CLI (`node server/seed.js`)
const isDirect = process.argv[1] && process.argv[1].endsWith('seed.js');
if (isDirect) {
  seedDatabase({ reset: forceReset });
}
