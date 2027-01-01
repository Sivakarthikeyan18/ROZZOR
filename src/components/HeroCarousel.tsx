import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUpRight, Percent, Phone } from 'lucide-react';
import type { HeroBanner, Promotion } from '../shared/types.ts';
import { useRozzor } from '../context/RozzorContext.tsx';
import { SafeImage } from './SafeImage.tsx';
import { RozzorShirtCrest, RozzorWovenTag } from './RozzorBrandMark.tsx';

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
  const { setContactModalOpen } = useRozzor();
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
    ? 'ROBO Garments · Tirunelveli'
    : activeBanner?.eyebrow || 'ROZZOR Menswear';

  const titleParts = isFirstDefaultSlide
    ? { leading: 'Cut Proper.', accent: 'Worn Daily.' }
    : splitEditorialTitle(activeBanner?.title ?? 'Honest Cloth.');

  const subtitleText = isFirstDefaultSlide
    ? 'Long-staple combed cotton shirting, 420 GSM fleece, and structured utility cargos cut strictly for men.'
    : activeBanner?.subtitle ?? 'Explore men’s shirting fabrics, yardage bolts, and tailored shirts.';

  const ctaLabel = isFirstDefaultSlide
    ? 'Shop Menswear'
    : activeBanner?.ctaLabel || 'Browse Collection';

  const ctaTarget = activeBanner?.ctaTarget || '/catalog';

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + count) % count);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % count);

  return (
    <section
      className="relative w-full overflow-hidden border-b border-charcoal bg-jet"
      aria-label="Featured menswear showcase"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="mx-auto grid min-h-[540px] max-w-[1600px] lg:min-h-[640px] lg:grid-cols-12">
        {/* Left: Monochrome menswear cloth photography */}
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
              <p className="font-display text-4xl text-[#c0c0c0]">ROZZOR</p>
            </div>
          )}

          <div className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-t from-[#070707]/85 via-[#070707]/20 to-[#070707]/25" />

          <div className="absolute inset-x-6 bottom-6 z-30 flex items-end justify-between gap-4">
            <div className="text-[#f2f2f2]">
              <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[#c0c0c0]">
                {eyebrowText}
              </p>
              <p className="mt-1 font-mono-tabular text-xs tracking-[0.14em] text-[#e5e5e5]">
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

        {/* Right: Clean editorial menswear typography panel */}
        <div className="relative flex flex-col justify-between bg-jet px-6 py-10 sm:px-10 sm:py-14 lg:col-span-6 lg:px-14 lg:py-14">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <RozzorWovenTag label="ROZZOR Menswear" code="Pure Cotton & Tailoring" />
            <div className="inline-flex items-center gap-2 text-[11px] font-medium text-silver-dim">
              <RozzorShirtCrest size={16} className="text-silver" />
              <span>Shirting · Cargos · Suiting</span>
            </div>
          </div>

          <div className="my-8 lg:my-0">
            <h1
              key={`hero-title-${currentIndex}`}
              className="rozzor-rise-in tracking-[-0.02em] text-platinum"
            >
              <span
                className="block font-sans font-extrabold uppercase leading-[0.94]"
                style={{ fontSize: 'clamp(2.4rem, 5vw, 4.5rem)' }}
              >
                {titleParts.leading || 'ROZZOR'}
              </span>
              <span
                className="mt-1.5 block font-display font-bold tracking-[0.04em] leading-[1.02] text-silver"
                style={{ fontSize: 'clamp(2.6rem, 5.4vw, 4.8rem)' }}
              >
                {titleParts.accent}
              </span>
            </h1>

            {approvedPromo && (
              <div className="rozzor-rise-in rozzor-garment-tag rozzor-squircle-sm mt-6 inline-flex items-center gap-2.5 px-4 py-1.5 text-platinum">
                <Percent className="h-3.5 w-3.5 text-silver" />
                <span className="font-mono text-xs font-semibold text-platinum">
                  {approvedPromo.badgeText}
                </span>
              </div>
            )}
          </div>

          <div className="grid gap-6 border-t border-charcoal pt-6 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-4">
              <p className="text-[11px] font-medium text-silver-dim">
                Department
              </p>
              <p className="mt-0.5 text-xs font-semibold text-platinum">
                100% Menswear
              </p>
            </div>
            <div className="space-y-4 sm:col-span-8">
              <p
                key={`hero-sub-${currentIndex}`}
                className="rozzor-rise-in max-w-md text-[13.5px] leading-relaxed text-silver-muted"
              >
                {subtitleText}
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onNavigate(ctaTarget)}
                  className="group rozzor-glass-btn-solid rozzor-squircle-sm inline-flex min-h-[44px] items-center gap-2.5 px-6 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <span>{ctaLabel}</span>
                  <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setContactModalOpen(true)}
                  className="rozzor-glass-btn rozzor-squircle-sm inline-flex min-h-[44px] items-center gap-2 px-4 py-2.5 text-xs font-semibold cursor-pointer"
                >
                  <Phone className="h-3.5 w-3.5" />
                  <span>Contact</span>
                </button>
                {count > 1 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={goPrev}
                      className="rozzor-glass-btn rozzor-squircle-xs inline-flex h-10 w-10 items-center justify-center cursor-pointer"
                      aria-label="Previous showcase slide"
                    >
                      <ArrowLeft className="h-4 w-4" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      className="rozzor-glass-btn rozzor-squircle-xs inline-flex h-10 w-10 items-center justify-center cursor-pointer"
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
