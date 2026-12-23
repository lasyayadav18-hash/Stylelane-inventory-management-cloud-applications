import assert from 'node:assert/strict';

const BASE = process.env.API_URL || 'http://localhost:5000/api';

async function req(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, data, headers: res.headers };
}

async function main() {
  console.log('Testing StyleLane API against', BASE);

  // 1. Health & Catalog
  const health = await req('/health');
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);

  const cats = await req('/catalog/categories');
  assert.equal(cats.status, 200);
  assert.ok(cats.data.categories.length >= 6, 'Expected at least 6 parent categories');
  assert.ok(cats.data.flat.length >= 40, 'Expected 40+ categories/subcategories');

  const prods = await req('/catalog/products?limit=150');
  assert.equal(prods.status, 200);
  assert.ok(prods.data.pagination.total >= 100, `Expected >= 100 approved products, got ${prods.data.pagination.total}`);

  const menProds = await req('/catalog/products?gender=men&limit=10');
  const womenProds = await req('/catalog/products?gender=women&limit=10');
  assert.ok(menProds.data.pagination.total >= 40, 'Expected >= 40 men products');
  assert.ok(womenProds.data.pagination.total >= 40, 'Expected >= 40 women products');

  // 2. Login all 4 roles
  const adminLogin = await req('/auth/login', { method: 'POST', body: { email: 'admin@stylelane.com', password: 'Admin@123' } });
  assert.equal(adminLogin.status, 200);
  assert.equal(adminLogin.data.redirectTo, '/admin');

  const managerLogin = await req('/auth/login', { method: 'POST', body: { email: 'manager@stylelane.com', password: 'Manager@123' } });
  assert.equal(managerLogin.status, 200);
  assert.equal(managerLogin.data.redirectTo, '/manager');

  const vendorLogin = await req('/auth/login', { method: 'POST', body: { email: 'vendor@stylelane.com', password: 'Vendor@123' } });
  assert.equal(vendorLogin.status, 200);
  assert.equal(vendorLogin.data.redirectTo, '/vendor');

  const custLogin = await req('/auth/login', { method: 'POST', body: { email: 'customer@stylelane.com', password: 'Customer@123' } });
  assert.equal(custLogin.status, 200);
  assert.equal(custLogin.data.redirectTo, '/');

  const adminTok = adminLogin.data.token;
  const mgrTok = managerLogin.data.token;
  const vendorTok = vendorLogin.data.token;
  const custTok = custLogin.data.token;

  // 3. RBAC Enforcement — Unauthorized access must return 403!
  assert.equal((await req('/admin/dashboard', { token: custTok })).status, 403, 'Customer must be blocked from Admin API');
  assert.equal((await req('/admin/dashboard', { token: mgrTok })).status, 403, 'Manager must be blocked from Admin settings/API');
  assert.equal((await req('/admin/settings', { token: mgrTok })).status, 403, 'Manager cannot view/edit critical settings');
  assert.equal((await req('/admin/dashboard', { token: vendorTok })).status, 403, 'Vendor must be blocked from Admin API');
  assert.equal((await req('/ops/orders', { token: custTok })).status, 403, 'Customer must be blocked from Ops API');
  assert.equal((await req('/vendor/products', { token: custTok })).status, 403, 'Customer must be blocked from Vendor API');
  assert.equal((await req('/admin/dashboard')).status, 401, 'Unauthenticated request must return 401');

  // 4. Customer Cart -> Coupon -> Order -> Atomic Stock Deduction -> Cancel -> Stock Restoration!
  const targetProd = prods.data.products.find((p) => p.variants.some((v) => v.stock_qty >= 5));
  const targetVar = targetProd.variants.find((v) => v.stock_qty >= 5);
  const initialStock = targetVar.stock_qty;

  await req('/customer/cart', { method: 'DELETE', token: custTok });
  const addCart = await req('/customer/cart', {
    method: 'POST',
    token: custTok,
    body: { product_id: targetProd.id, variant_id: targetVar.id, quantity: 2 },
  });
  assert.equal(addCart.status, 201);

  const addrs = await req('/customer/addresses', { token: custTok });
  assert.ok(addrs.data.addresses.length > 0);

  const placeOrder = await req('/customer/orders', {
    method: 'POST',
    token: custTok,
    body: {
      address_id: addrs.data.addresses[0].id,
      payment_method: 'upi',
      coupon_code: targetProd.selling_price * 2 >= 1999 ? 'WELCOME15' : '',
      payment_reference: { gateway: 'stylelane_demo', method_label: 'UPI (test@upi)' },
    },
  });
  assert.equal(placeOrder.status, 201);
  const orderId = placeOrder.data.order.id;

  const afterOrderProd = await req(`/catalog/products/${targetProd.id}`);
  const afterStock = afterOrderProd.data.product.variants.find((v) => v.id === targetVar.id).stock_qty;
  assert.equal(afterStock, initialStock - 2, 'Stock must decrease atomically by 2 on order');

  // Cancel order and confirm stock is restored
  const cancel = await req(`/customer/orders/${orderId}/cancel`, { method: 'POST', token: custTok, body: { reason: 'API test cleanup' } });
  assert.equal(cancel.status, 200);
  const restoredProd = await req(`/catalog/products/${targetProd.id}`);
  const restoredStock = restoredProd.data.product.variants.find((v) => v.id === targetVar.id).stock_qty;
  assert.equal(restoredStock, initialStock, 'Stock must restore cleanly on cancellation');

  // 5. Vendor Isolation — Vendor only sees own products & cannot edit another vendor's product
  const vProds = await req('/vendor/products', { token: vendorTok });
  assert.equal(vProds.status, 200);
  assert.ok(vProds.data.products.length > 0);
  const vDash = await req('/vendor/dashboard', { token: vendorTok });
  assert.equal(vDash.status, 200);
  const otherVendorProd = prods.data.products.find((p) => p.vendor_id !== vDash.data.vendor.id);
  const hijack = await req(`/vendor/products/${otherVendorProd.id}`, { method: 'DELETE', token: vendorTok });
  assert.equal(hijack.status, 404, 'Vendor must not delete another vendor product');

  // 6. Admin Dashboard, Analytics, Excel & PDF exports, and Backup
  const adminDash = await req('/admin/dashboard', { token: adminTok });
  assert.equal(adminDash.status, 200);
  assert.ok(adminDash.data.kpis.totalProducts >= 100);
  assert.ok(adminDash.data.kpis.pendingVendors >= 1);

  const analytics = await req('/reports/analytics?period=monthly', { token: mgrTok });
  assert.equal(analytics.status, 200);
  assert.ok(analytics.data.salesTrend.length > 0);

  const excelRes = await fetch(`${BASE}/reports/export/excel?type=sales`, {
    headers: { Authorization: `Bearer ${adminTok}` },
  });
  assert.equal(excelRes.status, 200);
  assert.ok(excelRes.headers.get('content-type').includes('spreadsheetml'));

  const pdfRes = await fetch(`${BASE}/reports/export/pdf?type=sales`, {
    headers: { Authorization: `Bearer ${adminTok}` },
  });
  assert.equal(pdfRes.status, 200);
  assert.ok(pdfRes.headers.get('content-type').includes('application/pdf'));

  const backup = await req('/admin/backups', { method: 'POST', token: adminTok });
  assert.equal(backup.status, 201);

  console.log('ALL STYLELANE API, RBAC, TRANSACTION, EXPORT & BACKUP CHECKS PASSED!');
}

main().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
