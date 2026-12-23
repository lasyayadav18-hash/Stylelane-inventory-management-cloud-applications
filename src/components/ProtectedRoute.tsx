import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { roleHomePath } from '../lib/api';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: Array<'admin' | 'manager' | 'vendor' | 'customer'>;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-ivory">
        <div className="flex flex-col items-center gap-3 text-obsidian/60">
          <Loader2 className="h-7 w-7 animate-spin text-gold-dark" />
          <p className="text-sm tracking-wide">Verifying access…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const home = roleHomePath(user.role);
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center bg-ivory px-6 text-center">
        <div className="max-w-md rounded-md border border-sand bg-white p-8 shadow-card">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="font-serif text-2xl font-semibold text-obsidian">Unauthorized Access</h2>
          <p className="mt-2 text-sm text-obsidian/70">
            Your account role (<strong className="uppercase">{user.role}</strong>) does not have permission to open this dashboard.
          </p>
          <a href={home} className="btn-primary mt-6">
            Go to Your Dashboard
          </a>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
