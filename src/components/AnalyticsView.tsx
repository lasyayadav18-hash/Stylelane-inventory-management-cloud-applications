import React, { useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
} from 'recharts';
import { Download, FileSpreadsheet, FileText, TrendingUp, IndianRupee, Boxes, Percent } from 'lucide-react';
import { api, formatCurrency } from '../lib/api';

const GOLD_PALETTE = ['#111111', '#C5A059', '#6B5B45', '#D8C39A', '#3D3D3D', '#8C6D32'];

export const AnalyticsView: React.FC = () => {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('monthly');
  const [data, setData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api
      .get(`/reports/analytics?period=${period}`)
      .then((res) => setData(res))
      .finally(() => setLoading(false));
  }, [period]);

  const downloadFile = (format: 'excel' | 'pdf', type: 'sales' | 'inventory') => {
    window.open(`/api/reports/export/${format}?type=${type}&period=${period}`, '_blank');
  };

  if (loading || !data) {
    return <div className="py-16 text-center text-sm text-obsidian/60">Loading analytics &amp; reports…</div>;
  }

  return (
    <div className="space-y-6">
      {/* Controls & Exports */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex rounded-sm border border-sand bg-white p-1">
          {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`rounded-sm px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                period === p ? 'bg-obsidian text-gold-light' : 'text-obsidian/65 hover:text-obsidian'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <button onClick={() => downloadFile('excel', 'sales')} className="btn-outline py-2 px-3 text-xs">
            <FileSpreadsheet className="h-4 w-4 text-emerald-700" /> Sales Excel
          </button>
          <button onClick={() => downloadFile('pdf', 'sales')} className="btn-outline py-2 px-3 text-xs">
            <FileText className="h-4 w-4 text-red-700" /> Sales PDF
          </button>
          <button onClick={() => downloadFile('excel', 'inventory')} className="btn-outline py-2 px-3 text-xs">
            <Download className="h-4 w-4 text-gold-dark" /> Inventory Excel
          </button>
          <button onClick={() => downloadFile('pdf', 'inventory')} className="btn-primary py-2 px-3 text-xs">
            <Download className="h-4 w-4" /> Inventory PDF
          </button>
        </div>
      </div>

      {/* Profit & Inventory KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Gross Item Sales', value: formatCurrency(data.summary.total_sales), sub: `${data.summary.total_units} units sold`, icon: IndianRupee },
          { label: 'Gross Profit', value: formatCurrency(data.summary.grossProfit), sub: `${data.summary.marginPercent}% avg margin`, icon: TrendingUp },
          { label: 'Platform Commission', value: formatCurrency(data.summary.platform_commission), sub: 'Vendor fee earnings', icon: Percent },
          { label: 'Inventory Retail Value', value: formatCurrency(data.inventorySummary.retail_value), sub: `${data.inventorySummary.total_units} units in stock`, icon: Boxes },
        ].map(({ label, value, sub, icon: Icon }) => (
          <div key={label} className="card-luxury p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-obsidian/55">{label}</p>
              <Icon className="h-4 w-4 text-gold-dark" />
            </div>
            <p className="mt-2 font-serif text-2xl font-bold text-obsidian">{value}</p>
            <p className="mt-0.5 text-xs text-obsidian/55">{sub}</p>
          </div>
        ))}
      </div>

      {/* Primary Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="card-luxury p-5 lg:col-span-8">
          <h3 className="font-serif text-lg font-bold text-obsidian">Sales &amp; Revenue Trend ({period})</h3>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.salesTrend}>
                <defs>
                  <linearGradient id="goldGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#C5A059" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#C5A059" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE1D3" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(val: any) => formatCurrency(val)} />
                <Area type="monotone" dataKey="revenue" stroke="#111111" strokeWidth={2} fill="url(#goldGrad)" name="Revenue" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-luxury p-5 lg:col-span-4">
          <h3 className="font-serif text-lg font-bold text-obsidian">Men vs Women Sales</h3>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data.genderSales} dataKey="revenue" nameKey="gender" innerRadius={55} outerRadius={90} paddingAngle={3}>
                  {(data.genderSales || []).map((_: any, idx: number) => (
                    <Cell key={idx} fill={GOLD_PALETTE[idx % GOLD_PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(val: any) => formatCurrency(val)} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-3 text-xs">
            {(data.genderSales || []).map((g: any, idx: number) => (
              <span key={g.gender} className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: GOLD_PALETTE[idx % GOLD_PALETTE.length] }} />
                {g.gender}: <strong>{formatCurrency(g.revenue)}</strong>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Category Sales & Customer Growth */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card-luxury p-5">
          <h3 className="font-serif text-lg font-bold text-obsidian">Category-Wise Revenue</h3>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.categorySales}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE1D3" />
                <XAxis dataKey="category" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(val: any) => formatCurrency(val)} />
                <Bar dataKey="revenue" fill="#111111" radius={[3, 3, 0, 0]} name="Revenue" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-luxury p-5">
          <h3 className="font-serif text-lg font-bold text-obsidian">Customer Growth</h3>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.customerGrowth}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EAE1D3" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip />
                <Line type="monotone" dataKey="new_customers" stroke="#C5A059" strokeWidth={2.5} name="New Customers" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tables */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card-luxury overflow-hidden">
          <div className="border-b border-sand bg-ivory px-5 py-3.5">
            <h3 className="font-serif text-lg font-bold text-obsidian">Best-Selling Products</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-sand bg-ivory/60 uppercase text-[10px] tracking-wider text-obsidian/60">
                <tr>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-4 py-2.5">Units</th>
                  <th className="px-4 py-2.5">Revenue</th>
                  <th className="px-4 py-2.5">Est. Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand/60">
                {(data.bestSellers || []).slice(0, 8).map((p: any) => (
                  <tr key={p.product_id} className="hover:bg-ivory-warm/40">
                    <td className="px-4 py-2.5 font-medium text-obsidian">{p.product_name}</td>
                    <td className="px-4 py-2.5">{p.units_sold}</td>
                    <td className="px-4 py-2.5 font-semibold">{formatCurrency(p.revenue)}</td>
                    <td className="px-4 py-2.5 text-emerald-700 font-medium">{formatCurrency(p.estimated_profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card-luxury overflow-hidden">
          <div className="border-b border-sand bg-ivory px-5 py-3.5">
            <h3 className="font-serif text-lg font-bold text-obsidian">Vendor-Wise Sales</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-sand bg-ivory/60 uppercase text-[10px] tracking-wider text-obsidian/60">
                <tr>
                  <th className="px-4 py-2.5">Vendor</th>
                  <th className="px-4 py-2.5">Gross</th>
                  <th className="px-4 py-2.5">Commission</th>
                  <th className="px-4 py-2.5">Net Payout</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand/60">
                {(data.vendorSales || []).map((v: any) => (
                  <tr key={v.vendor} className="hover:bg-ivory-warm/40">
                    <td className="px-4 py-2.5 font-medium text-obsidian">{v.vendor}</td>
                    <td className="px-4 py-2.5 font-semibold">{formatCurrency(v.gross_sales)}</td>
                    <td className="px-4 py-2.5 text-gold-dark">{formatCurrency(v.commission)}</td>
                    <td className="px-4 py-2.5 text-emerald-700 font-medium">{formatCurrency(v.net_payout)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Order status distribution */}
      <div className="card-luxury p-5">
        <h3 className="font-serif text-lg font-bold text-obsidian mb-3">Order Status Breakdown</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {(data.orderStatusBreakdown || []).map((s: any) => (
            <div key={s.status} className="rounded-sm border border-sand bg-ivory p-3">
              <p className="text-[11px] font-semibold text-obsidian/65">{s.status}</p>
              <p className="mt-1 font-serif text-2xl font-bold text-obsidian">{s.count}</p>
              <p className="text-[11px] text-gold-dark">{formatCurrency(s.value)}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
