import express from 'express';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { db } from '../db.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { roundMoney } from '../utils/security.js';

const router = express.Router();
router.use(requireAuth, requireRole('admin', 'manager'));

function buildAnalytics(period = 'monthly') {
  let groupExpr = "strftime('%Y-%m', created_at)";
  if (period === 'daily') groupExpr = "strftime('%Y-%m-%d', created_at)";
  else if (period === 'weekly') groupExpr = "strftime('%Y-W%W', created_at)";
  else if (period === 'yearly') groupExpr = "strftime('%Y', created_at)";

  const salesTrend = db.prepare(`
    SELECT ${groupExpr} as label,
           COUNT(*) as orders,
           ROUND(SUM(total_amount), 2) as revenue,
           ROUND(SUM(subtotal - discount_amount), 2) as net_sales
    FROM orders
    WHERE order_status NOT IN ('Cancelled', 'Refunded')
    GROUP BY label
    ORDER BY label ASC
    LIMIT 24
  `).all();

  const bestSellers = db.prepare(`
    SELECT oi.product_id, oi.product_name, oi.sku, p.brand,
           SUM(oi.quantity) as units_sold,
           ROUND(SUM(oi.total_price), 2) as revenue,
           ROUND(SUM(oi.total_price - (oi.quantity * p.cost_price)), 2) as estimated_profit
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id
    WHERE oi.item_status NOT IN ('Cancelled', 'Refunded')
    GROUP BY oi.product_id
    ORDER BY revenue DESC
    LIMIT 12
  `).all();

  const genderSales = db.prepare(`
    SELECT UPPER(SUBSTR(p.gender, 1, 1)) || SUBSTR(p.gender, 2) as gender,
           SUM(oi.quantity) as units,
           ROUND(SUM(oi.total_price), 2) as revenue
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id
    WHERE oi.item_status NOT IN ('Cancelled', 'Refunded')
    GROUP BY p.gender
    ORDER BY revenue DESC
  `).all();

  const categorySales = db.prepare(`
    SELECT c.name as category,
           SUM(oi.quantity) as units,
           ROUND(SUM(oi.total_price), 2) as revenue
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id
    JOIN categories c ON c.id = p.category_id
    WHERE oi.item_status NOT IN ('Cancelled', 'Refunded')
    GROUP BY c.id
    ORDER BY revenue DESC
  `).all();

  const vendorSales = db.prepare(`
    SELECT v.store_name as vendor,
           SUM(oi.quantity) as units,
           ROUND(SUM(oi.total_price), 2) as gross_sales,
           ROUND(SUM(oi.commission_amount), 2) as commission,
           ROUND(SUM(oi.vendor_earning), 2) as net_payout
    FROM order_items oi
    JOIN vendors v ON v.id = oi.vendor_id
    WHERE oi.item_status NOT IN ('Cancelled', 'Refunded')
    GROUP BY v.id
    ORDER BY gross_sales DESC
  `).all();

  const orderStatusBreakdown = db.prepare(`
    SELECT order_status as status, COUNT(*) as count, ROUND(SUM(total_amount), 2) as value
    FROM orders
    GROUP BY order_status
    ORDER BY count DESC
  `).all();

  const customerGrowth = db.prepare(`
    SELECT strftime('%Y-%m', u.created_at) as month, COUNT(*) as new_customers
    FROM users u JOIN roles r ON r.id = u.role_id
    WHERE r.name = 'customer'
    GROUP BY month
    ORDER BY month ASC
  `).all();

  const profitTotals = db.prepare(`
    SELECT ROUND(COALESCE(SUM(oi.total_price), 0), 2) as total_sales,
           ROUND(COALESCE(SUM(oi.quantity * p.cost_price), 0), 2) as total_cogs,
           ROUND(COALESCE(SUM(oi.commission_amount), 0), 2) as platform_commission,
           COALESCE(SUM(oi.quantity), 0) as total_units
    FROM order_items oi
    JOIN products p ON p.id = oi.product_id
    WHERE oi.item_status NOT IN ('Cancelled', 'Refunded')
  `).get();

  const inventorySummary = db.prepare(`
    SELECT COUNT(DISTINCT p.id) as active_products,
           COALESCE(SUM(pv.stock_qty), 0) as total_units,
           ROUND(COALESCE(SUM(pv.stock_qty * p.cost_price), 0), 2) as cost_value,
           ROUND(COALESCE(SUM(pv.stock_qty * p.selling_price), 0), 2) as retail_value,
           SUM(CASE WHEN pv.stock_qty = 0 THEN 1 ELSE 0 END) as out_of_stock_count,
           SUM(CASE WHEN pv.stock_qty > 0 AND pv.stock_qty <= p.low_stock_threshold THEN 1 ELSE 0 END) as low_stock_count
    FROM product_variants pv
    JOIN products p ON p.id = pv.product_id
  `).get();

  return {
    period,
    salesTrend,
    bestSellers,
    genderSales,
    categorySales,
    vendorSales,
    orderStatusBreakdown,
    customerGrowth,
    summary: {
      ...profitTotals,
      grossProfit: roundMoney(profitTotals.total_sales - profitTotals.total_cogs),
      marginPercent: profitTotals.total_sales > 0
        ? roundMoney(((profitTotals.total_sales - profitTotals.total_cogs) / profitTotals.total_sales) * 100)
        : 0,
    },
    inventorySummary,
  };
}

