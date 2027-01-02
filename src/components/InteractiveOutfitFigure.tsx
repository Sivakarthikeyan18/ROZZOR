import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Layers, Moon, ShoppingCart, Sparkles, Sun, X } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { formatInr } from '../shared/types.ts';
import { RozzorShirtCrest } from './RozzorBrandMark.tsx';
import hoodieDarkImg from '../assets/images/cutouts/hoodie_dark.png';
import hoodieLightImg from '../assets/images/cutouts/hoodie_light.png';
import formalsDarkImg from '../assets/images/cutouts/formals_dark.png';
import formalsLightImg from '../assets/images/cutouts/formals_light.png';
import casualsDarkImg from '../assets/images/cutouts/casuals_dark.png';
import casualsLightImg from '../assets/images/cutouts/casuals_light.png';
import summerDarkImg from '../assets/images/cutouts/summer_dark.png';
import summerLightImg from '../assets/images/cutouts/summer_light.png';
import shortsDarkImg from '../assets/images/cutouts/shorts_dark.png';
import shortsLightImg from '../assets/images/cutouts/shorts_light.png';

export type OutfitPresetKey = 'formals' | 'casuals' | 'hoodie' | 'summer' | 'shorts';
type GarmentSlotKey = 'top' | 'bottom';

interface GarmentPieceSpec {
  sku: string;
  label: string;
  name: string;
  category: string;
  priceInr: number;
  fabric: string;
  gsm: string;
  weave: string;
  sizes: string[];
  catalogQuery: string;
}

interface OutfitPreset {
  key: OutfitPresetKey;
  shortLabel: string;
  title: string;
  darkImage: string;
  lightImage: string;
  top: GarmentPieceSpec;
  bottom: GarmentPieceSpec;
}

