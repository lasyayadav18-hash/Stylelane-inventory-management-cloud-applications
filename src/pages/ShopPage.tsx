import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SlidersHorizontal, X, Search, RotateCcw } from 'lucide-react';
import { api } from '../lib/api';
import { ProductCard } from '../components/ProductCard';

export const ShopPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState<any[]>([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [categories, setCategories] = useState<any[]>([]);
  const [facets, setFacets] = useState<any>({ brands: [], sizes: [], colors: [] });
  const [loading, setLoading] = useState(true);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  const q = searchParams.get('q') || '';
  const gender = searchParams.get('gender') || '';
  const category = searchParams.get('category') || '';
  const sub = searchParams.get('sub') || '';
  const brand = searchParams.get('brand') || '';
  const size = searchParams.get('size') || '';
  const color = searchParams.get('color') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const minRating = searchParams.get('minRating') || '';
  const minDiscount = searchParams.get('minDiscount') || '';
  const availability = searchParams.get('availability') || '';
  const sort = searchParams.get('sort') || 'featured';
  const page = Number(searchParams.get('page') || 1);

  const [localQ, setLocalQ] = useState(q);
  useEffect(() => setLocalQ(q), [q]);

  useEffect(() => {
    Promise.all([api.get('/catalog/categories'), api.get('/catalog/facets')])
      .then(([c, f]) => {
        setCategories(c.categories || []);
        setFacets(f || { brands: [], sizes: [], colors: [] });
      })
      .catch(() => {});
  }, []);

  const fetchProducts = useCallback(() => {
    setLoading(true);
    const qs = searchParams.toString();
    api
      .get(`/catalog/products?${qs}${qs ? '&' : ''}limit=20`)
      .then((res) => {
        setProducts(res.products || []);
        setPagination(res.pagination || { page: 1, total: 0, totalPages: 1 });
      })
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [searchParams]);

  useEffect(() => {
    fetchProducts();
  }, [fetchProducts]);

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const resetAll = () => {
    setSearchParams({});
  };

  const pageTitle = sub
    ? categories.flatMap((c) => c.children || []).find((s: any) => s.slug === sub)?.name || 'Collection'
    : gender
    ? `${gender.charAt(0).toUpperCase() + gender.slice(1)}'s Collection`
    : category
    ? categories.find((c) => c.slug === category)?.name || 'Collection'
    : searchParams.get('specialOffer')
    ? 'Special Offers'
    : searchParams.get('trending')
    ? 'Trending Edit'
    : searchParams.get('newArrival')
    ? 'New Arrivals'
    : searchParams.get('bestSeller')
    ? 'Best Sellers'
    : 'All Collections';

  const filterSidebar = (
    <div className="space-y-6 text-sm">
      <div className="flex items-center justify-between border-b border-sand pb-3">
        <h3 className="font-serif text-lg font-semibold text-obsidian">Filters</h3>
        <button onClick={resetAll} className="inline-flex items-center gap-1 text-xs font-medium text-gold-dark hover:underline">
          <RotateCcw className="h-3 w-3" /> Reset
        </button>
      </div>

      {/* Gender */}
      <div>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-obsidian/60">Gender</p>
        <div className="flex flex-wrap gap-1.5">
          {['', 'men', 'women', 'kids', 'unisex'].map((g) => (
            <button
              key={g || 'all'}
              onClick={() => setFilter('gender', g)}
              className={`rounded-sm border px-2.5 py-1 text-xs capitalize transition ${
                gender === g
                  ? 'border-obsidian bg-obsidian text-gold-light'
                  : 'border-sand-deep bg-white text-obsidian/75 hover:border-gold'
              }`}
            >
              {g || 'All'}
            </button>
          ))}
        </div>
      </div>

      {/* Category & Subcategory */}
      <div>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-obsidian/60">Category</p>
        <select
          className="input-luxury py-2 text-xs"
          value={category}
          onChange={(e) => {
            const next = new URLSearchParams(searchParams);
            if (e.target.value) next.set('category', e.target.value);
            else next.delete('category');
            next.delete('sub');
            next.delete('page');
            setSearchParams(next);
          }}
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>{c.name}</option>
          ))}
        </select>

        {category && (
          <select
            className="input-luxury mt-2 py-2 text-xs"
            value={sub}
            onChange={(e) => setFilter('sub', e.target.value)}
          >
            <option value="">All Subcategories</option>
            {(categories.find((c) => c.slug === category)?.children || []).map((sc: any) => (
              <option key={sc.id} value={sc.slug}>{sc.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Price Range */}
      <div>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-obsidian/60">Price Range (₹)</p>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            placeholder="Min"
            value={minPrice}
            onChange={(e) => setFilter('minPrice', e.target.value)}
            className="input-luxury py-1.5 text-xs"
          />
          <input
            type="number"
            placeholder="Max"
            value={maxPrice}
            onChange={(e) => setFilter('maxPrice', e.target.value)}
            className="input-luxury py-1.5 text-xs"
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[
            ['Under ₹2K', '', '2000'],
            ['₹2K–₹5K', '2000', '5000'],
            ['₹5K+', '5000', ''],
          ].map(([label, mn, mx]) => (
            <button
              key={label}
              onClick={() => {
                const next = new URLSearchParams(searchParams);
                if (mn) next.set('minPrice', mn); else next.delete('minPrice');
                if (mx) next.set('maxPrice', mx); else next.delete('maxPrice');
                next.delete('page');
                setSearchParams(next);
              }}
              className="rounded-sm border border-sand px-2 py-0.5 text-[11px] text-obsidian/70 hover:border-gold"
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Brand */}
      <div>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-obsidian/60">Brand</p>
        <select className="input-luxury py-2 text-xs" value={brand} onChange={(e) => setFilter('brand', e.target.value)}>
          <option value="">All Brands</option>
          {(facets.brands || []).map((b: string) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>
      </div>

      {/* Size */}
      <div>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-obsidian/60">Size</p>
        <div className="flex flex-wrap gap-1.5">
          {(facets.sizes || []).slice(0, 14).map((s: string) => (
            <button
              key={s}
              onClick={() => setFilter('size', size === s ? '' : s)}
              className={`rounded-sm border px-2 py-1 text-[11px] transition ${
                size === s ? 'border-obsidian bg-obsidian text-gold-light' : 'border-sand-deep bg-white hover:border-gold'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Colour */}
      <div>
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-obsidian/60">Colour</p>
        <div className="flex flex-wrap gap-2">
          {(facets.colors || []).slice(0, 18).map((c: any) => (
            <button
              key={c.name}
              title={c.name}
              onClick={() => setFilter('color', color === c.name ? '' : c.name)}
              className={`h-6 w-6 rounded-full border-2 transition ${
                color === c.name ? 'border-gold scale-110 ring-2 ring-gold/30' : 'border-sand-deep hover:border-obsidian'
              }`}
              style={{ backgroundColor: c.hex }}
            />
          ))}
        </div>
      </div>

      {/* Rating & Discount & Availability */}
      <div className="space-y-3">
        <div>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-obsidian/60">Minimum Rating</p>
          <select className="input-luxury py-1.5 text-xs" value={minRating} onChange={(e) => setFilter('minRating', e.target.value)}>
            <option value="">Any Rating</option>
            <option value="4.5">4.5★ &amp; above</option>
            <option value="4">4.0★ &amp; above</option>
            <option value="3.5">3.5★ &amp; above</option>
          </select>
        </div>
        <div>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-obsidian/60">Discount</p>
          <select className="input-luxury py-1.5 text-xs" value={minDiscount} onChange={(e) => setFilter('minDiscount', e.target.value)}>
            <option value="">Any Discount</option>
            <option value="15">15% Off or more</option>
            <option value="25">25% Off or more</option>
            <option value="30">30% Off or more</option>
          </select>
        </div>
        <div>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-obsidian/60">Availability</p>
          <select className="input-luxury py-1.5 text-xs" value={availability} onChange={(e) => setFilter('availability', e.target.value)}>
            <option value="">All Items</option>
            <option value="in_stock">In Stock Only</option>
            <option value="out_of_stock">Out of Stock</option>
          </select>
        </div>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-sand pb-6">
        <div>
          <p className="section-kicker">StyleLane Catalog</p>
          <h1 className="mt-1 font-serif text-3xl font-bold text-obsidian sm:text-4xl">{pageTitle}</h1>
          <p className="mt-1 text-xs text-obsidian/55">{pagination.total} curated style(s) found</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setFilter('q', localQ.trim());
            }}
            className="relative"
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-obsidian/40" />
            <input
              value={localQ}
              onChange={(e) => setLocalQ(e.target.value)}
              placeholder="Refine search…"
              className="input-luxury py-2 pl-9 pr-3 text-xs w-48 sm:w-56"
            />
          </form>

          <select
            value={sort}
            onChange={(e) => setFilter('sort', e.target.value)}
            className="input-luxury w-auto py-2 text-xs font-medium"
          >
            <option value="featured">Sort: Featured</option>
            <option value="newest">Sort: Newest First</option>
            <option value="popular">Sort: Best Sellers</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
            <option value="discount">Biggest Discount</option>
          </select>

          <button
            onClick={() => setMobileFilterOpen(true)}
            className="btn-outline py-2 px-3 text-xs lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" /> Filters
          </button>
        </div>
      </div>

      <div className="mt-8 flex gap-8">
        {/* Desktop filter sidebar */}
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="sticky top-28 rounded-md border border-sand bg-white p-5 shadow-card">
            {filterSidebar}
          </div>
        </aside>

        {/* Product Grid */}
        <div className="flex-1">
          {loading ? (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="aspect-[3/4] animate-pulse rounded-sm bg-sand/50" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-md border border-sand bg-white py-20 text-center">
              <p className="font-serif text-2xl font-semibold text-obsidian">No styles match your filters</p>
              <p className="mt-2 text-sm text-obsidian/60">Try clearing a filter or searching with another keyword.</p>
              <button onClick={resetAll} className="btn-primary mt-6">
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
                {products.map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="mt-10 flex items-center justify-center gap-2">
                  <button
                    disabled={page <= 1}
                    onClick={() => setFilter('page', String(page - 1))}
                    className="btn-outline px-4 py-2 text-xs"
                  >
                    Previous
                  </button>
                  <span className="px-3 text-xs font-medium text-obsidian/70">
                    Page {page} of {pagination.totalPages}
                  </span>
                  <button
                    disabled={page >= pagination.totalPages}
                    onClick={() => setFilter('page', String(page + 1))}
                    className="btn-outline px-4 py-2 text-xs"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile filter drawer */}
      {mobileFilterOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-80 max-w-[85vw] overflow-y-auto bg-white p-5 shadow-luxury">
            <div className="mb-4 flex justify-end">
              <button onClick={() => setMobileFilterOpen(false)} className="rounded-sm p-1 hover:bg-ivory-warm">
                <X className="h-5 w-5" />
              </button>
            </div>
            {filterSidebar}
          </div>
          <div className="flex-1 bg-obsidian/50 backdrop-blur-sm" onClick={() => setMobileFilterOpen(false)} />
        </div>
      )}
    </div>
  );
};