router.get('/analytics', (req, res) => {
  const period = ['daily', 'weekly', 'monthly', 'yearly'].includes(String(req.query.period))
    ? String(req.query.period)
    : 'monthly';
  return res.json(buildAnalytics(period));
});

// ===================== EXCEL EXPORT (.xlsx) =====================
router.get('/export/excel', async (req, res) => {
  const type = String(req.query.type || 'sales');
  const period = String(req.query.period || 'monthly');
  const data = buildAnalytics(period);

  const wb = new ExcelJS.Workbook();
  wb.creator = 'StyleLane Platform';
  wb.created = new Date();

  const headerStyle = (ws) => {
    const row = ws.getRow(1);
    row.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    row.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF111111' } };
    row.alignment = { vertical: 'middle' };
    ws.columns.forEach((c) => { c.width = Math.max(c.width || 16, 18); });
  };

  if (type === 'inventory') {
    const ws = wb.addWorksheet('Inventory Valuation');
    ws.columns = [
      { header: 'SKU', key: 'sku', width: 20 },
      { header: 'Variant SKU', key: 'sku_variant', width: 24 },
      { header: 'Product', key: 'product_name', width: 34 },
      { header: 'Vendor', key: 'vendor_name', width: 24 },
      { header: 'Category', key: 'category_name', width: 18 },
      { header: 'Size', key: 'size', width: 10 },
      { header: 'Color', key: 'color', width: 14 },
      { header: 'Stock Qty', key: 'stock_qty', width: 12 },
      { header: 'Cost (INR)', key: 'cost_price', width: 14 },
      { header: 'Selling (INR)', key: 'selling_price', width: 14 },
      { header: 'Stock Value (INR)', key: 'value', width: 18 },
    ];
    const rows = db.prepare(`
      SELECT p.sku, pv.sku_variant, p.name as product_name, v.store_name as vendor_name,
             c.name as category_name, pv.size, pv.color, pv.stock_qty, p.cost_price, p.selling_price,
             ROUND(pv.stock_qty * p.selling_price, 2) as value
      FROM product_variants pv
      JOIN products p ON p.id = pv.product_id
      JOIN vendors v ON v.id = p.vendor_id
      JOIN categories c ON c.id = p.category_id
      ORDER BY pv.stock_qty ASC
    `).all();
    ws.addRows(rows);
    headerStyle(ws);
  } else {
    const ws1 = wb.addWorksheet('Sales Summary');
    ws1.columns = [
      { header: 'Period', key: 'label', width: 18 },
      { header: 'Orders', key: 'orders', width: 12 },
      { header: 'Net Sales (INR)', key: 'net_sales', width: 18 },
      { header: 'Total Revenue (INR)', key: 'revenue', width: 20 },
    ];
    ws1.addRows(data.salesTrend);
    headerStyle(ws1);

    const ws2 = wb.addWorksheet('Best Sellers');
    ws2.columns = [
      { header: 'SKU', key: 'sku', width: 18 },
      { header: 'Product', key: 'product_name', width: 34 },
      { header: 'Brand', key: 'brand', width: 20 },
      { header: 'Units Sold', key: 'units_sold', width: 12 },
      { header: 'Revenue (INR)', key: 'revenue', width: 16 },
      { header: 'Est. Profit (INR)', key: 'estimated_profit', width: 16 },
    ];
    ws2.addRows(data.bestSellers);
    headerStyle(ws2);

    const ws3 = wb.addWorksheet('Vendor Performance');
    ws3.columns = [
      { header: 'Vendor', key: 'vendor', width: 26 },
      { header: 'Units', key: 'units', width: 12 },
      { header: 'Gross Sales (INR)', key: 'gross_sales', width: 18 },
      { header: 'Commission (INR)', key: 'commission', width: 18 },
      { header: 'Net Payout (INR)', key: 'net_payout', width: 18 },
    ];
    ws3.addRows(data.vendorSales);
    headerStyle(ws3);
  }

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="stylelane-${type}-report.xlsx"`);
  await wb.xlsx.write(res);
  res.end();
});

// ===================== PDF EXPORT (.pdf) =====================
router.get('/export/pdf', (req, res) => {
  const type = String(req.query.type || 'sales');
  const period = String(req.query.period || 'monthly');
  const data = buildAnalytics(period);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="stylelane-${type}-report.pdf"`);

  const doc = new PDFDocument({ margin: 45, size: 'A4' });
  doc.pipe(res);

  // Header band
  doc.rect(0, 0, doc.page.width, 82).fill('#111111');
  doc.fillColor('#C5A059').fontSize(22).font('Helvetica-Bold').text('STYLELANE', 45, 24);
  doc.fillColor('#FAF8F5').fontSize(10).font('Helvetica').text(
    `${type === 'inventory' ? 'Inventory Valuation Report' : `Sales & Revenue Analytics Report (${period.toUpperCase()})`}  |  Generated ${new Date().toLocaleDateString('en-IN')}`,
    45, 52
  );
  doc.fillColor('#111111').moveDown(3);

  const money = (n) => `INR ${Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

  if (type === 'inventory') {
    doc.fontSize(13).font('Helvetica-Bold').text('Inventory Snapshot');
    doc.moveDown(0.4).fontSize(10).font('Helvetica');
    doc.text(`Active Products: ${data.inventorySummary.active_products}`);
    doc.text(`Total Units in Stock: ${data.inventorySummary.total_units}`);
    doc.text(`Cost Valuation: ${money(data.inventorySummary.cost_value)}`);
    doc.text(`Retail Valuation: ${money(data.inventorySummary.retail_value)}`);
    doc.text(`Low-Stock Variants: ${data.inventorySummary.low_stock_count}  |  Out-of-Stock Variants: ${data.inventorySummary.out_of_stock_count}`);
    doc.moveDown(1);

    doc.fontSize(12).font('Helvetica-Bold').text('Lowest-Stock Variants (Top 25)');
    doc.moveDown(0.4);
    const lows = db.prepare(`
      SELECT p.sku, p.name, pv.size, pv.color, pv.stock_qty, p.selling_price
      FROM product_variants pv JOIN products p ON p.id = pv.product_id
      ORDER BY pv.stock_qty ASC LIMIT 25
    `).all();
    doc.fontSize(9).font('Helvetica');
    for (const r of lows) {
      doc.text(`${r.sku}  |  ${r.name.slice(0, 34).padEnd(36)}  |  ${r.color}/${r.size}  |  Qty: ${r.stock_qty}  |  ${money(r.selling_price)}`);
      doc.moveDown(0.18);
    }
  } else {
    doc.fontSize(13).font('Helvetica-Bold').text('Executive Summary');
    doc.moveDown(0.4).fontSize(10).font('Helvetica');
    doc.text(`Gross Item Sales: ${money(data.summary.total_sales)}`);
    doc.text(`Cost of Goods Sold: ${money(data.summary.total_cogs)}`);
    doc.text(`Gross Profit: ${money(data.summary.grossProfit)} (${data.summary.marginPercent}% margin)`);
    doc.text(`Platform Commission Earned: ${money(data.summary.platform_commission)}`);
    doc.text(`Total Units Sold: ${data.summary.total_units}`);
    doc.moveDown(1);

    doc.fontSize(12).font('Helvetica-Bold').text('Sales Trend');
    doc.moveDown(0.3).fontSize(9).font('Helvetica');
    for (const row of data.salesTrend) {
      doc.text(`${String(row.label).padEnd(14)}  |  Orders: ${String(row.orders).padEnd(6)}  |  Revenue: ${money(row.revenue)}`);
      doc.moveDown(0.15);
    }
    doc.moveDown(0.8);

    doc.fontSize(12).font('Helvetica-Bold').text('Top Best-Selling Products');
    doc.moveDown(0.3).fontSize(9).font('Helvetica');
    for (const r of data.bestSellers.slice(0, 10)) {
      doc.text(`${r.sku}  |  ${r.product_name.slice(0, 32).padEnd(34)}  |  Qty: ${r.units_sold}  |  ${money(r.revenue)}`);
      doc.moveDown(0.15);
    }
    doc.moveDown(0.8);

    doc.fontSize(12).font('Helvetica-Bold').text('Vendor-Wise Performance');
    doc.moveDown(0.3).fontSize(9).font('Helvetica');
    for (const v of data.vendorSales) {
      doc.text(`${v.vendor.padEnd(26)}  |  Gross: ${money(v.gross_sales)}  |  Comm: ${money(v.commission)}  |  Net: ${money(v.net_payout)}`);
      doc.moveDown(0.15);
    }
  }

  doc.end();
});

export default router;
