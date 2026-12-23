import React from 'react';

const STATUS_MAP: Record<string, string> = {
  // Orders
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Confirmed: 'bg-sky-50 text-sky-800 border-sky-200',
  Processing: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  Packed: 'bg-purple-50 text-purple-800 border-purple-200',
  Shipped: 'bg-blue-50 text-blue-800 border-blue-200',
  'Out for Delivery': 'bg-gold-soft text-gold-dark border-gold/40',
  Delivered: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Cancelled: 'bg-red-50 text-red-700 border-red-200',
  Returned: 'bg-orange-50 text-orange-800 border-orange-200',
  Refunded: 'bg-neutral-100 text-neutral-700 border-neutral-300',
  // General lowercase statuses
  active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  captured: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  received: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  exchanged: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  in_stock: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  requested: 'bg-amber-50 text-amber-800 border-amber-200',
  low_stock: 'bg-amber-50 text-amber-800 border-amber-200',
  ordered: 'bg-sky-50 text-sky-800 border-sky-200',
  processing: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  pickup_scheduled: 'bg-blue-50 text-blue-800 border-blue-200',
  partial_refund: 'bg-gold-soft text-gold-dark border-gold/40',
  created: 'bg-neutral-100 text-neutral-700 border-neutral-300',
  draft: 'bg-neutral-100 text-neutral-600 border-neutral-200',
  archived: 'bg-neutral-100 text-neutral-600 border-neutral-200',
  inactive: 'bg-red-50 text-red-700 border-red-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  suspended: 'bg-red-50 text-red-700 border-red-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
  out_of_stock: 'bg-red-50 text-red-700 border-red-200',
  refunded: 'bg-neutral-100 text-neutral-700 border-neutral-300',
  cancelled: 'bg-red-50 text-red-700 border-red-200',
};

export const StatusBadge: React.FC<{ status?: string | null; className?: string }> = ({
  status,
  className = '',
}) => {
  const key = status || 'pending';
  const style = STATUS_MAP[key] || STATUS_MAP[key.toLowerCase()] || 'bg-ivory-warm text-obsidian border-sand-deep';
  const label = key.replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize whitespace-nowrap ${style} ${className}`}
    >
      {label}
    </span>
  );
};
