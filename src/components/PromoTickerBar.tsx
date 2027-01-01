import { useState } from 'react';
import { ArrowRight, Compass, Layers, Pause, Percent, Play, Tag } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import type { TickerMessage } from '../shared/types.ts';

function TickerIcon({ name }: { name: TickerMessage['iconName'] }) {
  const cls = 'h-3.5 w-3.5 shrink-0 text-silver';
  switch (name) {
    case 'compass':
      return <Compass className={cls} strokeWidth={1.75} />;
    case 'layers':
      return <Layers className={cls} strokeWidth={1.75} />;
    case 'arrow-right':
      return <ArrowRight className={cls} strokeWidth={1.75} />;
    case 'percent':
      return <Percent className={cls} strokeWidth={1.75} />;
    default:
      return <Tag className={cls} strokeWidth={1.75} />;
  }
}

export function PromoTickerBar() {
  const { tickerMessages, promotions, navigate } = useRozzor();
  const [paused, setPaused] = useState(false);

  const livePromoItems: TickerMessage[] = promotions.map((promo) => ({
    id: `promo-tick-${promo.id}`,
    text: `${promo.title.toUpperCase()} — ${promo.badgeText.toUpperCase()}`,
    iconName: 'percent',
    linkTarget: promo.categorySlug ? `/catalog?category=${promo.categorySlug}` : '/catalog',
    promotionId: promo.id,
    sortOrder: 0,
    isActive: true,
  }));

  const combined = [...livePromoItems, ...tickerMessages];
  if (combined.length === 0) return null;

  const renderItems = (prefix: string, ariaHidden?: boolean) => (
    <div className="flex shrink-0 items-center gap-10 pr-10" aria-hidden={ariaHidden}>
      {combined.map((item) => (
        <button
          key={`${prefix}-${item.id}`}
          type="button"
          tabIndex={ariaHidden ? -1 : 0}
          onClick={() => navigate(item.linkTarget)}
          className="inline-flex items-center gap-2.5 text-[11px] font-medium tracking-[0.11em] text-silver-light transition-colors hover:text-platinum whitespace-nowrap cursor-pointer"
        >
          <TickerIcon name={item.iconName} />
          <span>{item.text}</span>
          <span className="ml-6 text-silver/45" aria-hidden="true">
            /
          </span>
        </button>
      ))}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 pt-5 sm:px-6 lg:px-8">
      <div
        className="relative flex h-11 items-center overflow-hidden rounded-2xl border border-charcoal-light/80 bg-charcoal-dark shadow-[0_10px_28px_-16px_rgba(0,0,0,0.85)]"
        aria-label="Promotional announcements"
      >
        <div
          className="pointer-events-none absolute inset-y-0 left-1/4 w-1/2 opacity-20 blur-2xl"
          style={{ background: 'radial-gradient(ellipse at center, rgba(192,192,192,0.5), transparent 70%)' }}
          aria-hidden="true"
        />

        <div className="relative flex-1 overflow-hidden">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-charcoal-dark to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-charcoal-dark to-transparent" />

          <div
            className={`rozzor-marquee-track ${paused ? 'rozzor-marquee-paused' : ''}`}
          >
            {renderItems('a', false)}
            {renderItems('b', true)}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setPaused((p) => !p)}
          className="relative z-20 mr-2 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-charcoal-light bg-charcoal text-silver-light transition-colors hover:border-silver hover:bg-silver hover:text-jet cursor-pointer"
          aria-label={paused ? 'Resume promotional bar' : 'Pause promotional bar'}
          aria-pressed={paused}
        >
          {paused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
        </button>
      </div>
    </div>
  );
}
