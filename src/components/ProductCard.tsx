import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingBag, Star } from 'lucide-react';
import { FashionImage } from './FashionImage';
import { formatCurrency } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export const ProductCard: React.FC<{ product: any }> = ({ product }) => {
  const [hovered, setHovered] = useState(false);
  const [adding, setAdding] = useState(false);
  const { user, wishlistIds, toggleWishlist, addToCart } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const isSaved = wishlistIds.includes(product.id);
  const primaryImg = product.primary_image || product.images?.[0]?.url;
  const secondaryImg = product.images?.[1]?.url || primaryImg;
  const displayImg = hovered && secondaryImg ? secondaryImg : primaryImg;
  const inStock = (product.total_stock ?? 0) > 0;

  const handleWishlist = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toast.info('Please sign in to save items to your wishlist.');
      navigate('/login');
      return;
    }
    try {
      const saved = await toggleWishlist(product.id);
      toast.success(saved ? 'Saved to your wishlist' : 'Removed from wishlist');
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      toast.info('Sign in to add items to your shopping bag.');
      navigate('/login');
      return;
    }
    const availableVar = (product.variants || []).find((v: any) => v.stock_qty > 0);
    if (!availableVar) {
      toast.error('This product is currently out of stock.');
      return;
    }
    setAdding(true);
    try {
      await addToCart(product.id, availableVar.id, 1);
      toast.success(`Added ${product.name} (${availableVar.size}) to bag`);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setAdding(false);
    }
  };

  return (
    <Link
      to={`/product/${product.slug || product.id}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="group flex flex-col overflow-hidden rounded-sm border border-sand/80 bg-white transition-all duration-300 hover:border-gold/60 hover:shadow-luxury"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-ivory-warm">
        <FashionImage
          src={displayImg}
          alt={product.name}
          brand={product.brand}
          category={product.subcategory_name || product.category_name}
          accentHex={product.available_colors?.[0]?.hex || '#C5A059'}
          className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
        />

        {/* Top badges */}
        <div className="absolute left-3 top-3 flex flex-col gap-1.5">
          {product.discount_percent > 0 && (
            <span className="rounded-sm bg-obsidian px-2 py-0.5 text-[10px] font-semibold tracking-wider text-gold-light">
              -{Math.round(product.discount_percent)}%
            </span>
          )}
          {product.is_new_arrival && inStock && (
            <span className="rounded-sm bg-white/90 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-obsidian backdrop-blur-sm">
              New
            </span>
          )}
          {!inStock && (
            <span className="rounded-sm bg-red-700/90 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
              Sold Out
            </span>
          )}
        </div>

        {/* Wishlist button */}
        <button
          onClick={handleWishlist}
          aria-label="Toggle wishlist"
          className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-sm transition-all ${
            isSaved
              ? 'border-gold bg-obsidian text-gold'
              : 'border-white/50 bg-white/85 text-obsidian hover:bg-obsidian hover:text-gold'
          }`}
        >
          <Heart className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
        </button>

        {/* Quick add overlay */}
        {inStock && (
          <div className="absolute inset-x-3 bottom-3 translate-y-2 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100">
            <button
              onClick={handleQuickAdd}
              disabled={adding}
              className="flex w-full items-center justify-center gap-2 rounded-sm bg-obsidian/92 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-ivory backdrop-blur-sm transition hover:bg-gold hover:text-obsidian"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              {adding ? 'Adding…' : 'Quick Add'}
            </button>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-dark truncate">
            {product.brand}
          </span>
          {Number(product.rating_avg) > 0 && (
            <span className="flex items-center gap-1 text-[11px] font-medium text-obsidian/70">
              <Star className="h-3 w-3 fill-gold text-gold" />
              {Number(product.rating_avg).toFixed(1)}
            </span>
          )}
        </div>

        <h3 className="mt-1 font-sans text-sm font-medium text-obsidian line-clamp-1 group-hover:text-gold-dark transition-colors">
          {product.name}
        </h3>

        <p className="text-[11px] text-obsidian/50 capitalize">
          {product.gender} · {product.subcategory_name || product.category_name}
        </p>

        {/* Color dots */}
        {product.available_colors?.length > 0 && (
          <div className="mt-2 flex items-center gap-1.5">
            {product.available_colors.slice(0, 4).map((c: any) => (
              <span
                key={c.name}
                title={c.name}
                className="h-3 w-3 rounded-full border border-obsidian/20"
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        )}

        <div className="mt-auto flex items-baseline gap-2 pt-2.5">
          <span className="text-sm font-bold text-obsidian">
            {formatCurrency(product.selling_price)}
          </span>
          {product.original_price > product.selling_price && (
            <span className="text-xs text-obsidian/40 line-through">
              {formatCurrency(product.original_price)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
};
