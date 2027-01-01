import { Eye, Heart, ShoppingBag } from 'lucide-react';
import {
  CATEGORY_LABELS,
  formatInr,
  resolveProductDiscount,
  type Product,
} from '../shared/types.ts';
import { useRozzor } from '../context/RozzorContext.tsx';
import { SafeImage } from './SafeImage.tsx';

interface ProductCardProps {
  product: Product;
  compact?: boolean;
  tone?: 'light' | 'dark';
}

export function ProductCard({ product, compact = false, tone = 'light' }: ProductCardProps) {
  const { navigate, addToCart, toggleWishlist, isWishlisted, openQuickView, promotions } =
    useRozzor();
  const saved = isWishlisted(product.id);
  const inStock = product.stockQuantity > 0;
  const lowStock = inStock && product.stockQuantity <= product.lowStockThreshold;
  const discount = resolveProductDiscount(product.basePriceInr, product.categorySlug, promotions);
  const secondaryImage = product.images[1];
  const isDark = tone === 'dark';

  return (
    <article
      className={`group flex h-full flex-col overflow-hidden rounded-2xl transition-all duration-300 hover:-translate-y-1 ${
        isDark
          ? 'rozzor-glass-surface shadow-editorial hover:shadow-editorial-hover'
          : 'editorial-card-surface hover:border-silver/50'
      } ${compact ? 'w-[276px] shrink-0 snap-start sm:w-[298px]' : 'w-full'}`}
    >
      {/* Prominent 4:3 editorial photography with hover crossfade + subtle zoom */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-charcoal">
        <button
          type="button"
          onClick={() => navigate(`/product/${product.slug}`)}
          className="relative block h-full w-full cursor-pointer"
          aria-label={`View ${product.name}`}
        >
          <SafeImage
            src={product.images[0] ?? ''}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
          />
          {secondaryImage && (
            <SafeImage
              src={secondaryImage}
              alt=""
              className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100"
            />
          )}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#070707]/45 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        </button>

        {discount && (
          <span className="absolute left-3 top-3 rounded-lg bg-silver px-2.5 py-1 text-[11px] font-semibold tracking-wide text-jet shadow-sm">
            {discount.discountPercent}% OFF
          </span>
        )}

        <div className="absolute right-3 top-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-full shadow-sm transition-all duration-200 hover:scale-105 cursor-pointer ${
              saved
                ? 'rozzor-glass-btn-solid opacity-100'
                : 'rozzor-glass-btn opacity-100 lg:opacity-90 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100'
            }`}
            aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          >
            <Heart
              className={`h-4 w-4 ${saved ? 'fill-current' : ''}`}
              strokeWidth={1.75}
            />
          </button>
          <button
            type="button"
            onClick={() => openQuickView(product)}
            className="rozzor-glass-btn inline-flex h-9 w-9 items-center justify-center rounded-full shadow-sm transition-all duration-200 hover:scale-105 lg:translate-y-1 lg:opacity-0 lg:group-hover:translate-y-0 lg:group-hover:opacity-100 lg:group-focus-within:translate-y-0 lg:group-focus-within:opacity-100 cursor-pointer"
            aria-label={`Quick view ${product.name}`}
          >
            <Eye className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <p className="truncate text-xs text-silver">
          <span className="font-medium">{CATEGORY_LABELS[product.categorySlug]}</span>
          <span aria-hidden="true" className="text-silver-dim"> · </span>
          <span className="text-silver-muted">{product.subcategory}</span>
        </p>

        <button
          type="button"
          onClick={() => navigate(`/product/${product.slug}`)}
          className="mt-1.5 line-clamp-2 text-left text-base font-semibold leading-snug text-platinum transition-colors hover:text-silver cursor-pointer"
        >
          {product.name}
        </button>

        <div className="mt-auto pt-4">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-mono-tabular text-lg font-semibold text-platinum">
                {formatInr(discount ? discount.discountedPriceInr : product.basePriceInr)}
              </span>
              {discount && (
                <span className="font-mono-tabular text-xs text-silver-muted line-through">
                  {formatInr(discount.originalPriceInr)}
                </span>
              )}
            </div>
            <span className="text-xs font-medium text-silver-soft">
              {!inStock ? 'Out of stock' : lowStock ? `Low (${product.stockQuantity})` : 'In stock'}
            </span>
          </div>
          <p className="mt-0.5 text-[11px] text-silver-muted">
            {product.unitLabel}
          </p>

          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              disabled={!inStock}
              onClick={() => addToCart(product.id, product.variants[0]?.id, 1)}
              className="rozzor-glass-btn-solid inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap cursor-pointer"
            >
              <ShoppingBag className="h-3.5 w-3.5" strokeWidth={1.75} />
              <span>Add to Cart</span>
            </button>
            <button
              type="button"
              onClick={() => openQuickView(product)}
              className="rozzor-glass-btn min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              Quick View
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