const OUTFIT_PRESETS: Record<OutfitPresetKey, OutfitPreset> = {
  formals: {
    key: 'formals',
    shortLabel: 'Formals',
    title: 'Formals · Two-Piece Suiting',
    darkImage: formalsDarkImg,
    lightImage: formalsLightImg,
    top: {
      sku: 'RZR-FM-320',
      label: 'Tailored Blazer',
      name: 'ROZZOR Executive Blazer + 80s Giza Shirt',
      category: 'Bespoke & Ready Formals',
      priceInr: 4890,
      fabric: 'Australian Merino Wool-Blend & 100% Egyptian Cotton Poplin',
      gsm: '280 GSM Suiting · 135 GSM Shirting',
      weave: 'Half-canvas chest · Mother-of-pearl buttons',
      sizes: ['38', '40', '42', '44'],
      catalogQuery: '/catalog?category=ready-shirts-kurtas',
    },
    bottom: {
      sku: 'RZR-FM-290',
      label: 'Dress Trouser',
      name: 'ROZZOR Sharp-Crease Dress Trouser',
      category: 'Formal Bottoms',
      priceInr: 2290,
      fabric: '70% Worsted Wool · 30% Mercerised Cotton',
      gsm: '275 GSM Twill Weave',
      weave: 'Clean drape · Hidden coin pocket · Breathable knee lining',
      sizes: ['28', '30', '32', '34', '36'],
      catalogQuery: '/catalog?category=mens-clothing-fabrics',
    },
  },
  casuals: {
    key: 'casuals',
    shortLabel: 'Casuals',
    title: 'Casuals · Overshirt & Trousers',
    darkImage: casualsDarkImg,
    lightImage: casualsLightImg,
    top: {
      sku: 'RZR-CS-290',
      label: 'Overshirt',
      name: 'ROZZOR Mill-Dyed Casual Overshirt',
      category: 'Everyday Menswear',
      priceInr: 2190,
      fabric: '100% Double-Twill Combed Cotton',
      gsm: '290 GSM Peached Flannel',
      weave: 'Box-cut relaxed shoulder · Brushed horn buttons',
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      catalogQuery: '/catalog?category=readymade-garments',
    },
    bottom: {
      sku: 'RZR-DN-380',
      label: 'Trousers',
      name: 'ROZZOR Tapered Twill Trouser',
      category: 'Everyday Bottoms',
      priceInr: 2490,
      fabric: '99% Organic Combed Cotton · 1% Comfort Elastane',
      gsm: '310 GSM Compact Twill',
      weave: 'Reinforced bar-tack rivets · Matte gunmetal shank',
      sizes: ['28', '30', '32', '34', '36'],
      catalogQuery: '/catalog?category=readymade-garments',
    },
  },
  hoodie: {
    key: 'hoodie',
    shortLabel: 'Hoodie',
    title: 'Hoodie & Cargo · Theme Inverted',
    darkImage: hoodieDarkImg,
    lightImage: hoodieLightImg,
    top: {
      sku: 'RZR-HD-420',
      label: 'Hoodie',
      name: 'ROZZOR Sovereign Fleece Hoodie',
      category: 'Heavyweight Menswear Top',
      priceInr: 2490,
      fabric: '100% Long-Staple Combed French Terry Cotton',
      gsm: '420 GSM Heavy Brushed Fleece',
      weave: 'Compact loop-back knit · Silver R crest monogram',
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      catalogQuery: '/catalog?category=readymade-garments',
    },
    bottom: {
      sku: 'RZR-CG-310',
      label: 'Cargo',
      name: 'ROZZOR Tactical Utility Cargo Trouser',
      category: 'Structured Menswear Bottoms',
      priceInr: 2890,
      fabric: '98% Combed Cotton Twill · 2% Elastane Recovery',
      gsm: '310 GSM High-Density Twill',
      weave: '6-pocket utility cut · Matte hardware buckle straps',
      sizes: ['28', '30', '32', '34', '36'],
      catalogQuery: '/catalog?category=mens-clothing-fabrics',
    },
  },
  summer: {
    key: 'summer',
    shortLabel: 'Summer',
    title: 'Summer · Breathable Linen Set',
    darkImage: summerDarkImg,
    lightImage: summerLightImg,
    top: {
      sku: 'RZR-SM-165',
      label: 'Linen Shirt',
      name: 'ROZZOR Camp-Collar Linen Shirt',
      category: 'Summer Breathable Edit',
      priceInr: 1890,
      fabric: '100% European Flax Linen + Cotton Blend',
      gsm: '165 GSM Air-Loomed Plain Weave',
      weave: 'Zero cling · Pre-washed softness for warm afternoons',
      sizes: ['S', 'M', 'L', 'XL'],
      catalogQuery: '/catalog?category=cotton-fabrics',
    },
    bottom: {
      sku: 'RZR-CH-240',
      label: 'Chino',
      name: 'ROZZOR Pleated Linen Chino',
      category: 'Summer Trousers',
      priceInr: 2090,
      fabric: '75% Combed Cotton · 25% Linen Twill',
      gsm: '240 GSM Breathable Twill',
      weave: 'Enzyme washed · Tapered ankle · Side-tab waistband',
      sizes: ['28', '30', '32', '34', '36'],
      catalogQuery: '/catalog?category=cotton-fabrics',
    },
  },
  shorts: {
    key: 'shorts',
    shortLabel: 'Shorts',
    title: 'Shorts · Heavyweight Off-Duty',
    darkImage: shortsDarkImg,
    lightImage: shortsLightImg,
    top: {
      sku: 'RZR-TE-300',
      label: 'Boxy Tee',
      name: 'ROZZOR Boxy Mill-Spun T-Shirt',
      category: 'Off-Duty Essentials',
      priceInr: 1290,
      fabric: '100% Compact Combed Supima Cotton',
      gsm: '300 GSM Heavy Single Jersey',
      weave: 'High-rib mock neck · Drop shoulder drape',
      sizes: ['S', 'M', 'L', 'XL', 'XXL'],
      catalogQuery: '/catalog?category=readymade-garments',
    },
    bottom: {
      sku: 'RZR-SH-285',
      label: 'Shorts',
      name: 'ROZZOR Utility Cargo Shorts',
      category: 'Off-Duty Bottoms',
      priceInr: 1590,
      fabric: '100% Ripstop-Reinforced Cotton Twill',
      gsm: '285 GSM Structured Twill',
      weave: 'Clean knee-cut length · Buckle strap cargo pockets',
      sizes: ['28', '30', '32', '34', '36'],
      catalogQuery: '/catalog?category=readymade-garments',
    },
  },
};

const ALL_LOOK_KEYS: OutfitPresetKey[] = ['formals', 'casuals', 'hoodie', 'summer', 'shorts'];

interface InteractiveOutfitFigureProps {
  compact?: boolean;
  className?: string;
}

