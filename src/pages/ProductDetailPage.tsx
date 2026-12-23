import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, Star, ShieldCheck, Truck, RotateCcw, Store, CheckCircle2, ChevronRight } from 'lucide-react';
import { api, formatCurrency, formatDate } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { FashionImage } from '../components/FashionImage';
import { ProductCard } from '../components/ProductCard';
import { StatusBadge } from '../components/StatusBadge';

export const ProductDetailPage: React.FC = () => {
  const { idOrSlug } = useParams();
  const { user, wishlistIds, toggleWishlist, addToCart } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [product, setProduct] = useState<any | null>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [related, setRelated] = useState<any[]>([]);
  const [activeImg, setActiveImg] = useState(0);
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);

  // Review form
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [submittingRev, setSubmittingRev] = useState(false);

  const loadProduct = () => {
    setLoading(true);
    api
      .get(`/catalog/products/${idOrSlug}`)
      .then((res) => {
        const p = res.product;
        setProduct(p);
        setReviews(res.reviews || []);
        setRelated(res.related || []);
        setActiveImg(0);
        const firstInStock = (p.variants || []).find((v: any) => v.stock_qty > 0) || p.variants?.[0];
        if (firstInStock) {
          setSelectedColor(firstInStock.color);
          setSelectedSize(firstInStock.size);
        }
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProduct();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [idOrSlug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-2">
          <div className="aspect-[3/4] animate-pulse rounded-sm bg-sand/50" />
          <div className="space-y-4">
            <div className="h-8 w-2/3 animate-pulse bg-sand/50 rounded-sm" />
            <div className="h-6 w-1/3 animate-pulse bg-sand/50 rounded-sm" />
            <div className="h-24 w-full animate-pulse bg-sand/50 rounded-sm" />
          </div>
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <h2 className="font-serif text-3xl font-bold">Product Not Found</h2>
        <p className="mt-2 text-sm text-obsidian/60">This piece may have been archived or moved.</p>
        <Link to="/shop" className="btn-primary mt-6">Back to Catalog</Link>
      </div>
    );
  }

  const isSaved = wishlistIds.includes(product.id);
  const matchingVariant =
    (product.variants || []).find((v: any) => v.color === selectedColor && v.size === selectedSize) ||
    (product.variants || []).find((v: any) => v.size === selectedSize) ||
    product.variants?.[0];
  const variantStock = matchingVariant?.stock_qty ?? 0;
  const effectivePrice = Number(product.selling_price) + Number(matchingVariant?.price_adjustment || 0);

  const handleAdd = async (buyNow = false) => {
    if (!user) {
      toast.info('Please sign in to continue.');
      navigate('/login');
      return;
    }
    if (!matchingVariant || variantStock <= 0) {
      toast.error('Selected size/colour is currently out of stock.');
      return;
    }
    setAdding(true);
    try {
      await addToCart(product.id, matchingVariant.id, qty);
      if (buyNow) navigate('/cart');
      else toast.success(`Added ${qty} × ${product.name} to your bag`);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setAdding(false);
    }
  };

  const handleWishlist = async () => {
    if (!user) {
      toast.info('Sign in to save to wishlist.');
      navigate('/login');
      return;
    }
    try {
      const saved = await toggleWishlist(product.id);
      toast.success(saved ? 'Saved to wishlist' : 'Removed from wishlist');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    setSubmittingRev(true);
    try {
      await api.post('/customer/reviews', {
        product_id: product.id,
        rating: revRating,
        title: revTitle,
        comment: revComment,
      });
      toast.success('Review published! Thank you.');
      setRevTitle('');
      setRevComment('');
      loadProduct();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmittingRev(false);
    }
  };

  const gallery = product.images?.length ? product.images : [{ url: product.primary_image, alt_text: product.name }];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-obsidian/55">
        <Link to="/" className="hover:text-gold-dark">Home</Link>
        <ChevronRight className="h-3 w-3" />
        <Link to={`/shop?category=${product.category_slug}`} className="hover:text-gold-dark">{product.category_name}</Link>
        {product.subcategory_name && (
          <>
            <ChevronRight className="h-3 w-3" />
            <Link to={`/shop?sub=${product.subcategory_slug}`} className="hover:text-gold-dark">{product.subcategory_name}</Link>
          </>
        )}
      </nav>

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Images */}
        <div className="lg:col-span-6 space-y-4">
          <div className="relative aspect-[3/4] overflow-hidden rounded-sm border border-sand bg-ivory-warm">
            <FashionImage
              src={gallery[activeImg]?.url}
              alt={product.name}
              brand={product.brand}
              category={product.subcategory_name || product.category_name}
              className="h-full w-full object-cover object-top"
            />
            {product.discount_percent > 0 && (
              <span className="absolute left-4 top-4 rounded-sm bg-obsidian px-3 py-1 text-xs font-semibold text-gold-light">
                {Math.round(product.discount_percent)}% OFF
              </span>
            )}
          </div>
          {gallery.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {gallery.map((img: any, idx: number) => (
                <button
                  key={idx}
                  onClick={() => setActiveImg(idx)}
                  className={`h-24 w-20 shrink-0 overflow-hidden rounded-sm border-2 transition ${
                    activeImg === idx ? 'border-gold' : 'border-sand opacity-75 hover:opacity-100'
                  }`}
                >
                  <FashionImage src={img.url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="lg:col-span-6 space-y-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="section-kicker">{product.brand}</span>
              <span className="font-mono text-[11px] text-obsidian/45">SKU: {product.sku}</span>
            </div>
            <h1 className="mt-1.5 font-serif text-3xl font-bold text-obsidian sm:text-4xl">
              {product.name}
            </h1>
            <div className="mt-2.5 flex flex-wrap items-center gap-3 text-sm">
              {reviews.length > 0 ? (
                <span className="flex items-center gap-1 font-semibold text-obsidian">
                  <Star className="h-4 w-4 fill-gold text-gold" />
                  {Number(product.rating_avg || 0).toFixed(1)}
                  <span className="font-normal text-obsidian/55">({reviews.length} reviews)</span>
                </span>
              ) : (
                <span className="text-xs font-medium text-obsidian/55">No reviews yet</span>
              )}
              <StatusBadge status={product.availability} />
            </div>
          </div>

          {/* Pricing */}
          <div className="flex items-baseline gap-3 border-y border-sand py-4">
            <span className="text-3xl font-bold text-obsidian">{formatCurrency(effectivePrice)}</span>
            {product.original_price > effectivePrice && (
              <>
                <span className="text-lg text-obsidian/40 line-through">{formatCurrency(product.original_price)}</span>
                <span className="text-sm font-semibold text-emerald-700">
                  Save {formatCurrency(product.original_price - effectivePrice)} ({Math.round(product.discount_percent)}% off)
                </span>
              </>
            )}
          </div>

          <p className="text-sm leading-relaxed text-obsidian/75">{product.description}</p>

          {/* Colours */}
          {product.available_colors?.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-obsidian/70">
                Colour: <span className="text-obsidian">{selectedColor}</span>
              </p>
              <div className="flex flex-wrap gap-2.5">
                {product.available_colors.map((c: any) => (
                  <button
                    key={c.name}
                    onClick={() => setSelectedColor(c.name)}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      selectedColor === c.name
                        ? 'border-obsidian bg-obsidian text-ivory'
                        : 'border-sand-deep bg-white text-obsidian hover:border-gold'
                    }`}
                  >
                    <span className="h-3.5 w-3.5 rounded-full border border-white/50" style={{ backgroundColor: c.hex }} />
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Sizes */}
          {product.available_sizes?.length > 0 && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-obsidian/70">
                  Size: <span className="text-obsidian">{selectedSize}</span>
                </p>
                <span className={`text-xs font-medium ${variantStock > 5 ? 'text-emerald-700' : variantStock > 0 ? 'text-amber-700' : 'text-red-600'}`}>
                  {variantStock > 0 ? `${variantStock} unit(s) in stock` : 'Out of stock'}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {product.available_sizes.map((s: string) => {
                  const v = (product.variants || []).find((x: any) => x.color === selectedColor && x.size === s);
                  const disabled = v && v.stock_qty <= 0;
                  return (
                    <button
                      key={s}
                      onClick={() => setSelectedSize(s)}
                      className={`min-w-[54px] rounded-sm border px-3.5 py-2 text-xs font-semibold transition ${
                        selectedSize === s
                          ? 'border-obsidian bg-obsidian text-gold-light'
                          : disabled
                          ? 'border-sand bg-ivory-warm text-obsidian/35 line-through'
                          : 'border-sand-deep bg-white text-obsidian hover:border-gold'
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Qty & CTA */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <div className="flex items-center rounded-sm border border-sand-deep bg-white">
              <button
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                className="px-3 py-2.5 text-sm font-bold hover:bg-ivory-warm"
              >
                −
              </button>
              <span className="w-10 text-center text-sm font-semibold">{qty}</span>
              <button
                onClick={() => setQty((q) => Math.min(Math.max(1, variantStock), q + 1))}
                className="px-3 py-2.5 text-sm font-bold hover:bg-ivory-warm"
              >
                +
              </button>
            </div>
            <button
              onClick={() => handleAdd(false)}
              disabled={adding || variantStock <= 0}
              className="btn-primary flex-1 py-3 text-xs uppercase tracking-[0.16em]"
            >
              <ShoppingBag className="h-4 w-4" />
              {variantStock <= 0 ? 'Out of Stock' : adding ? 'Adding…' : 'Add to Bag'}
            </button>
            <button
              onClick={handleWishlist}
              className={`flex h-11 w-11 items-center justify-center rounded-sm border transition ${
                isSaved ? 'border-gold bg-obsidian text-gold' : 'border-sand-deep bg-white text-obsidian hover:border-obsidian'
              }`}
              title="Save to Wishlist"
            >
              <Heart className={`h-5 w-5 ${isSaved ? 'fill-current' : ''}`} />
            </button>
          </div>
          {variantStock > 0 && (
            <button
              onClick={() => handleAdd(true)}
              disabled={adding}
              className="btn-gold w-full py-3 text-xs uppercase tracking-[0.18em]"
            >
              Buy Now — Express Checkout
            </button>
          )}

          {/* Vendor Card */}
          <div className="rounded-sm border border-sand bg-ivory p-4 flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-obsidian text-gold">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-dark">Sold &amp; Fulfilled by</p>
              <p className="text-sm font-bold text-obsidian">{product.vendor_name}</p>
              <p className="mt-0.5 text-xs text-obsidian/60 line-clamp-2">{product.vendor_description}</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center text-[11px] text-obsidian/65">
            <div className="rounded-sm border border-sand bg-white p-2.5">
              <Truck className="mx-auto mb-1 h-4 w-4 text-gold-dark" /> Free shipping ≥ ₹1,999
            </div>
            <div className="rounded-sm border border-sand bg-white p-2.5">
              <RotateCcw className="mx-auto mb-1 h-4 w-4 text-gold-dark" /> 14-day easy returns
            </div>
            <div className="rounded-sm border border-sand bg-white p-2.5">
              <ShieldCheck className="mx-auto mb-1 h-4 w-4 text-gold-dark" /> 100% authentic
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-16 border-t border-sand pt-12">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="section-kicker">Client Impressions</p>
            <h2 className="mt-1 font-serif text-3xl font-bold text-obsidian">Customer Reviews</h2>
            <div className="mt-4 flex items-center gap-4">
              <span className="font-serif text-5xl font-bold text-obsidian">
                {reviews.length > 0 ? Number(product.rating_avg || 0).toFixed(1) : '—'}
              </span>
              <div>
                <div className="flex gap-0.5">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} className={`h-4 w-4 ${reviews.length > 0 && i <= Math.round(product.rating_avg || 0) ? 'fill-gold text-gold' : 'text-sand-deep'}`} />
                  ))}
                </div>
                <p className="mt-1 text-xs text-obsidian/55">
                  {reviews.length > 0 ? `Based on ${reviews.length} verified review(s)` : 'Be the first to review this piece'}
                </p>
              </div>
            </div>

            <form onSubmit={submitReview} className="mt-6 space-y-3 rounded-md border border-sand bg-white p-5">
              <h4 className="text-sm font-bold text-obsidian">Write a Review</h4>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button type="button" key={n} onClick={() => setRevRating(n)} className="p-0.5">
                    <Star className={`h-5 w-5 ${n <= revRating ? 'fill-gold text-gold' : 'text-sand-deep'}`} />
                  </button>
                ))}
              </div>
              <input
                required
                className="input-luxury py-2 text-xs"
                placeholder="Review headline"
                value={revTitle}
                onChange={(e) => setRevTitle(e.target.value)}
              />
              <textarea
                required
                rows={3}
                className="input-luxury text-xs"
                placeholder="Share your thoughts on fit, fabric, and finish…"
                value={revComment}
                onChange={(e) => setRevComment(e.target.value)}
              />
              <button type="submit" disabled={submittingRev} className="btn-primary w-full py-2 text-xs">
                {submittingRev ? 'Submitting…' : 'Publish Review'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {reviews.length === 0 ? (
              <div className="rounded-md border border-sand bg-white p-10 text-center text-sm text-obsidian/55">
                No reviews yet. Be the first to review this piece!
              </div>
            ) : (
              reviews.map((r) => (
                <div key={r.id} className="rounded-md border border-sand bg-white p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-obsidian">{r.reviewer_name}</span>
                      {r.is_verified_purchase ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" /> Verified Buyer
                        </span>
                      ) : null}
                    </div>
                    <span className="text-[11px] text-obsidian/45">{formatDate(r.created_at)}</span>
                  </div>
                  <div className="mt-1 flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star key={i} className={`h-3.5 w-3.5 ${i <= r.rating ? 'fill-gold text-gold' : 'text-sand-deep'}`} />
                    ))}
                  </div>
                  <p className="mt-2 text-sm font-semibold text-obsidian">{r.title}</p>
                  <p className="mt-1 text-sm text-obsidian/70">{r.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-16 border-t border-sand pt-12">
          <p className="section-kicker">Complete the Look</p>
          <h2 className="mt-1 font-serif text-3xl font-bold text-obsidian">You May Also Love</h2>
          <div className="mt-6 grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
