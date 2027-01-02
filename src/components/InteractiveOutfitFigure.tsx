import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Layers, Moon, ShoppingBag, Sparkles, Sun, X } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { formatInr } from '../shared/types.ts';
import { RozzorShirtCrest } from './RozzorBrandMark.tsx';
import blackHoodieModelImg from '../assets/images/rozzor_model_black_hoodie_1798792104041.jpg';
import whiteHoodieModelImg from '../assets/images/rozzor_model_white_hoodie_1798792104013.jpg';
import formalsModelImg from '../assets/images/rozzor_model_formals_1798810904009.jpg';
import casualsModelImg from '../assets/images/rozzor_model_casuals_1798810903993.jpg';
import summerModelImg from '../assets/images/rozzor_model_summer_1798810904886.jpg';
import shortsModelImg from '../assets/images/rozzor_model_shorts_1798810906747.jpg';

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
  subtitle: string;
  getImage: (isDark: boolean) => string;
  top: GarmentPieceSpec;
  bottom: GarmentPieceSpec;
}

const OUTFIT_PRESETS: Record<OutfitPresetKey, OutfitPreset> = {
  formals: {
    key: 'formals',
    shortLabel: 'Formals',
    title: 'Formals · Two-Piece Suiting',
    subtitle: 'Charcoal wool-blend blazer with crisp white Giza poplin shirt & pressed trousers',
    getImage: () => formalsModelImg,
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
    title: 'Casuals · Overshirt & Selvedge',
    subtitle: 'Brushed slate overshirt over heavyweight crew tee & dark raw denim',
    getImage: () => casualsModelImg,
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
      label: 'Denim',
      name: 'ROZZOR Tapered Dark Denim Jean',
      category: 'Everyday Bottoms',
      priceInr: 2490,
      fabric: '99% Organic Indigo Cotton · 1% Comfort Elastane',
      gsm: '12.5 oz Raw-Wash Denim',
      weave: 'Reinforced bar-tack rivets · Matte gunmetal shank',
      sizes: ['28', '30', '32', '34', '36'],
      catalogQuery: '/catalog?category=readymade-garments',
    },
  },
  hoodie: {
    key: 'hoodie',
    shortLabel: 'Hoodie',
    title: 'Hoodie & Cargo · Theme Inverted',
    subtitle: 'Inverts automatically between Jet Black + White Cargo and Crisp White + Black Cargo',
    getImage: (isDark) => (isDark ? blackHoodieModelImg : whiteHoodieModelImg),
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
    subtitle: 'Open resort-collar off-white linen shirt paired with sand cotton chinos',
    getImage: () => summerModelImg,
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
      name: 'ROZZOR Stone Cotton-Linen Chino',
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
    subtitle: '300 GSM slate boxy crew tee paired with matte black chino utility shorts',
    getImage: () => shortsModelImg,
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
      name: 'ROZZOR Tailored Knee-Cut Shorts',
      category: 'Off-Duty Bottoms',
      priceInr: 1590,
      fabric: '100% Ripstop-Reinforced Cotton Twill',
      gsm: '285 GSM Structured Twill',
      weave: 'Clean above-knee length · Deep phone welt pocket',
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

const CHARACTER_FEATHER_MASK = {
  WebkitMaskImage: 'radial-gradient(ellipse 84% 94% at 50% 52%, #000 58%, transparent 97%)',
  maskImage: 'radial-gradient(ellipse 84% 94% at 50% 52%, #000 58%, transparent 97%)',
} as const;

/**
 * Interactive 5-Character Animated Runway Stage:
 * - Click inside stage -> hero character sprints smoothly to center stage, and 4 animated
 *   companion figures stride out cleanly (2 left, 2 right) with no boxy cards—just floating
 *   characters with floor contact shadows and gentle breathing motion.
 * - Price tags are positioned cleanly at torso-side & hip-side height—never covering his face.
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

  // Always arrange 2 figures left + 1 active center + 2 figures right (5 animated figures total)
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
    }, 460);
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
          ? 'border-charcoal-light bg-[#070709] text-platinum shadow-[0_28px_64px_-20px_rgba(0,0,0,0.92)]'
          : 'border-charcoal bg-[#e8eaee] text-platinum shadow-[0_28px_64px_-24px_rgba(13,13,13,0.22)]'
      } ${className}`}
    >
      {/* Subtle Spotlight Backdrop */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-[72%] ${
          isDark
            ? 'bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.06)_0%,transparent_72%)]'
            : 'bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.85)_0%,transparent_72%)]'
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
              Tap anywhere inside stage to sprint center &amp; line up all 5 animated outfits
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
            title="Invert theme & hoodie colorway"
          >
            {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>Invert</span>
          </button>
        </div>
      </div>

      {/* Main Borderless Runway Stage: Animated Figures (NO rectangular boxes/cards) */}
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
        aria-label={!expanded ? 'Click character stage to sprint to center and animate 5 menswear outfits' : undefined}
        className={`relative mx-auto flex w-full items-end justify-center overflow-hidden px-2 pt-2 ${
          !expanded ? 'cursor-pointer' : ''
        } ${compact ? 'h-[400px] sm:h-[465px]' : 'min-h-[455px] flex-1 sm:min-h-[545px]'}`}
      >
        {/* Horizon Runway Stage Line + Soft Glow Shadow */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute bottom-3 left-1/2 h-9 w-[86%] -translate-x-1/2 rounded-full blur-2xl ${
            isDark ? 'bg-white/10' : 'bg-black/15'
          }`}
        />

        {/* Animated 5-Figure Formation: 2 striding Left + Center Sprint Lead + 2 striding Right */}
        <div className="relative z-10 flex h-full w-full items-end justify-center">
          {/* LEFT 2 ANIMATED FIGURES (Borderless cutouts striding into formation) */}
          {expanded && (
            <div className="flex h-[74%] items-end -space-x-4 sm:-space-x-3 mr-1 sm:mr-2">
              {leftKeys.map((k, idx) => {
                const preset = OUTFIT_PRESETS[k];
                const isFar = idx === 0;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerSprintAndFocus(k);
                    }}
                    style={{
                      animationDelay: `${idx * 90}ms`,
                    }}
                    className={`rozzor-stride-left group relative flex h-full flex-col items-center justify-end transition-transform duration-300 hover:-translate-y-2 hover:scale-105 cursor-pointer ${
                      isFar
                        ? 'w-[76px] opacity-80 sm:w-[104px] z-0'
                        : 'w-[86px] opacity-95 sm:w-[116px] z-10'
                    }`}
                    title={`Sprint ${preset.shortLabel} to center`}
                  >
                    <img
                      src={preset.getImage(isDark)}
                      alt={`ROZZOR animated figure in ${preset.shortLabel}`}
                      style={CHARACTER_FEATHER_MASK}
                      className={`h-[92%] w-full object-contain object-bottom contrast-[1.08] saturate-[0.98] drop-shadow-[0_12px_18px_rgba(0,0,0,0.55)] ${
                        isDark ? 'mix-blend-lighten' : ''
                      }`}
                    />
                    <span className="mt-0.5 rounded-full bg-jet/80 px-2 py-0.5 font-mono-tabular text-[9px] font-semibold uppercase tracking-wider text-silver backdrop-blur-sm transition-colors group-hover:text-platinum">
                      {preset.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* CENTER SPRINTING LEAD FIGURE */}
          <div
            className={`relative z-20 h-full shrink-0 select-none transition-all duration-500 ${
              expanded ? 'w-[205px] sm:w-[270px]' : 'w-[295px] -translate-x-5 sm:w-[350px] sm:-translate-x-8'
            } ${sprinting ? 'rozzor-sprint-center' : 'rozzor-figure-float'}`}
          >
            {activeOutfitKey === 'hoodie' ? (
              <>
                <img
                  src={blackHoodieModelImg}
                  alt="ROZZOR character in black hoodie and white utility cargo pants"
                  style={CHARACTER_FEATHER_MASK}
                  className={`h-full w-full object-contain object-bottom contrast-[1.08] saturate-[0.98] transition-opacity duration-300 ${
                    isDark ? 'opacity-100 mix-blend-lighten' : 'opacity-0 pointer-events-none absolute inset-0'
                  }`}
                />
                <img
                  src={whiteHoodieModelImg}
                  alt="ROZZOR character in white hoodie and black utility cargo pants"
                  style={CHARACTER_FEATHER_MASK}
                  className={`h-full w-full object-contain object-bottom contrast-[1.08] saturate-[0.98] transition-opacity duration-300 ${
                    !isDark ? 'opacity-100' : 'opacity-0 pointer-events-none absolute inset-0'
                  }`}
                />
              </>
            ) : (
              <img
                src={activeOutfit.getImage(isDark)}
                alt={`ROZZOR character wearing ${activeOutfit.title}`}
                style={CHARACTER_FEATHER_MASK}
                className={`h-full w-full object-contain object-bottom contrast-[1.08] saturate-[0.98] ${
                  isDark ? 'mix-blend-lighten' : ''
                }`}
              />
            )}

            {/* Top Garment Hit-Zone — Price tag placed strictly at LOWER TORSO / SIDE EDGE, completely clear of face */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openPiece('top');
              }}
              className="group absolute left-[18%] top-[44%] z-20 h-[25%] w-[64%] cursor-pointer"
              aria-label={`Inspect ${activeOutfit.top.name} price and fabric`}
            >
              <span className="rozzor-garment-tag rozzor-squircle-xs absolute -right-2 top-[52%] inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold shadow-lg transition-transform duration-200 group-hover:scale-105">
                <span>{activeOutfit.top.label} · {formatInr(activeOutfit.top.priceInr)}</span>
              </span>
            </button>

            {/* Bottom Garment Hit-Zone — Price tag anchored at MID-THIGH / POCKET EDGE */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openPiece('bottom');
              }}
              className="group absolute left-[20%] top-[69%] z-20 h-[28%] w-[60%] cursor-pointer"
              aria-label={`Inspect ${activeOutfit.bottom.name} price and fabric`}
            >
              <span className="rozzor-garment-tag rozzor-squircle-xs absolute -left-2 top-[34%] inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold shadow-lg transition-transform duration-200 group-hover:scale-105">
                <span>{activeOutfit.bottom.label} · {formatInr(activeOutfit.bottom.priceInr)}</span>
              </span>
            </button>
          </div>

          {/* RIGHT 2 ANIMATED FIGURES (Borderless cutouts striding into formation) */}
          {expanded && (
            <div className="flex h-[74%] items-end -space-x-4 sm:-space-x-3 ml-1 sm:ml-2">
              {rightKeys.map((k, idx) => {
                const preset = OUTFIT_PRESETS[k];
                const isFar = idx === 1;
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerSprintAndFocus(k);
                    }}
                    style={{
                      animationDelay: `${(idx + 2) * 90}ms`,
                    }}
                    className={`rozzor-stride-right group relative flex h-full flex-col items-center justify-end transition-transform duration-300 hover:-translate-y-2 hover:scale-105 cursor-pointer ${
                      isFar
                        ? 'w-[76px] opacity-80 sm:w-[104px] z-0'
                        : 'w-[86px] opacity-95 sm:w-[116px] z-10'
                    }`}
                    title={`Sprint ${preset.shortLabel} to center`}
                  >
                    <img
                      src={preset.getImage(isDark)}
                      alt={`ROZZOR animated figure in ${preset.shortLabel}`}
                      style={CHARACTER_FEATHER_MASK}
                      className={`h-[92%] w-full object-contain object-bottom contrast-[1.08] saturate-[0.98] drop-shadow-[0_12px_18px_rgba(0,0,0,0.55)] ${
                        isDark ? 'mix-blend-lighten' : ''
                      }`}
                    />
                    <span className="mt-0.5 rounded-full bg-jet/80 px-2 py-0.5 font-mono-tabular text-[9px] font-semibold uppercase tracking-wider text-silver backdrop-blur-sm transition-colors group-hover:text-platinum">
                      {preset.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Center Prompt Chip when ready before clicking */}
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
            <span>Run to Center (5 Looks)</span>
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
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>View in Store ({chosenSize})</span>
                <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom 5-Look Runway Quick Controls */}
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