function DualThemeStandingFigure({
  preset,
  isDark,
  alt,
  className = '',
}: {
  preset: OutfitPreset;
  isDark: boolean;
  alt: string;
  className?: string;
}) {
  return (
    <div className={`relative h-full w-full ${className}`}>
      <img
        src={preset.darkImage}
        alt={alt}
        draggable={false}
        className={`h-full w-full object-contain object-bottom transition-opacity duration-300 select-none ${
          isDark
            ? 'opacity-100 drop-shadow-[0_18px_28px_rgba(0,0,0,0.72)]'
            : 'pointer-events-none absolute inset-0 opacity-0'
        }`}
      />
      <img
        src={preset.lightImage}
        alt={alt}
        draggable={false}
        className={`h-full w-full object-contain object-bottom transition-opacity duration-300 select-none ${
          !isDark
            ? 'opacity-100 drop-shadow-[0_18px_28px_rgba(15,15,20,0.22)]'
            : 'pointer-events-none absolute inset-0 opacity-0'
        }`}
      />
    </div>
  );
}

/**
 * Interactive 5-Character Standing Runway Stage:
 * - Every single outfit (Formals, Casuals, Hoodie, Summer, Shorts) uses true transparent PNG
 *   full-body standing renders (head to sneakers) with ZERO rectangular background box.
 * - Every single outfit seamlessly inverts clothing colorways when Dark/Light theme flips.
 * - Clicking any figure or stage area sprints the chosen outfit to center and fans out all 5.
 * - Price tags sit strictly at lower torso and mid-thigh—never covering the face.
 */
