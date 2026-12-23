import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X, Store, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export interface NavItem {
  label: string;
  to: string;
  icon: React.FC<{ className?: string }>;
  end?: boolean;
  badge?: number;
}

interface DashboardLayoutProps {
  title: string;
  subtitle?: string;
  portalLabel: string;
  navItems: NavItem[];
  children: React.ReactNode;
  headerActions?: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  title,
  subtitle,
  portalLabel,
  navItems,
  children,
  headerActions,
}) => {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out safely');
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-obsidian text-ivory">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-sm bg-gold font-serif text-lg font-bold text-obsidian">
            S
          </span>
          <div className="leading-none">
            <span className="font-serif text-lg font-bold tracking-wider text-ivory">
              STYLE<span className="text-gold">LANE</span>
            </span>
            <span className="block text-[9px] font-semibold uppercase tracking-[0.22em] text-gold-light/80">
              {portalLabel}
            </span>
          </div>
        </Link>
        <button onClick={() => setSidebarOpen(false)} className="text-ivory/60 hover:text-white lg:hidden">
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map(({ label, to, icon: Icon, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) =>
              `flex items-center justify-between rounded-sm px-3.5 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? 'bg-gold text-obsidian shadow-gold'
                  : 'text-ivory/70 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <span className="flex items-center gap-3">
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </span>
            {badge !== undefined && badge > 0 && (
              <span className="rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                {badge}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4 space-y-2">
        <div className="flex items-center gap-3 rounded-sm bg-white/5 px-3 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gold/20 text-sm font-bold text-gold">
            {user?.name?.slice(0, 1).toUpperCase() || 'U'}
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-white">{user?.name}</p>
            <p className="truncate text-[10px] uppercase tracking-wider text-gold-light">
              {user?.role}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Link
            to="/"
            className="flex items-center justify-center gap-1.5 rounded-sm border border-white/15 py-1.5 text-[11px] font-medium text-ivory/80 hover:bg-white/10 hover:text-white"
          >
            <Store className="h-3.5 w-3.5" />
            Storefront
          </Link>
          <Link
            to="/account"
            className="flex items-center justify-center gap-1.5 rounded-sm border border-white/15 py-1.5 text-[11px] font-medium text-ivory/80 hover:bg-white/10 hover:text-white"
          >
            <User className="h-3.5 w-3.5" />
            Profile
          </Link>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-sm border border-red-400/30 bg-red-950/30 py-2 text-xs font-medium text-red-200 hover:bg-red-900/50 transition"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-ivory">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shadow-luxury">{sidebarContent}</div>
          <div className="flex-1 bg-obsidian/50 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-16 flex-wrap items-center justify-between gap-4 border-b border-sand bg-white/95 px-4 py-3 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-sm border border-sand p-2 text-obsidian hover:bg-ivory-warm lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="font-serif text-xl font-bold text-obsidian sm:text-2xl leading-tight">{title}</h1>
              {subtitle && <p className="text-xs text-obsidian/55">{subtitle}</p>}
            </div>
          </div>
          {headerActions && <div className="flex flex-wrap items-center gap-2">{headerActions}</div>}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
};
