import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ShieldCheck, Truck, RotateCcw, Award } from 'lucide-react';

const FLUSH_ROUTES = ['/login', '/register', '/vendor/register', '/forgot-password', '/reset-password'];

export const Footer: React.FC = () => {
  const { pathname } = useLocation();
  const flush = FLUSH_ROUTES.includes(pathname);
  return (
    <footer className={`${flush ? 'mt-0' : 'mt-20'} border-t border-obsidian/10 bg-obsidian text-ivory`}>
      {/* Service highlights */}
      <div className="border-b border-white/10">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-8 sm:px-6 md:grid-cols-4 lg:px-8">
          {[
            { icon: Truck, title: 'Express Delivery', desc: 'Free above ₹1,999 pan-India' },
            { icon: RotateCcw, title: '14-Day Returns', desc: 'Easy pickup & instant exchanges' },
            { icon: ShieldCheck, title: 'Verified Checkout', desc: 'Razorpay-ready secure payments' },
            { icon: Award, title: 'Curated Vendors', desc: 'Admin-approved luxury labels' },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-gold/40 bg-gold/10 text-gold">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-ivory">{title}</p>
                <p className="text-xs text-ivory/55">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 py-14 sm:px-6 md:grid-cols-4 lg:px-8">
        <div>
          <span className="font-serif text-2xl font-bold tracking-wider">
            STYLE<span className="text-gold">LANE</span>
          </span>
          <p className="mt-3 text-sm leading-relaxed text-ivory/60">
            A multi-vendor luxury fashion house bringing contemporary tailoring, heritage Indian weaves, fine accessories, and real-time inventory mastery under one roof.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Collections</h4>
          <ul className="mt-4 space-y-2 text-sm text-ivory/70">
            <li><Link to="/shop?gender=men" className="hover:text-gold transition">Men’s Atelier</Link></li>
            <li><Link to="/shop?gender=women" className="hover:text-gold transition">Women’s Studio</Link></li>
            <li><Link to="/shop?sub=women-sarees" className="hover:text-gold transition">Banarasi Sarees</Link></li>
            <li><Link to="/shop?category=kids-wear" className="hover:text-gold transition">Kids Wear</Link></li>
            <li><Link to="/shop?category=seasonal-collections" className="hover:text-gold transition">Seasonal Editions</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Customer Care</h4>
          <ul className="mt-4 space-y-2 text-sm text-ivory/70">
            <li><Link to="/account/orders" className="hover:text-gold transition">Track Your Order</Link></li>
            <li><Link to="/account/wishlist" className="hover:text-gold transition">Wishlist</Link></li>
            <li><Link to="/cart" className="hover:text-gold transition">Shopping Bag</Link></li>
            <li><Link to="/login" className="hover:text-gold transition">Member Sign In</Link></li>
            <li><Link to="/forgot-password" className="hover:text-gold transition">Reset Password</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">Partner With Us</h4>
          <p className="mt-4 text-sm text-ivory/60">
            Launch your fashion label on StyleLane with an independent vendor portal, analytics, and automated payouts.
          </p>
          <Link to="/vendor/register" className="btn-gold mt-4 px-4 py-2 text-xs">
            Become a Vendor
          </Link>
        </div>
      </div>

      <div className="border-t border-white/10 px-4 py-5 text-center text-xs text-ivory/45">
        © {new Date().getFullYear()} StyleLane Multi-Role Fashion E-Commerce &amp; Inventory Platform. All rights reserved.
      </div>
    </footer>
  );
};
