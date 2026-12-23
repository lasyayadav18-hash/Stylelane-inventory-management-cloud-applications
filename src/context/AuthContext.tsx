import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../lib/api';

export interface UserProfile {
  id: number;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  status: string;
  role: 'admin' | 'manager' | 'vendor' | 'customer';
  created_at?: string;
  vendor?: {
    id: number;
    store_name: string;
    slug: string;
    business_email: string;
    phone: string;
    gst_number: string;
    address: string;
    description: string;
    commission_rate: number;
    approval_status: string;
    rejection_reason: string;
    bank_account_last4: string;
    bank_ifsc: string;
    payout_upi: string;
  } | null;
  customer?: {
    id: number;
    gender: string;
    dob: string;
    loyalty_points: number;
    newsletter_opt_in: number;
  } | null;
  manager?: {
    id: number;
    department: string;
    employee_code: string;
    permissions: Record<string, boolean>;
  } | null;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  cartCount: number;
  wishlistIds: number[];
  unreadNotifications: number;
  login: (email: string, password: string) => Promise<{ user: UserProfile; redirectTo: string }>;
  registerCustomer: (data: { name: string; email: string; password: string; phone?: string }) => Promise<{ user: UserProfile; redirectTo: string }>;
  registerVendor: (data: any) => Promise<{ user: UserProfile; redirectTo: string }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshBadges: () => Promise<void>;
  toggleWishlist: (productId: number) => Promise<boolean>;
  addToCart: (productId: number, variantId: number, quantity?: number) => Promise<any>;
  setCartCount: React.Dispatch<React.SetStateAction<number>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [cartCount, setCartCount] = useState(0);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  const refreshBadges = useCallback(async () => {
    try {
      const [cartRes, wishRes, notifRes] = await Promise.all([
        api.get('/customer/cart'),
        api.get('/customer/wishlist'),
        api.get('/customer/notifications'),
      ]);
      setCartCount(cartRes.itemCount || 0);
      setWishlistIds((wishRes.items || []).map((p: any) => p.id));
      setUnreadNotifications(notifRes.unreadCount || 0);
    } catch {
      // unauthenticated or network error
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await api.get<{ user: UserProfile }>('/auth/me');
      setUser(res.user);
      if (res.user) {
        await refreshBadges();
      }
    } catch {
      setUser(null);
      setCartCount(0);
      setWishlistIds([]);
      setUnreadNotifications(0);
    } finally {
      setLoading(false);
    }
  }, [refreshBadges]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password });
    setUser(res.user);
    await refreshBadges();
    return res;
  };

  const registerCustomer = async (data: { name: string; email: string; password: string; phone?: string }) => {
    const res = await api.post('/auth/register', data);
    setUser(res.user);
    await refreshBadges();
    return res;
  };

  const registerVendor = async (data: any) => {
    const res = await api.post('/auth/register-vendor', data);
    setUser(res.user);
    await refreshBadges();
    return res;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setUser(null);
      setCartCount(0);
      setWishlistIds([]);
      setUnreadNotifications(0);
    }
  };

  const toggleWishlist = async (productId: number) => {
    const res = await api.post<{ saved: boolean }>('/customer/wishlist', { product_id: productId });
    setWishlistIds((prev) =>
      res.saved ? (prev.includes(productId) ? prev : [...prev, productId]) : prev.filter((id) => id !== productId)
    );
    return res.saved;
  };

  const addToCart = async (productId: number, variantId: number, quantity = 1) => {
    const res = await api.post('/customer/cart', { product_id: productId, variant_id: variantId, quantity });
    setCartCount(res.itemCount || 0);
    return res;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        cartCount,
        wishlistIds,
        unreadNotifications,
        login,
        registerCustomer,
        registerVendor,
        logout,
        refreshUser,
        refreshBadges,
        toggleWishlist,
        addToCart,
        setCartCount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
