import React, { useState } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, ArrowRight, ShieldCheck, Store, UserCheck, Briefcase, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api, roleHomePath } from '../lib/api';

const AuthShell: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <div className="grid min-h-[calc(100vh-88px)] grid-cols-1 lg:grid-cols-12">
    <div className="relative hidden overflow-hidden bg-obsidian lg:col-span-5 lg:flex lg:flex-col lg:justify-between lg:p-12">
      <img
        src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=80"
        alt="StyleLane Editorial"
        className="absolute inset-0 h-full w-full object-cover opacity-35"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-obsidian/80 via-obsidian/50 to-obsidian/95" />
      <div className="relative z-10">
        <Link to="/" className="font-serif text-3xl font-bold tracking-wider text-ivory">
          STYLE<span className="text-gold">LANE</span>
        </Link>
        <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.28em] text-gold-light">
          Multi-Role Fashion Platform
        </p>
      </div>
      <div className="relative z-10 space-y-3 text-ivory">
        <p className="font-serif text-3xl font-semibold leading-snug">
          Crafted luxury shopping meets precision inventory mastery.
        </p>
        <p className="text-sm text-ivory/70">
          Dedicated workspaces for Administrators, Operations Managers, Independent Vendors, and Discerning Shoppers.
        </p>
      </div>
    </div>

    <div className="flex items-center justify-center bg-ivory px-4 py-12 sm:px-8 lg:col-span-7">
      <div className="w-full max-w-md rounded-md border border-sand bg-white p-7 shadow-luxury sm:p-9">
        <h1 className="font-serif text-3xl font-bold text-obsidian">{title}</h1>
        <p className="mt-1.5 text-sm text-obsidian/60">{subtitle}</p>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  </div>
);