export function InteractiveOutfitFigure({
  compact = false,
  className = '',
}: InteractiveOutfitFigureProps) {
  const { theme, toggleTheme, navigate } = useRozzor();
  const [expanded, setExpanded] = useState(false);
  const [sprinting, setSprinting] = useState(false);
  const [activeOutfitKey, setActiveOutfitKey] = useState<OutfitPresetKey>('hoodie');
  const [selectedPiece, setSelectedPiece] = useState<GarmentSlotKey | null>(null);
  const [chosenSize, setChosenSize] = useState<string>('L');
  const sprintTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (sprintTimerRef.current !== null) {
        window.clearTimeout(sprintTimerRef.current);
      }
    };
  }, []);

  const isDark = theme === 'dark';
  const activeOutfit = OUTFIT_PRESETS[activeOutfitKey];
  const activeSpec = selectedPiece ? activeOutfit[selectedPiece] : null;

  const otherKeys = ALL_LOOK_KEYS.filter((k) => k !== activeOutfitKey);
  const leftKeys = otherKeys.slice(0, 2);
  const rightKeys = otherKeys.slice(2, 4);

  const triggerSprintAndFocus = (targetKey?: OutfitPresetKey) => {
    if (sprintTimerRef.current !== null) {
      window.clearTimeout(sprintTimerRef.current);
    }
    if (targetKey) {
      setActiveOutfitKey(targetKey);
      setSelectedPiece(null);
    }
    setSprinting(false);
    window.requestAnimationFrame(() => {
      setSprinting(true);
    });
    sprintTimerRef.current = window.setTimeout(() => {
      setSprinting(false);
      setExpanded(true);
    }, 440);
  };

  const openPiece = (slot: GarmentSlotKey) => {
    if (!expanded) {
      triggerSprintAndFocus();
    }
    setSelectedPiece(slot);
    const defaultSizes = activeOutfit[slot].sizes;
    setChosenSize(defaultSizes[Math.min(2, defaultSizes.length - 1)] ?? defaultSizes[0] ?? 'L');
  };

  return (
    <div
      className={`rozzor-squircle relative flex flex-col justify-between overflow-hidden border transition-colors duration-300 ${
        isDark
          ? 'border-charcoal-light bg-gradient-to-b from-[#0b0b0e] via-[#0d0d11] to-[#17171c] text-platinum shadow-[0_28px_64px_-20px_rgba(0,0,0,0.92)]'
          : 'border-charcoal bg-gradient-to-b from-[#f7f7f9] via-[#f1f2f5] to-[#e4e6ec] text-platinum shadow-[0_28px_64px_-24px_rgba(13,13,13,0.18)]'
      } ${className}`}
    >
      {/* Subtle Top Spotlight Glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-[76%] ${
          isDark
            ? 'bg-[radial-gradient(ellipse_at_50%_28%,rgba(255,255,255,0.08)_0%,transparent_68%)]'
            : 'bg-[radial-gradient(ellipse_at_50%_28%,rgba(255,255,255,0.95)_0%,transparent_68%)]'
        }`}
      />

      {/* Top Wardrobe Status Strip */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-5 pt-4 sm:px-6">
        <div className="min-w-0">
          <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.14em] text-silver-muted truncate">
            {activeOutfit.title}
          </p>
          {!expanded && (
            <p className="text-[11px] text-silver-dim">
              All 5 standing figures invert with theme · Tap stage to line up all looks
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {expanded && (
            <button
              type="button"
              onClick={() => {
                setExpanded(false);
                setSelectedPiece(null);
              }}
              className="rozzor-glass-btn rozzor-squircle-xs px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
            >
              Solo View
            </button>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            className="rozzor-glass-btn rozzor-squircle-sm inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
            title="Invert theme & all 5 outfit colorways"
          >
            {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>Invert</span>
          </button>
        </div>
      </div>

      {/* Main Transparent Standing Character Runway (NO photo boxes or rectangular frames) */}
      <div
        onClick={() => {
          if (!expanded && !sprinting) {
            triggerSprintAndFocus();
          }
        }}
        role={!expanded ? 'button' : undefined}
        tabIndex={!expanded ? 0 : undefined}
        onKeyDown={(e) => {
          if (!expanded && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            triggerSprintAndFocus();
          }
        }}
        aria-label={!expanded ? 'Click character stage to sprint to center and reveal all 5 standing outfits' : undefined}
        className={`relative mx-auto flex w-full items-end justify-center overflow-hidden px-1 pb-2 pt-3 ${
          !expanded ? 'cursor-pointer' : ''
        } ${compact ? 'h-[430px] sm:h-[490px]' : 'min-h-[480px] flex-1 sm:min-h-[560px]'}`}
      >
        {/* Realistic Floor Horizon & Elliptical Contact Shadow */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-16 ${
            isDark
              ? 'bg-gradient-to-t from-black/55 via-white/[0.03] to-transparent border-t border-white/[0.06]'
              : 'bg-gradient-to-t from-black/[0.09] via-black/[0.02] to-transparent border-t border-black/[0.06]'
          }`}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-4 left-1/2 h-5 w-[86%] -translate-x-1/2 rounded-full blur-xl ${
            isDark ? 'bg-black/85' : 'bg-black/25'
          }`}
        />

        {/* Standing 5-Figure Perspective V-Formation: All 5 figures cleanly visible at every width */}
        <div className="relative z-10 h-full w-full">
          {/* LEFT 2 STANDING FIGURES (Outer Left + Inner Left) */}
          {expanded &&
            leftKeys.map((k, idx) => {
              const preset = OUTFIT_PRESETS[k];
              const isFar = idx === 0;
              return (
                <div
                  key={k}
                  className={`pointer-events-none absolute -translate-x-1/2 transition-all duration-300 hover:z-40 ${
                    isFar
                      ? 'bottom-10 left-[12.5%] z-10 h-[59%] w-[24%] sm:bottom-11 sm:left-[12%] sm:h-[66%] sm:w-[20%]'
                      : 'bottom-8 left-[30%] z-20 h-[72%] w-[28%] sm:bottom-9 sm:left-[30%] sm:h-[78%] sm:w-[24%]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerSprintAndFocus(k);
                    }}
                    style={{ animationDelay: `${idx * 80}ms` }}
                    className={`pointer-events-auto rozzor-stride-left group relative flex h-full w-full flex-col items-center justify-end transition-transform duration-300 hover:-translate-y-2 hover:scale-[1.06] cursor-pointer ${
                      isFar ? 'opacity-90 hover:opacity-100' : 'opacity-95 hover:opacity-100'
                    }`}
                    title={`Switch to ${preset.shortLabel}`}
                    aria-label={`Switch center outfit to ${preset.shortLabel}`}
                  >
                    <DualThemeStandingFigure
                      preset={preset}
                      isDark={isDark}
                      alt={`ROZZOR standing figure in ${preset.shortLabel}`}
                      className="h-full w-full"
                    />
                    <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-jet/90 px-2 py-0.5 font-mono-tabular text-[9px] font-semibold uppercase tracking-wider text-silver backdrop-blur-sm transition-colors group-hover:text-platinum">
                      {preset.shortLabel}
                    </span>
                  </button>
                </div>
              );
            })}

          {/* CENTER STANDING LEAD FIGURE */}
          <div
            className={`absolute left-1/2 z-30 -translate-x-1/2 transition-all duration-500 ${
              expanded
                ? 'bottom-7 h-[86%] w-[34%] sm:bottom-7 sm:h-[90%] sm:w-[28%]'
                : 'bottom-3 h-[96%] w-[78%] max-w-[330px]'
            }`}
          >
            <div
              className={`relative h-full w-full select-none ${
                sprinting ? 'rozzor-sprint-center' : 'rozzor-figure-float'
              }`}
            >
              <DualThemeStandingFigure
                preset={activeOutfit}
                isDark={isDark}
                alt={`ROZZOR standing figure wearing ${activeOutfit.title}`}
              />

              {/* Top Garment Hit-Zone — Lower Torso Side Edge, 100% Clear of Head/Face */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openPiece('top');
                }}
                className="group absolute left-[12%] top-[34%] z-20 h-[24%] w-[76%] cursor-pointer"
                aria-label={`Inspect ${activeOutfit.top.name} price and fabric`}
              >
                <span
                  className={`rozzor-garment-tag rozzor-squircle-xs absolute inline-flex items-center gap-1 whitespace-nowrap font-semibold shadow-lg transition-transform duration-200 group-hover:scale-105 ${
                    expanded
                      ? 'left-1/2 top-[52%] -translate-x-1/2 px-2 py-0.5 text-[9px] sm:text-[9.5px]'
                      : '-right-4 top-[55%] px-2.5 py-1 text-[10px]'
                  }`}
                >
                  <span>
                    {activeOutfit.top.label} · {formatInr(activeOutfit.top.priceInr)}
                  </span>
                </span>
              </button>

              {/* Bottom Garment Hit-Zone — Mid-Thigh Pocket Edge */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openPiece('bottom');
                }}
                className="group absolute left-[14%] top-[58%] z-20 h-[28%] w-[72%] cursor-pointer"
                aria-label={`Inspect ${activeOutfit.bottom.name} price and fabric`}
              >
                <span
                  className={`rozzor-garment-tag rozzor-squircle-xs absolute inline-flex items-center gap-1 whitespace-nowrap font-semibold shadow-lg transition-transform duration-200 group-hover:scale-105 ${
                    expanded
                      ? 'left-1/2 top-[48%] -translate-x-1/2 px-2 py-0.5 text-[9px] sm:text-[9.5px]'
                      : '-left-4 top-[42%] px-2.5 py-1 text-[10px]'
                  }`}
                >
                  <span>
                    {activeOutfit.bottom.label} · {formatInr(activeOutfit.bottom.priceInr)}
                  </span>
                </span>
              </button>

              {expanded && (
                <span className="pointer-events-none absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-silver/40 bg-platinum px-2.5 py-0.5 font-mono-tabular text-[9px] font-bold uppercase tracking-wider text-jet shadow-sm">
                  {activeOutfit.shortLabel}
                </span>
              )}
            </div>
          </div>

          {/* RIGHT 2 STANDING FIGURES (Inner Right + Outer Right) */}
          {expanded &&
            rightKeys.map((k, idx) => {
              const preset = OUTFIT_PRESETS[k];
              const isFar = idx === 1;
              return (
                <div
                  key={k}
                  className={`pointer-events-none absolute -translate-x-1/2 transition-all duration-300 hover:z-40 ${
                    isFar
                      ? 'bottom-10 left-[87.5%] z-10 h-[59%] w-[24%] sm:bottom-11 sm:left-[88%] sm:h-[66%] sm:w-[20%]'
                      : 'bottom-8 left-[70%] z-20 h-[72%] w-[28%] sm:bottom-9 sm:left-[70%] sm:h-[78%] sm:w-[24%]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerSprintAndFocus(k);
                    }}
                    style={{ animationDelay: `${(idx + 2) * 80}ms` }}
                    className={`pointer-events-auto rozzor-stride-right group relative flex h-full w-full flex-col items-center justify-end transition-transform duration-300 hover:-translate-y-2 hover:scale-[1.06] cursor-pointer ${
                      isFar ? 'opacity-90 hover:opacity-100' : 'opacity-95 hover:opacity-100'
                    }`}
                    title={`Switch to ${preset.shortLabel}`}
                    aria-label={`Switch center outfit to ${preset.shortLabel}`}
                  >
                    <DualThemeStandingFigure
                      preset={preset}
                      isDark={isDark}
                      alt={`ROZZOR standing figure in ${preset.shortLabel}`}
                      className="h-full w-full"
                    />
                    <span className="absolute -bottom-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-jet/90 px-2 py-0.5 font-mono-tabular text-[9px] font-semibold uppercase tracking-wider text-silver backdrop-blur-sm transition-colors group-hover:text-platinum">
                      {preset.shortLabel}
                    </span>
                  </button>
                </div>
              );
            })}
        </div>

        {/* Center Prompt Chip when in Solo View */}
        {!expanded && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerSprintAndFocus();
            }}
            className="rozzor-glass-btn-solid rozzor-squircle-sm absolute bottom-4 right-4 z-30 inline-flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-semibold shadow-editorial cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Line Up All 5 Looks</span>
          </button>
        )}

        {/* Garment Spec Overlay Card */}
        {activeSpec && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="rozzor-modal-in rozzor-hang-tag rozzor-squircle-md absolute inset-x-3 bottom-3 z-40 max-h-[84%] overflow-y-auto p-4 sm:inset-x-5 sm:bottom-5 sm:p-5"
            role="dialog"
            aria-label={activeSpec.name}
          >
            <button
              type="button"
              onClick={() => setSelectedPiece(null)}
              className="rozzor-glass-btn rozzor-squircle-xs absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center cursor-pointer"
              aria-label="Close garment details"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-start gap-3 pr-9">
              <div className="rozzor-garment-tag rozzor-squircle-xs flex h-10 w-10 shrink-0 items-center justify-center">
                <RozzorShirtCrest size={20} className="text-platinum" />
              </div>
              <div className="min-w-0">
                <p className="font-mono-tabular text-[10px] font-medium uppercase tracking-[0.14em] text-silver">
                  {activeSpec.sku} · {activeSpec.category}
                </p>
                <h3 className="mt-0.5 font-display text-base font-bold tracking-[0.03em] text-platinum sm:text-lg">
                  {activeSpec.name}
                </h3>
              </div>
            </div>

            <div className="mt-3 grid gap-2.5 border-y border-charcoal py-3 text-xs sm:grid-cols-2">
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-silver-dim">
                  Price
                </p>
                <p className="mt-0.5 font-mono-tabular text-lg font-bold text-platinum">
                  {formatInr(activeSpec.priceInr)}
                </p>
              </div>
              <div>
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-silver-dim">
                  Cloth &amp; Weight
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 font-medium text-platinum">
                  <Layers className="h-3.5 w-3.5 shrink-0 text-silver" />
                  <span>{activeSpec.gsm}</span>
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="font-medium text-silver-light">{activeSpec.fabric}</p>
                <p className="mt-0.5 text-[11px] text-silver-muted">{activeSpec.weave}</p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {activeSpec.sizes.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setChosenSize(sz)}
                    className={`rozzor-squircle-xs min-w-[34px] px-2.5 py-1 font-mono-tabular text-[11px] font-semibold cursor-pointer ${
                      chosenSize === sz ? 'rozzor-glass-btn-solid' : 'rozzor-glass-btn'
                    }`}
                  >
                    {sz}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => navigate(activeSpec.catalogQuery)}
                className="rozzor-glass-btn-solid rozzor-squircle-sm inline-flex items-center gap-1.5 px-3.5 py-2 text-[11px] font-semibold cursor-pointer"
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                <span>View in Store ({chosenSize})</span>
                <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom 5-Look Quick Controls */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-t border-charcoal/80 bg-jet/85 px-4 py-3 backdrop-blur-md sm:px-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {ALL_LOOK_KEYS.map((key) => {
            const preset = OUTFIT_PRESETS[key];
            const isSelected = activeOutfitKey === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => triggerSprintAndFocus(key)}
                className={`rozzor-squircle-xs px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                  isSelected ? 'rozzor-glass-btn-solid' : 'rozzor-glass-btn'
                }`}
              >
                {preset.shortLabel}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => openPiece('top')}
            className={`rozzor-squircle-xs px-2.5 py-1 text-[10px] font-semibold cursor-pointer ${
              selectedPiece === 'top' ? 'rozzor-glass-btn-solid' : 'rozzor-glass-btn'
            }`}
          >
            {activeOutfit.top.label} · {formatInr(activeOutfit.top.priceInr)}
          </button>
          <button
            type="button"
            onClick={() => openPiece('bottom')}
            className={`rozzor-squircle-xs px-2.5 py-1 text-[10px] font-semibold cursor-pointer ${
              selectedPiece === 'bottom' ? 'rozzor-glass-btn-solid' : 'rozzor-glass-btn'
            }`}
          >
            {activeOutfit.bottom.label} · {formatInr(activeOutfit.bottom.priceInr)}
          </button>
        </div>
      </div>
    </div>
  );
}
