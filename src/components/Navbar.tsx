import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Heart,
  ShoppingBag,
  User,
  Menu,
  X,
  ChevronDown,
  LogOut,
  LayoutDashboard,
  Bell,
  Package,
} from 'lucide-react';
import { api, formatCurrency, roleHomePath } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const Navbar: React.FC = () => {
  const { user, cartCount, wishlistIds, unreadNotifications, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<any[]>([]);
  const [stripText, setStripText] = useState('Complimentary Express Shipping over ₹1,999 · Use code WELCOME15 for 15% Off');
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [showResults, setShowResults] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [activeMega, setActiveMega] = useState<string | null>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.get('/catalog/categories').then((res) => setCategories(res.categories || [])).catch(() => {});
    api.get('/catalog/banners').then((res) => {
      const strip = (res.banners || []).find((b: any) => b.placement === 'strip');
      if (strip?.title) setStripText(strip.title);
    }).catch(() => {});
  }, []);

  // Debounced live search
  useEffect(() => {
    const q = searchTerm.trim();
    if (q.length < 2) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      api.get(`/catalog/products?q=${encodeURIComponent(q)}&limit=6`)
        .then((res) => {
          setSearchResults(res.products || []);
          setShowResults(true);
        })
        .catch(() => {});
    }, 220);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowResults(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowResults(false);
    setMobileOpen(false);
    navigate(`/shop${searchTerm.trim() ? `?q=${encodeURIComponent(searchTerm.trim())}` : ''}`);
  };

  const handleLogout = async () => {
    await logout();
    setUserMenuOpen(false);
    toast.success('Signed out successfully');
    navigate('/');
  };

  const navGroups = [
    { label: 'Men', slug: 'men', to: '/shop?gender=men' },
    { label: 'Women', slug: 'women', to: '/shop?gender=women' },
    { label: 'Kids', slug: 'kids-wear', to: '/shop?category=kids-wear' },
    { label: 'Footwear', slug: 'footwear', to: '/shop?category=footwear' },
    { label: 'Beauty', slug: 'beauty-accessories', to: '/shop?category=beauty-accessories' },
    { label: 'Seasonal', slug: 'seasonal-collections', to: '/shop?category=seasonal-collections' },
  ];

  const activeCategoryObj = categories.find((c) => c.slug === activeMega);

  return (
    <header className="sticky top-0 z-50 border-b border-sand bg-white/95 backdrop-blur-md">
      {/* Announcement strip */}
      <div className="bg-obsidian px-4 py-1.5 text-center text-[11px] tracking-[0.14em] text-ivory">
        <span className="text-gold-light">{stripText}</span>
      </div>

      {/* Main bar */}
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 sm:gap-4 px-2.5 sm:px-6 lg:px-8">
        {/* Left: mobile menu + logo */}
        <div className="flex items-center gap-1.5 sm:gap-3 min-w-0">
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-sm p-1.5 text-obsidian hover:bg-ivory-warm lg:hidden shrink-0"
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link to="/" className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-sm bg-obsidian font-serif text-base sm:text-lg font-bold text-gold">
              S
            </span>
            <div className="leading-none">
              <span className="font-serif text-lg sm:text-xl font-bold tracking-wider text-obsidian">
                STYLE<span className="text-gold-dark">LANE</span>
              </span>
              <span className="hidden sm:block text-[8px] font-medium uppercase tracking-[0.34em] text-obsidian/50">
                Atelier &amp; Market
              </span>
            </div>
          </Link>
        </div>

        {/* Center nav (desktop) */}
        <nav className="hidden lg:flex items-center gap-0.5 shrink-0" onMouseLeave={() => setActiveMega(null)}>
          {navGroups.map((g) => (
            <div key={g.slug} onMouseEnter={() => setActiveMega(g.slug)} className="relative">
              <Link
                to={g.to}
                className={`flex items-center gap-0.5 px-2.5 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] whitespace-nowrap transition-colors ${
                  activeMega === g.slug ? 'text-gold-dark' : 'text-obsidian/80 hover:text-gold-dark'
                }`}
              >
                {g.label}
                <ChevronDown className="h-3 w-3 opacity-50" />
              </Link>
            </div>
          ))}
          <Link
            to="/shop?specialOffer=true"
            className="px-2.5 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] whitespace-nowrap text-gold-dark hover:text-obsidian transition-colors"
          >
            Offers
          </Link>
        </nav>

        {/* Search bar (desktop) */}
        <div ref={searchRef} className="relative hidden md:block min-w-[180px] flex-1 max-w-[260px] xl:max-w-xs">
          <form onSubmit={handleSearchSubmit}>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-obsidian/40" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onFocus={() => searchResults.length > 0 && setShowResults(true)}
              placeholder="Search styles, brands…"
              className="w-full rounded-full border border-sand-deep bg-ivory py-1.5 pl-9 pr-4 text-xs text-obsidian placeholder:text-obsidian/40 focus:border-gold focus:bg-white focus:outline-none focus:ring-2 focus:ring-gold/15"
            />
          </form>
          {showResults && searchResults.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-2 overflow-hidden rounded-md border border-sand bg-white shadow-luxury z-50">
              {searchResults.map((p) => (
                <Link
                  key={p.id}
                  to={`/product/${p.slug || p.id}`}
                  onClick={() => setShowResults(false)}
                  className="flex items-center gap-3 px-3 py-2 hover:bg-ivory-warm transition-colors border-b border-sand/50 last:border-0"
                >
                  <img
                    src={p.primary_image}
                    alt={p.name}
                    className="h-10 w-8 rounded-sm object-cover bg-ivory-warm"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-medium text-obsidian">{p.name}</p>
                    <p className="text-[11px] text-obsidian/50">{p.brand} · {formatCurrency(p.selling_price)}</p>
                  </div>
                </Link>
              ))}
              <button
                onClick={handleSearchSubmit}
                className="block w-full bg-ivory py-2 text-center text-[11px] font-semibold uppercase tracking-wider text-gold-dark hover:bg-gold-soft"
              >
                View all results for “{searchTerm}”
              </button>
            </div>
          )}
        </div>

        {/* Right actions */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <Link
            to={user ? '/account/wishlist' : '/login'}
            className="relative rounded-full p-1.5 sm:p-2 text-obsidian/80 hover:bg-ivory-warm hover:text-gold-dark transition-colors"
            title="Wishlist"
          >
            <Heart className="h-5 w-5" />
            {wishlistIds.length > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-gold px-1 text-[10px] font-bold text-obsidian">
                {wishlistIds.length}
              </span>
            )}
          </Link>

          <Link
            to="/cart"
            className="relative rounded-full p-1.5 sm:p-2 text-obsidian/80 hover:bg-ivory-warm hover:text-gold-dark transition-colors"
            title="Shopping Bag"
          >
            <ShoppingBag className="h-5 w-5" />
            {cartCount > 0 && (
              <span className="absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-obsidian px-1 text-[10px] font-bold text-gold-light">
                {cartCount}
              </span>
            )}
          </Link>

          {user ? (
            <div className="relative">
              <button
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                className="flex items-center gap-2 rounded-full border border-sand-deep bg-ivory py-1 pl-1.5 pr-3 text-xs font-medium text-obsidian hover:border-gold transition-colors"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-obsidian text-[11px] font-semibold text-gold">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="hidden sm:inline max-w-[90px] truncate">{user.name.split(' ')[0]}</span>
                {unreadNotifications > 0 && (
                  <span className="h-2 w-2 rounded-full bg-gold-dark" />
                )}
              </button>

              {userMenuOpen && (
                <div
                  className="absolute right-0 top-full mt-2 w-56 overflow-hidden rounded-md border border-sand bg-white shadow-luxury z-50"
                  onMouseLeave={() => setUserMenuOpen(false)}
                >
                  <div className="border-b border-sand bg-ivory px-4 py-3">
                    <p className="truncate text-sm font-semibold text-obsidian">{user.name}</p>
                    <p className="truncate text-xs text-obsidian/55">{user.email}</p>
                    <span className="mt-1.5 inline-block rounded-full bg-obsidian px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold-light">
                      {user.role}
                    </span>
                  </div>
                  <div className="py-1.5 text-sm">
                    {user.role !== 'customer' && (
                      <Link
                        to={roleHomePath(user.role)}
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-obsidian hover:bg-ivory-warm"
                      >
                        <LayoutDashboard className="h-4 w-4 text-gold-dark" />
                        {user.role.charAt(0).toUpperCase() + user.role.slice(1)} Dashboard
                      </Link>
                    )}
                    <Link
                      to="/account"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-obsidian hover:bg-ivory-warm"
                    >
                      <User className="h-4 w-4 text-gold-dark" />
                      My Profile
                    </Link>
                    <Link
                      to="/account/orders"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-obsidian hover:bg-ivory-warm"
                    >
                      <Package className="h-4 w-4 text-gold-dark" />
                      My Orders
                    </Link>
                    <Link
                      to="/account/notifications"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center justify-between px-4 py-2 text-obsidian hover:bg-ivory-warm"
                    >
                      <span className="flex items-center gap-2.5">
                        <Bell className="h-4 w-4 text-gold-dark" />
                        Notifications
                      </span>
                      {unreadNotifications > 0 && (
                        <span className="rounded-full bg-gold px-1.5 py-0.5 text-[10px] font-bold text-obsidian">
                          {unreadNotifications}
                        </span>
                      )}
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 border-t border-sand/60 px-4 py-2 text-left text-red-600 hover:bg-red-50 mt-1"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <Link to="/login" className="btn-outline whitespace-nowrap px-2.5 sm:px-3.5 py-1.5 text-xs">
                Sign In
              </Link>
              <Link to="/register" className="btn-primary hidden sm:inline-flex whitespace-nowrap px-3.5 py-1.5 text-xs">
                Register
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Mega-menu dropdown */}
      {activeCategoryObj && activeCategoryObj.children?.length > 0 && (
        <div
          onMouseEnter={() => setActiveMega(activeCategoryObj.slug)}
          onMouseLeave={() => setActiveMega(null)}
          className="absolute left-0 right-0 hidden border-t border-sand bg-white shadow-luxury lg:block"
        >
          <div className="mx-auto grid max-w-7xl grid-cols-12 gap-8 px-8 py-7">
            <div className="col-span-3">
              <p className="section-kicker">{activeCategoryObj.name} Atelier</p>
              <h4 className="mt-1 font-serif text-xl font-semibold text-obsidian">
                {activeCategoryObj.name}
              </h4>
              <p className="mt-2 text-xs leading-relaxed text-obsidian/65">
                {activeCategoryObj.description}
              </p>
              <Link
                to={activeCategoryObj.gender === 'men' || activeCategoryObj.gender === 'women'
                  ? `/shop?gender=${activeCategoryObj.gender}`
                  : `/shop?category=${activeCategoryObj.slug}`}
                onClick={() => setActiveMega(null)}
                className="btn-gold mt-4 px-4 py-2 text-xs"
              >
                Explore All {activeCategoryObj.name}
              </Link>
            </div>
            <div className="col-span-9 grid grid-cols-4 gap-x-6 gap-y-2.5">
              {activeCategoryObj.children.map((sub: any) => (
                <Link
                  key={sub.id}
                  to={`/shop?sub=${sub.slug}`}
                  onClick={() => setActiveMega(null)}
                  className="text-sm text-obsidian/75 hover:text-gold-dark hover:translate-x-0.5 transition-all"
                >
                  {sub.name}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-sand bg-white px-4 py-4 lg:hidden">
          <form onSubmit={handleSearchSubmit} className="relative mb-4">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-obsidian/40" />
            <input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search products, brands…"
              className="input-luxury py-2 pl-9"
            />
          </form>
          <div className="grid grid-cols-2 gap-2">
            {navGroups.map((g) => (
              <Link
                key={g.slug}
                to={g.to}
                onClick={() => setMobileOpen(false)}
                className="rounded-sm border border-sand px-3 py-2 text-xs font-semibold uppercase tracking-wider text-obsidian hover:bg-ivory-warm"
              >
                {g.label}
              </Link>
            ))}
            <Link
              to="/shop?specialOffer=true"
              onClick={() => setMobileOpen(false)}
              className="rounded-sm border border-gold bg-gold-soft px-3 py-2 text-xs font-semibold uppercase tracking-wider text-gold-dark"
            >
              Special Offers
            </Link>
            <Link
              to="/vendor/register"
              onClick={() => setMobileOpen(false)}
              className="rounded-sm border border-obsidian bg-obsidian px-3 py-2 text-xs font-semibold uppercase tracking-wider text-gold-light"
            >
              Sell on StyleLane
            </Link>
            {!user && (
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="col-span-2 rounded-sm bg-gold px-3 py-2 text-center text-xs font-semibold uppercase tracking-wider text-obsidian"
              >
                Create Customer Account
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
