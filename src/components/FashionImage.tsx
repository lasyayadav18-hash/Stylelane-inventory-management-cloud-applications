import React, { useState, useEffect } from 'react';
import { Sparkles } from 'lucide-react';

interface FashionImageProps {
  src?: string;
  alt: string;
  className?: string;
  brand?: string;
  category?: string;
  accentHex?: string;
}

/**
 * Displays high-resolution fashion photography and falls back gracefully
 * to a luxury editorial studio card if an external URL is unavailable/offline.
 */
export const FashionImage: React.FC<FashionImageProps> = ({
  src,
  alt,
  className = '',
  brand = 'STYLELANE',
  category = 'Atelier Collection',
  accentHex = '#C5A059',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#F4EFE7] via-[#EAE1D3] to-[#DFD3C0] p-6 text-center select-none ${className}`}
      >
        <div
          className="absolute inset-3 border border-gold/30 pointer-events-none"
        />
        <div
          className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-obsidian/15 bg-white/70"
          style={{ boxShadow: `0 0 0 4px ${accentHex}22` }}
        >
          <Sparkles className="h-5 w-5 text-gold-dark" />
        </div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-gold-dark">
          {brand}
        </p>
        <p className="mt-1.5 font-serif text-sm font-medium text-obsidian/80 line-clamp-2 max-w-[180px]">
          {alt}
        </p>
        <span className="mt-2 rounded-full bg-obsidian/5 px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-obsidian/50">
          {category}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
