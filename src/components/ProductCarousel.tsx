import { useRef } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import type { Product } from '../shared/types.ts';
import { ProductCard } from './ProductCard.tsx';

interface ProductCarouselProps {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  products: Product[];
  viewAllLabel?: string;
  onViewAll?: () => void;
  tone?: 'light' | 'dark';
}

export function ProductCarousel({
  eyebrow,
  title,
  subtitle,
  products,
  viewAllLabel = 'View all',
  onViewAll,
  tone = 'light',
}: ProductCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  if (products.length === 0) return null;

  const scrollRow = (direction: 'left' | 'right') => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(el.clientWidth * 0.78, 300);
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          {eyebrow && (
            <p className="text-[11px] font-semibold tracking-[0.14em] text-silver uppercase">
              {eyebrow}
            </p>
          )}
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-platinum sm:text-[32px]">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-1.5 text-sm leading-relaxed text-silver-muted">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onViewAll && (
            <button
              type="button"
              onClick={onViewAll}
              className="group mr-2 inline-flex items-center gap-1.5 text-sm font-semibold text-silver transition-colors hover:text-platinum whitespace-nowrap cursor-pointer"
            >
              <span>{viewAllLabel}</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => scrollRow('left')}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[2px] border border-silver/30 bg-transparent text-silver-light transition-colors duration-200 hover:border-silver hover:bg-silver hover:text-jet cursor-pointer"
            aria-label={`Scroll ${title} left`}
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => scrollRow('right')}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[2px] border border-silver/30 bg-transparent text-silver-light transition-colors duration-200 hover:border-silver hover:bg-silver hover:text-jet cursor-pointer"
            aria-label={`Scroll ${title} right`}
          >
            <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div className="editorial-divider mb-6" aria-hidden="true" />

      <div className="relative">
        <div
          ref={scrollerRef}
          className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto pb-4 pt-1"
        >
          {products.map((product) => (
            <ProductCard key={product.id} product={product} compact tone={tone} />
          ))}
        </div>
      </div>
    </section>
  );
}
