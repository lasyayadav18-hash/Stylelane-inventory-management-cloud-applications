export const API_BASE = '/api';

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(message: string, status: number, data: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export async function apiRequest<T = any>(
  path: string,
  options: RequestInit & { json?: any } = {}
): Promise<T> {
  const { json, headers: customHeaders, ...rest } = options;
  const headers: Record<string, string> = {
    ...(customHeaders as Record<string, string>),
  };

  let body = rest.body;
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers,
    body,
    credentials: 'include',
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const message = typeof data === 'object' && data?.error ? data.error : `Request failed (${res.status})`;
    throw new ApiError(message, res.status, data);
  }
  return data as T;
}

export const api = {
  get: <T = any>(path: string) => apiRequest<T>(path, { method: 'GET' }),
  post: <T = any>(path: string, json?: any) => apiRequest<T>(path, { method: 'POST', json }),
  put: <T = any>(path: string, json?: any) => apiRequest<T>(path, { method: 'PUT', json }),
  patch: <T = any>(path: string, json?: any) => apiRequest<T>(path, { method: 'PATCH', json }),
  del: <T = any>(path: string) => apiRequest<T>(path, { method: 'DELETE' }),
  upload: <T = any>(path: string, formData: FormData) =>
    apiRequest<T>(path, { method: 'POST', body: formData }),
};

export function formatCurrency(value: number | string | null | undefined, symbol = '₹'): string {
  const num = Number(value || 0);
  return `${symbol}${num.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const d = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function roleHomePath(role?: string | null): string {
  switch (role) {
    case 'admin': return '/admin';
    case 'manager': return '/manager';
    case 'vendor': return '/vendor';
    default: return '/';
  }
}

export const ORDER_STATUS_LIST = [
  'Pending',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
  'Refunded',
];
