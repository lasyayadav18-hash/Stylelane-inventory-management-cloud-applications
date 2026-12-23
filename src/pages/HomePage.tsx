import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, ChevronLeft, ChevronRight, Tag } from 'lucide-react';
import { api } from '../lib/api';
import { ProductCard } from '../components/ProductCard';
import { FashionImage } from '../components/FashionImage';

export const HomePage: React.FC = () => {
  const [banners, setBanners] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [trending, setTrending] = useState<any[]>([]);
  const [newArrivals, setNewArrivals] = useState<any[]>([]);
  const [bestSellers, setBestSellers] = useState<any[]>([]);
  const [offers, setOffers] = useState<any[]>([]);
  const [coupons, setCoupons] = useState<any[]>([]);
  const [heroIdx, setHeroIdx] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/catalog/banners'),
      api.get('/catalog/categories'),
      api.get('/catalog/products?trending=true&limit=8'),
      api.get('/catalog/products?newArrival=true&limit=8'),
      api.get('/catalog/products?bestSeller=true&limit=8'),
      api.get('/catalog/products?specialOffer=true&limit=4'),
      api.get('/catalog/coupons/active'),
    ])
      .then(([b, c, t, n, bs, o, cp]) => {
        setBanners(b.banners || []);
        setCategories(c.categories || []);
        setTrending(t.products || []);
        setNewArrivals(n.products || []);
        setBestSellers(bs.products || []);
        setOffers(o.products || []);
        setCoupons(cp.coupons || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const heroBanners = banners.filter((b) => b.placement === 'hero');
  const promoBanners = banners.filter((b) => b.placement === 'promo');

  useEffect(() => {
    if (heroBanners.length <= 1) return;
    const t = setInterval(() => setHeroIdx((i) => (i + 1) % heroBanners.length), 6000);
    return () => clearInterval(t);
  }, [heroBanners.length]);

  const activeHero = heroBanners[heroIdx] || {
    title: 'Autumn / Winter Atelier Edit',
    subtitle: 'Architectural silhouettes in obsidian wool, raw ivory silk, and warm camel tailoring crafted for effortless presence.',
    badge_text: 'NEW SEASON 2026',
    cta_text: 'Explore Collection',
    cta_link: '/shop',
    image_url: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1600&q=85',
  };

  return (
    <div className="bg-ivory">
      {/* HERO CAROUSEL */}
      <section className="relative h-[540px] sm:h-[600px] w-full overflow-hidden bg-obsidian">
        <FashionImage
          src={activeHero.image_url}
          alt={activeHero.title}
          className="absolute inset-0 h-full w-full object-cover object-center opacity-75 transition-all duration-700"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-obsidian/90 via-obsidian/55 to-obsidian/15" />

        <div className="relative z-10 mx-auto flex h-full max-w-7xl items-center px-14 sm:px-16 lg:px-20">
          <div className="max-w-xl text-ivory">
            {activeHero.badge_text && (
              <span className="inline-flex items-center gap-2 rounded-full border border-gold/50 bg-obsidian/50 px-3.5 py-1 text-[10px] font-semibold uppercase tracking-[0.26em] text-gold-light backdrop-blur-sm">
                <Sparkles className="h-3 w-3 text-gold" />
                {activeHero.badge_text}
              </span>
            )}
            <h1 className="mt-5 font-serif text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              {activeHero.title}
            </h1>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-ivory/80 sm:text-base">
              {activeHero.subtitle}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link to={activeHero.cta_link || '/shop'} className="btn-gold px-7 py-3 text-xs uppercase tracking-[0.16em]">
                {activeHero.cta_text || 'Explore Collection'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/shop?newArrival=true"
                className="inline-flex items-center gap-2 rounded-sm border border-ivory/40 px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-ivory backdrop-blur-sm transition hover:bg-ivory hover:text-obsidian"
              >
                New Arrivals
              </Link>
            </div>
          </div>
        </div>

        {heroBanners.length > 1 && (
          <>
            <button
              onClick={() => setHeroIdx((i) => (i - 1 + heroBanners.length) % heroBanners.length)}
              className="absolute left-3 z-20 top-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-obsidian/50 p-2 text-ivory backdrop-blur-sm hover:bg-gold hover:text-obsidian transition"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={() => setHeroIdx((i) => (i + 1) % heroBanners.length)}
              className="absolute right-3 z-20 top-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-obsidian/50 p-2 text-ivory backdrop-blur-sm hover:bg-gold hover:text-obsidian transition"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
            <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-2">
              {heroBanners.map((_, idx) => (
                <button
                  key={idx}
                  onClick={() => setHeroIdx(idx)}
                  className={`h-1.5 rounded-full transition-all ${idx === heroIdx ? 'w-8 bg-gold' : 'w-2 bg-ivory/40'}`}
                />
              ))}
            </div>
          </>
        )}
      </section>

      {/* ACTIVE COUPON RIBBON */}
      {coupons.length > 0 && (
        <section className="border-b border-sand bg-white">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-4 px-4 py-4 sm:gap-8">
            {coupons.slice(0, 3).map((c) => (
              <div key={c.code} className="flex items-center gap-2 text-xs text-obsidian/80">
                <Tag className="h-3.5 w-3.5 text-gold-dark" />
                <span className="rounded-sm bg-gold-soft px-2 py-0.5 font-mono font-bold text-gold-dark border border-gold/40">
                  {c.code}
                </span>
                <span>{c.description}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* SHOP BY CATEGORY */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="section-kicker">Curated Departments</p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-obsidian">Shop by Category</h2>
          </div>
          <Link to="/shop" className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark hover:text-obsidian">
            View Full Catalog <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {categories.map((cat) => (
            <Link
              key={cat.id}
              to={cat.gender === 'men' || cat.gender === 'women' ? `/shop?gender=${cat.gender}` : `/shop?category=${cat.slug}`}
              className="group relative overflow-hidden rounded-sm border border-sand bg-white transition hover:border-gold hover:shadow-luxury"
            >
              <div className="aspect-[4/5] w-full overflow-hidden bg-ivory-warm">
                <FashionImage
                  src={cat.image}
                  alt={cat.name}
                  category={`${cat.product_count || 0} Styles`}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian/80 via-obsidian/15 to-transparent" />
              </div>
              <div className="absolute inset-x-0 bottom-0 p-3.5 text-ivory">
                <p className="font-serif text-base font-semibold leading-tight">{cat.name}</p>
                <p className="text-[10px] uppercase tracking-wider text-gold-light">
                  {cat.product_count || 0} Pieces
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* TRENDING PRODUCTS */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="section-kicker">Most Coveted Now</p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-obsidian">Trending Edit</h2>
          </div>
          <Link to="/shop?trending=true" className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark hover:text-obsidian">
            Shop Trending <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="aspect-[3/4] animate-pulse rounded-sm bg-sand/50" />
            ))}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
            {trending.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* SPLIT PROMO BANNERS (MEN vs WOMEN) */}
      {promoBanners.length >= 2 && (
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            {promoBanners.slice(0, 2).map((b) => (
              <Link
                key={b.id}
                to={b.cta_link || '/shop'}
                className="group relative h-[360px] overflow-hidden rounded-sm bg-obsidian"
              >
                <FashionImage
                  src={b.image_url}
                  alt={b.title}
                  className="h-full w-full object-cover opacity-80 transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian/90 via-obsidian/30 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-8 text-ivory">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.26em] text-gold-light">
                    {b.badge_text}
                  </span>
                  <h3 className="mt-1 font-serif text-3xl font-bold">{b.title}</h3>
                  <p className="mt-2 max-w-sm text-xs leading-relaxed text-ivory/75">{b.subtitle}</p>
                  <span className="mt-4 inline-flex items-center gap-2 border-b border-gold pb-0.5 text-xs font-semibold uppercase tracking-[0.18em] text-gold-light">
                    {b.cta_text} <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* NEW ARRIVALS */}
      <section className="border-y border-sand bg-ivory-warm/70 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="section-kicker">Just Landed</p>
              <h2 className="mt-1 font-serif text-3xl font-bold text-obsidian">New Arrivals</h2>
            </div>
            <Link to="/shop?newArrival=true" className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark hover:text-obsidian">
              Explore New <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
            {newArrivals.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      </section>

      {/* BEST SELLERS */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="section-kicker">Customer Icons</p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-obsidian">Best Sellers</h2>
          </div>
          <Link to="/shop?bestSeller=true" className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.16em] text-gold-dark hover:text-obsidian">
            View All Best Sellers <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
          {bestSellers.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* SPECIAL OFFERS */}
      {offers.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
          <div className="rounded-md border border-gold/40 bg-white p-6 sm:p-10 shadow-card">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-sand pb-6">
              <div>
                <p className="section-kicker">Limited-Time Privileges</p>
                <h2 className="mt-1 font-serif text-3xl font-bold text-obsidian">Special Offers</h2>
              </div>
              <Link to="/shop?specialOffer=true" className="btn-gold px-5 py-2 text-xs uppercase tracking-[0.14em]">
                Shop All Offers
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-4">
              {offers.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* VENDOR CALLOUT */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-md bg-obsidian px-6 py-14 text-center text-ivory sm:px-14">
          <div className="mx-auto max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-gold">
              StyleLane Marketplace
            </p>
            <h2 className="mt-3 font-serif text-3xl font-bold sm:text-4xl">
              Showcase Your Fashion House on StyleLane
            </h2>
            <p className="mt-3 text-sm text-ivory/70">
              Join our curated network of approved independent designers and heritage weavers. Manage your catalog, real-time inventory, orders, commissions, and payouts from one sleek vendor studio.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link to="/vendor/register" className="btn-gold px-7 py-3 text-xs uppercase tracking-[0.16em]">
                Apply as a Vendor
              </Link>
              <Link to="/login" className="inline-flex items-center rounded-sm border border-ivory/30 px-6 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-ivory hover:bg-ivory/10">
                Partner Sign In
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
