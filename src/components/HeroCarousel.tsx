import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Percent } from 'lucide-react';
import type { HeroBanner, Promotion } from '../shared/types.ts';
import { SafeImage } from './SafeImage.tsx';

interface HeroCarouselProps {
  banners: HeroBanner[];
  promotions: Promotion[];
  onNavigate: (target: string) => void;
}

function splitEditorialTitle(raw: string): { leading: string; accent: string } {
  const cleaned = raw.trim().replace(/\.$/, '');
  const words = cleaned.split(/\s+/);
  if (words.length <= 1) return { leading: '', accent: `${cleaned}.` };
  const last = words.pop() ?? '';
  return { leading: words.join(' '), accent: `${last}.` };
}

export function HeroCarousel({ banners, promotions, onNavigate }: HeroCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const count = banners.length;
  const currentIndex = count > 0 ? activeIndex % count : 0;
  const activeBanner = banners[currentIndex];

  useEffect(() => {
    if (count <= 1 || paused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  const approvedPromo = activeBanner?.promotionId
    ? promotions.find((p) => p.id === activeBanner.promotionId && p.isApproved && p.isActive)
    : null;

  const isFirstDefaultSlide = currentIndex === 0;
  const eyebrowText = isFirstDefaultSlide
    ? 'The art of everyday elegance'
    : activeBanner?.eyebrow || 'ROZZOR Editorial';

  const titleParts = isFirstDefaultSlide
    ? { leading: 'Beyond the', accent: 'ordinary.' }
    : splitEditorialTitle(activeBanner?.title ?? 'Timeless textures.');

  const subtitleText = isFirstDefaultSlide
    ? 'A world of refined cottons, menswear fabrics, and timeless silhouettes. Discover a different perspective on style.'
    : activeBanner?.subtitle ?? 'Explore curated textiles and ready-to-wear garments at ROZZOR.';

  const ctaLabel = isFirstDefaultSlide
    ? 'Explore the experience'
    : activeBanner?.ctaLabel || 'Explore collection';

  const ctaTarget = activeBanner?.ctaTarget || '/catalog';

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + count) % count);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % count);

  return (
    <section
      className="relative w-full overflow-hidden border-b border-charcoal bg-jet"
      aria-label="Featured editorial showcase"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mx-auto grid min-h-[540px] max-w-[1600px] lg:min-h-[640px] lg:grid-cols-12">
        {/* Left: Full-bleed luxury garment photography */}
        <div className="relative min-h-[360px] overflow-hidden bg-[#070707] sm:min-h-[440px] lg:col-span-6 lg:min-h-full">
          {banners.length > 0 ? (
            banners.map((banner, index) => {
              const isActive = index === currentIndex;
              return (
                <div
                  key={banner.id}
                  className={`absolute inset-0 transition-opacity duration-700 ${
                    isActive ? 'z-10 opacity-100' : 'pointer-events-none z-0 opacity-0'
                  }`}
                  aria-hidden={!isActive}
                >
                  <SafeImage
                    src={banner.imageUrl}
                    alt={banner.title}
                    className={`h-full w-full object-cover ${isActive ? 'rozzor-hero-active-img' : ''}`}
                  />
                </div>
              );
            })
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#111111] p-10 text-center">
              <p className="font-display text-4xl italic text-[#c0c0c0]">ROZZOR.</p>
            </div>
          )}

          {/* Fixed dark photo scrim keeps white overlays crisp in both Dark and Light themes */}
          <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-[#070707]/80 via-[#070707]/15 to-[#070707]/20" />

          <div className="absolute inset-x-6 bottom-6 z-30 flex items-end justify-between gap-4">
            <div className="text-[#f2f2f2]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#c0c0c0]">
                {eyebrowText}
              </p>
              <p className="mt-1 font-mono-tabular text-xs tracking-[0.16em] text-[#e5e5e5]">
                {String(currentIndex + 1).padStart(2, '0')} / {String(Math.max(1, count)).padStart(2, '0')}
              </p>
            </div>

            {count > 1 && (
              <div className="flex items-center gap-2">
                {banners.map((b, idx) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                      idx === currentIndex ? 'w-7 bg-[#f2f2f2]' : 'w-1.5 bg-[#c0c0c0]/55 hover:bg-[#e5e5e5]'
                    }`}
                    aria-label={`Show slide ${idx + 1}`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Spacious split editorial typography panel (inverts cleanly in Light mode) */}
        <div className="relative flex flex-col justify-between bg-jet px-6 py-10 sm:px-10 sm:py-14 lg:col-span-6 lg:px-14 lg:py-14">
          <div className="flex items-center justify-between gap-4 text-[10px] font-semibold uppercase tracking-[0.22em] text-silver-dim">
            <span>ROZZOR · Atelier Edition</span>
            <span>Menswear · Cottons · Garments</span>
          </div>

          <div className="my-8 lg:my-0">
            <h1
              key={`hero-title-${currentIndex}`}
              className="rozzor-rise-in tracking-[-0.03em] text-platinum"
            >
              <span
                className="block font-sans font-extrabold uppercase leading-[0.94]"
                style={{ fontSize: 'clamp(2.5rem, 5.2vw, 4.7rem)' }}
              >
                {titleParts.leading || 'ROZZOR'}
              </span>
              <span
                className="mt-1 block font-display italic font-normal leading-[0.98] text-silver"
                style={{ fontSize: 'clamp(3rem, 6vw, 5.3rem)' }}
              >
                {titleParts.accent}
              </span>
            </h1>

            {approvedPromo && (
              <div className="rozzor-rise-in rozzor-glass-surface mt-6 inline-flex items-center gap-2.5 rounded-full px-4 py-1.5 text-platinum">
                <Percent className="h-3.5 w-3.5 text-silver" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-silver">
                  Approved Offer
                </span>
                <span className="font-mono text-xs font-semibold text-platinum">
                  {approvedPromo.badgeText}
                </span>
              </div>
            )}
          </div>

          {/* Bottom asymmetric meta + description + CTA (NobleNest signature) */}
          <div className="grid gap-6 border-t border-charcoal pt-6 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-4">
              <p className="text-[11px] font-medium text-silver-dim">About [ROZZOR]</p>
              <p className="mt-0.5 text-xs font-semibold text-platinum">Signature Weaves</p>
            </div>
            <div className="space-y-4 sm:col-span-8">
              <p
                key={`hero-sub-${currentIndex}`}
                className="rozzor-rise-in max-w-md text-[13px] leading-relaxed text-silver-muted"
              >
                {subtitleText}
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate(ctaTarget)}
                  className="group rozzor-glass-btn-solid inline-flex min-h-[46px] items-center gap-3 rounded-full px-7 py-2.5 text-xs font-semibold tracking-[0.04em] cursor-pointer"
                >
                  <span>{ctaLabel}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>
                {count > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={goPrev}
                      className="rozzor-glass-btn inline-flex h-10 w-10 items-center justify-center rounded-full cursor-pointer"
                      aria-label="Previous showcase slide"
                    >
                      <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      className="rozzor-glass-btn inline-flex h-10 w-10 items-center justify-center rounded-full cursor-pointer"
                      aria-label="Next showcase slide"
                    >
                      <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