export const LoginPage: React.FC = () => {
  const { user, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as any)?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      const res = await login(email, password);
      toast.success(`Welcome back, ${res.user.name}!`);
      // Strictly redirect by role (or return to allowed storefront path for customers)
      if (res.user.role === 'customer' && from && !from.startsWith('/admin') && !from.startsWith('/manager') && !from.startsWith('/vendor')) {
        navigate(from, { replace: true });
      } else {
        navigate(res.redirectTo, { replace: true });
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Sign in failed. Please check your credentials.');
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const quickFill = (em: string, pw: string) => {
    setErrorMsg('');
    setEmail(em);
    setPassword(pw);
  };

  return (
    <AuthShell title="Sign In" subtitle="Access your StyleLane account or role dashboard.">
      {user && (
        <div className="mb-4 flex items-center justify-between gap-2 rounded-sm border border-gold/50 bg-gold-soft px-3 py-2 text-xs text-obsidian">
          <span className="truncate">
            Signed in as <strong>{user.name}</strong> ({user.role})
          </span>
          <Link to={roleHomePath(user.role)} className="shrink-0 font-semibold text-gold-dark hover:underline">
            Go to dashboard →
          </Link>
        </div>
      )}

      {errorMsg && (
        <div role="alert" className="mb-4 flex items-start gap-2 rounded-sm border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">Email Address</label>
          <input
            type="email"
            required
            className="input-luxury"
            value={email}
            onChange={(e) => { setEmail(e.target.value); setErrorMsg(''); }}
            placeholder="you@example.com"
          />
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between">
            <label className="text-xs font-semibold uppercase tracking-wider text-obsidian/70">Password</label>
            <Link to="/forgot-password" className="text-xs font-medium text-gold-dark hover:underline">
              Forgot password?
            </Link>
          </div>
          <div className="relative">
            <input
              type={showPw ? 'text' : 'password'}
              required
              className="input-luxury pr-10"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setErrorMsg(''); }}
              placeholder="Enter password"
            />
            <button
              type="button"
              aria-label={showPw ? 'Hide password' : 'Show password'}
              title={showPw ? 'Hide password' : 'Show password'}
              onClick={() => setShowPw(!showPw)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-obsidian/45 hover:text-obsidian"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <button type="submit" disabled={busy} className="btn-primary w-full py-3 text-xs uppercase tracking-[0.16em]">
          {busy ? 'Signing in…' : 'Sign In'} <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      {/* Quick Demo Accounts */}
      <div className="mt-6 rounded-sm border border-gold/40 bg-gold-soft/60 p-3.5">
        <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-gold-dark">
          Quick-Fill Demo Credentials
        </p>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <button type="button" onClick={() => quickFill('admin@stylelane.com', 'Admin@123')} className="flex items-center gap-1.5 rounded-sm border border-sand bg-white px-2.5 py-1.5 font-medium hover:border-obsidian">
            <ShieldCheck className="h-3.5 w-3.5 text-gold-dark" /> Admin
          </button>
          <button type="button" onClick={() => quickFill('manager@stylelane.com', 'Manager@123')} className="flex items-center gap-1.5 rounded-sm border border-sand bg-white px-2.5 py-1.5 font-medium hover:border-obsidian">
            <Briefcase className="h-3.5 w-3.5 text-gold-dark" /> Manager
          </button>
          <button type="button" onClick={() => quickFill('vendor@stylelane.com', 'Vendor@123')} className="flex items-center gap-1.5 rounded-sm border border-sand bg-white px-2.5 py-1.5 font-medium hover:border-obsidian">
            <Store className="h-3.5 w-3.5 text-gold-dark" /> Vendor
          </button>
          <button type="button" onClick={() => quickFill('customer@stylelane.com', 'Customer@123')} className="flex items-center gap-1.5 rounded-sm border border-sand bg-white px-2.5 py-1.5 font-medium hover:border-obsidian">
            <UserCheck className="h-3.5 w-3.5 text-gold-dark" /> Customer
          </button>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-2 border-t border-sand pt-4 text-center text-xs text-obsidian/65">
        <p>New to StyleLane? <Link to="/register" className="font-semibold text-gold-dark hover:underline">Create a customer account</Link></p>
        <p>Own a fashion brand? <Link to="/vendor/register" className="font-semibold text-obsidian hover:underline">Register as a Vendor</Link></p>
      </div>
    </AuthShell>
  );
};

export const RegisterCustomerPage: React.FC = () => {
  const { registerCustomer } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      const res = await registerCustomer(form);
      toast.success('Account created! Welcome to StyleLane.');
      navigate(res.redirectTo);
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not create account.');
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Create Account" subtitle="Join StyleLane for exclusive edits, wishlists, and 100 bonus loyalty points.">
      {errorMsg && (
        <div role="alert" className="mb-4 flex items-start gap-2 rounded-sm border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">Full Name</label>
          <input required className="input-luxury" value={form.name} onChange={(e) => { setForm({ ...form, name: e.target.value }); setErrorMsg(''); }} placeholder="Priya Sharma" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">Email Address</label>
          <input type="email" required className="input-luxury" value={form.email} onChange={(e) => { setForm({ ...form, email: e.target.value }); setErrorMsg(''); }} placeholder="priya@example.com" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">Phone Number</label>
          <input className="input-luxury" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+91 98765 43210" />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-obsidian/70">Password</label>
          <div className="relative">
            <input type={showPw ? 'text' : 'password'} required minLength={6} className="input-luxury pr-10" value={form.password} onChange={(e) => { setForm({ ...form, password: e.target.value }); setErrorMsg(''); }} placeholder="Minimum 6 characters" />
            <button type="button" aria-label={showPw ? 'Hide password' : 'Show password'} onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-obsidian/45 hover:text-obsidian">
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <button type="submit" disabled={busy} className="btn-gold w-full py-3 text-xs uppercase tracking-[0.16em]">
          {busy ? 'Creating Account…' : 'Create Customer Account'}
        </button>
      </form>
      <p className="mt-5 text-center text-xs text-obsidian/65">
        Already have an account? <Link to="/login" className="font-semibold text-gold-dark hover:underline">Sign In</Link>
      </p>
    </AuthShell>
  );
};

export const RegisterVendorPage: React.FC = () => {
  const { registerVendor } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    store_name: '',
    business_email: '',
    gst_number: '',
    address: '',
    description: '',
    payout_upi: '',
  });
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      const res = await registerVendor(form);
      toast.success('Vendor application submitted! Pending Admin approval.');
      navigate(res.redirectTo);
    } catch (err: any) {
      setErrorMsg(err.message || 'Could not submit vendor application.');
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Vendor Registration" subtitle="Apply to sell on StyleLane. Stores & products require Admin approval.">
      {errorMsg && (
        <div role="alert" className="mb-3 flex items-start gap-2 rounded-sm border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-obsidian/70">Owner Name *</label>
            <input required className="input-luxury py-2" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-obsidian/70">Store / Brand Name *</label>
            <input required className="input-luxury py-2" value={form.store_name} onChange={(e) => setForm({ ...form, store_name: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-obsidian/70">Login Email *</label>
            <input type="email" required className="input-luxury py-2" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-obsidian/70">Phone *</label>
            <input required className="input-luxury py-2" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-obsidian/70">GST Number</label>
            <input className="input-luxury py-2" value={form.gst_number} onChange={(e) => setForm({ ...form, gst_number: e.target.value })} placeholder="29AAAAA0000A1Z5" />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-obsidian/70">Payout UPI</label>
            <input className="input-luxury py-2" value={form.payout_upi} onChange={(e) => setForm({ ...form, payout_upi: e.target.value })} placeholder="brand@upi" />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-obsidian/70">Studio Address</label>
          <input className="input-luxury py-2" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-obsidian/70">Brand Description</label>
          <textarea rows={2} className="input-luxury py-2" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-obsidian/70">Account Password *</label>
          <div className="relative">
            <input type={showPw ? 'text' : 'password'} required minLength={6} className="input-luxury py-2 pr-10" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <button type="button" aria-label={showPw ? 'Hide password' : 'Show password'} onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-obsidian/45 hover:text-obsidian">
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>
        <button type="submit" disabled={busy} className="btn-primary w-full py-3 text-xs uppercase tracking-[0.16em]">
          {busy ? 'Submitting Application…' : 'Submit Vendor Application'}
        </button>
      </form>
      <p className="mt-4 text-center text-xs text-obsidian/65">
        Already registered? <Link to="/login" className="font-semibold text-gold-dark hover:underline">Sign In</Link>
      </p>
    </AuthShell>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [resetUrl, setResetUrl] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.post('/auth/forgot-password', { email });
      toast.success(res.message);
      if (res.resetUrl) setResetUrl(res.resetUrl);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Reset Password" subtitle="Enter your email to receive a secure password reset link.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          type="email"
          required
          className="input-luxury"
          placeholder="Registered email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <button type="submit" disabled={busy} className="btn-primary w-full py-3 text-xs uppercase tracking-[0.16em]">
          {busy ? 'Generating…' : 'Send Reset Link'}
        </button>
      </form>
      {resetUrl && (
        <div className="mt-4 rounded-sm border border-gold bg-gold-soft p-3 text-xs">
          <p className="font-semibold text-obsidian">Demo Reset Link Ready:</p>
          <Link to={resetUrl} className="mt-1 inline-block font-semibold text-gold-dark underline break-all">
            Click here to reset your password →
          </Link>
        </div>
      )}
      <p className="mt-5 text-center text-xs"><Link to="/login" className="text-gold-dark hover:underline">Back to Sign In</Link></p>
    </AuthShell>
  );
};

export const ResetPasswordPage: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const toast = useToast();
  const navigate = useNavigate();
  const [newPassword, setNewPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      toast.success('Password reset successfully! Please sign in.');
      navigate('/login');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Set New Password" subtitle="Choose a strong new password for your StyleLane account.">
      <form onSubmit={handleSubmit} className="space-y-4">
        <input
          type="password"
          required
          minLength={6}
          className="input-luxury"
          placeholder="New password (min 6 characters)"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <button type="submit" disabled={busy || !token} className="btn-gold w-full py-3 text-xs uppercase tracking-[0.16em]">
          {busy ? 'Updating…' : 'Update Password'}
        </button>
      </form>
    </AuthShell>
  );
};
