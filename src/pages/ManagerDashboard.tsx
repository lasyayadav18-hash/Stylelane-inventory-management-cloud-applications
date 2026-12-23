import React, { useState, useEffect } from 'react';
import { Routes, Route } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Boxes,
  ShoppingBag,
  RotateCcw,
  Users,
  Store,
  BarChart3,
} from 'lucide-react';
import { DashboardLayout } from '../components/DashboardLayout';
import { ProductsModule, InventoryModule, OrdersModule, ReturnsModule } from '../components/OpsModules';
import { AnalyticsView } from '../components/AnalyticsView';
import { StatusBadge } from '../components/StatusBadge';
import { api, formatCurrency, formatDate } from '../lib/api';

const CustomersDirectory: React.FC = () => {
  const [customers, setCustomers] = useState<any[]>([]);
  useEffect(() => { api.get('/ops/customers').then((r) => setCustomers(r.customers || [])); }, []);
  return (
    <div className="card-luxury overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-sand bg-ivory uppercase text-[10px] tracking-wider text-obsidian/60">
            <tr><th className="px-4 py-3">Customer</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Orders</th><th className="px-4 py-3">Total Spent</th><th className="px-4 py-3">Joined</th><th className="px-4 py-3">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-sand/60">
            {customers.map((c) => (
              <tr key={c.id}>
                <td className="px-4 py-3"><p className="font-semibold">{c.name}</p><p className="text-[10px] text-obsidian/55">{c.email}</p></td>
                <td className="px-4 py-3">{c.phone || '—'}</td>
                <td className="px-4 py-3 font-semibold">{c.order_count}</td>
                <td className="px-4 py-3 font-bold">{formatCurrency(c.total_spent)}</td>
                <td className="px-4 py-3">{formatDate(c.created_at)}</td>
                <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const VendorsDirectory: React.FC = () => {
  const [vendors, setVendors] = useState<any[]>([]);
  useEffect(() => { api.get('/ops/vendors').then((r) => setVendors(r.vendors || [])); }, []);
  return (
    <div className="card-luxury overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-sand bg-ivory uppercase text-[10px] tracking-wider text-obsidian/60">
            <tr><th className="px-4 py-3">Store</th><th className="px-4 py-3">Owner</th><th className="px-4 py-3">Products</th><th className="px-4 py-3">Gross Sales</th><th className="px-4 py-3">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-sand/60">
            {vendors.map((v) => (
              <tr key={v.id}>
                <td className="px-4 py-3"><p className="font-semibold">{v.store_name}</p><p className="text-[10px] text-obsidian/55">{v.business_email}</p></td>
                <td className="px-4 py-3">{v.owner_name}</td>
                <td className="px-4 py-3 font-semibold">{v.product_count}</td>
                <td className="px-4 py-3 font-bold">{formatCurrency(v.gross_sales)}</td>
                <td className="px-4 py-3"><StatusBadge status={v.approval_status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const ManagerDashboard: React.FC = () => {
  const nav = [
    { label: 'Sales Overview', to: '/manager', icon: LayoutDashboard, end: true },
    { label: 'Products', to: '/manager/products', icon: Package },
    { label: 'Inventory & Stock', to: '/manager/inventory', icon: Boxes },
    { label: 'Orders', to: '/manager/orders', icon: ShoppingBag },
    { label: 'Returns & Exchanges', to: '/manager/returns', icon: RotateCcw },
    { label: 'Customers', to: '/manager/customers', icon: Users },
    { label: 'Vendors', to: '/manager/vendors', icon: Store },
    { label: 'Reports & Exports', to: '/manager/reports', icon: BarChart3 },
  ];

  return (
    <DashboardLayout
      title="Operations Manager Console"
      subtitle="Daily sales, real-time inventory tracking, fulfillment, returns & operational reports."
      portalLabel="Manager Portal"
      navItems={nav}
    >
      <Routes>
        <Route index element={<AnalyticsView />} />
        <Route path="products" element={<ProductsModule isAdmin={false} />} />
        <Route path="inventory" element={<InventoryModule />} />
        <Route path="orders" element={<OrdersModule isAdmin={false} />} />
        <Route path="returns" element={<ReturnsModule />} />
        <Route path="customers" element={<CustomersDirectory />} />
        <Route path="vendors" element={<VendorsDirectory />} />
        <Route path="reports" element={<AnalyticsView />} />
      </Routes>
    </DashboardLayout>
  );
};
