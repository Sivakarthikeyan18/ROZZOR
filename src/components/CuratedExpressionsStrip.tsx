import { useRef } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react';
import type { Category, Product } from '../shared/types.ts';
import { SafeImage } from './SafeImage.tsx';

interface CuratedExpressionsStripProps {
  categories: Category[];
  products: Product[];
  onNavigate: (target: string) => void;
}

interface VisualCard {
  id: string;
  eyebrow: string;
  title: string;
  imageUrl: string;
  href: string;
}

export function CuratedExpressionsStrip({
  categories,
  products,
  onNavigate,
}: CuratedExpressionsStripProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);

  const cards: VisualCard[] = [
    ...categories.map((cat, idx) => ({
      id: `cat-${cat.slug}`,
      eyebrow: `0${idx + 1} · ${cat.shortName}`,
      title: cat.name,
      imageUrl: cat.imageUrl,
      href: `/catalog?category=${cat.slug}`,
    })),
    ...products
      .filter((p) => p.isFeatured && p.images[0])
      .slice(0, 3)
      .map((p) => ({
        id: `prod-${p.id}`,
        eyebrow: p.subcategory,
        title: p.name,
        imageUrl: p.images[0],
        href: `/product/${p.slug}`,
      })),
  ];

  if (cards.length === 0) return null;

  const scrollTrack = (direction: 'left' | 'right') => {
    const el = scrollerRef.current;
    if (!el) return;
    const distance = Math.max(el.clientWidth * 0.72, 320);
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  return (
    <section
      className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-10 lg:py-20"
      aria-label="Curated visual expressions"
    >
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-silver">
            Explore the visuals
          </p>
          <h2
            className="mt-3 font-display font-medium leading-[1.04] tracking-[-0.02em] text-platinum"
            style={{ fontSize: 'clamp(2.4rem, 4.4vw, 3.85rem)' }}
          >
            Curated{' '}
            <span className="italic font-normal text-silver">expressions.</span>
          </h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => scrollTrack('left')}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[2px] border border-silver/30 bg-transparent text-silver-light transition-colors hover:border-silver hover:bg-silver hover:text-jet cursor-pointer"
            aria-label="Previous curated visual"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() => scrollTrack('right')}
            className="inline-flex h-11 w-11 items-center justify-center rounded-[2px] border border-silver/30 bg-transparent text-silver-light transition-colors hover:border-silver hover:bg-silver hover:text-jet cursor-pointer"
            aria-label="Next curated visual"
          >
            <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="no-scrollbar flex snap-x snap-mandatory gap-6 overflow-x-auto pb-2"
      >
        {cards.map((card) => (
          <button
            key={card.id}
            type="button"
            onClick={() => onNavigate(card.href)}
            className="group relative w-[78vw] max-w-[360px] shrink-0 snap-start text-left sm:w-[44vw] lg:w-[31%] cursor-pointer"
          >
            <div className="relative aspect-[3/3.6] w-full overflow-hidden rounded-[2px] border border-charcoal bg-charcoal-dark">
              <SafeImage
                src={card.imageUrl}
                alt={card.title}
                className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070707]/85 via-[#070707]/25 to-transparent opacity-85 transition-opacity duration-300 group-hover:opacity-95" />
              <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-3 text-[#f2f2f2]">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#c0c0c0]">
                    {card.eyebrow}
                  </p>
                  <p className="mt-1 truncate font-display text-xl font-medium leading-tight">
                    {card.title}
                  </p>
                </div>
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center border border-[#c0c0c0]/45 bg-[#0d0d0d]/60 text-[#f2f2f2] backdrop-blur-sm transition-colors duration-200 group-hover:border-[#f2f2f2] group-hover:bg-[#f2f2f2] group-hover:text-[#0d0d0d]">
                  <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
                </span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
