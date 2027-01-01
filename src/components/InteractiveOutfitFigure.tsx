import { useState } from 'react';
import { ArrowUpRight, Layers, Moon, ShoppingBag, Sparkles, Sun, X } from 'lucide-react';
import { useRozzor } from '../context/RozzorContext.tsx';
import { formatInr } from '../shared/types.ts';
import { RozzorShirtCrest, RozzorWovenTag } from './RozzorBrandMark.tsx';
import blackHoodieModelImg from '../assets/images/rozzor_model_black_hoodie_1798792104041.jpg';
import whiteHoodieModelImg from '../assets/images/rozzor_model_white_hoodie_1798792104013.jpg';

type GarmentPieceKey = 'hoodie' | 'pants';

interface GarmentSpec {
  key: GarmentPieceKey;
  sku: string;
  name: string;
  category: string;
  priceInr: number;
  fabric: string;
  gsm: string;
  weave: string;
  colorDark: string;
  colorLight: string;
  sizes: string[];
  care: string;
  catalogQuery: string;
}

const GARMENT_SPECS: Record<GarmentPieceKey, GarmentSpec> = {
  hoodie: {
    key: 'hoodie',
    sku: 'RZR-HD-420',
    name: 'ROZZOR Sovereign Fleece Hoodie',
    category: 'Heavyweight Menswear Top',
    priceInr: 2490,
    fabric: '100% Long-Staple Combed French Terry Cotton',
    gsm: '420 GSM Heavy Brushed Fleece',
    weave: 'Compact Loop-Back Knit · Silver R Chest Monogram',
    colorDark: 'Jet Black (#0D0D0D) · Brushed Silver Crest',
    colorLight: 'Crisp Platinum White (#F2F2F2) · Obsidian Crest',
    sizes: ['S', 'M', 'L', 'XL', 'XXL'],
    care: '30°C cold wash · Do not bleach · Warm iron inside out',
    catalogQuery: '/catalog?category=readymade-garments',
  },
  pants: {
    key: 'pants',
    sku: 'RZR-CG-310',
    name: 'ROZZOR Tactical Utility Cargo Trouser',
    category: 'Structured Menswear Bottoms',
    priceInr: 2890,
    fabric: '98% Combed Cotton Twill · 2% Elastane Recovery',
    gsm: '310 GSM High-Density Twill',
    weave: '6-Pocket Utility Cut · Matte Hardware Buckle Straps',
    colorDark: 'Crisp White (#F2F2F2) · Gunmetal Straps',
    colorLight: 'Jet Black (#0D0D0D) · Brushed Silver Hardware',
    sizes: ['28', '30', '32', '34', '36'],
    care: 'Gentle machine wash · Hang dry · Steamed press',
    catalogQuery: '/catalog?category=mens-clothing-fabrics',
  },
};

interface InteractiveOutfitFigureProps {
  compact?: boolean;
  className?: string;
}

/**
 * Interactive 3D Stylized ROZZOR Menswear Character:
 * - Dark theme: Black Hoodie + White Cargo Pants
 * - Light theme: Inverted White Hoodie + Black Cargo Pants
 * - Touch/click directly on Hoodie or Cargo Pants to pop up price, fabric, GSM & sizes.
 */
export function InteractiveOutfitFigure({
  compact = false,
  className = '',
}: InteractiveOutfitFigureProps) {
  const { theme, toggleTheme, navigate } = useRozzor();
  const [selectedPiece, setSelectedPiece] = useState<GarmentPieceKey | null>(null);
  const [chosenSize, setChosenSize] = useState<string>('L');

  const isDark = theme === 'dark';
  const activeSpec = selectedPiece ? GARMENT_SPECS[selectedPiece] : null;

  const openPiece = (piece: GarmentPieceKey) => {
    setSelectedPiece(piece);
    setChosenSize(piece === 'hoodie' ? 'L' : '32');
  };

  return (
    <div
      className={`rozzor-squircle relative flex flex-col justify-between overflow-hidden border transition-colors duration-300 ${
        isDark
          ? 'border-charcoal-light bg-[#09090b] text-platinum shadow-[0_28px_64px_-20px_rgba(0,0,0,0.92)]'
          : 'border-charcoal bg-[#e8eaee] text-platinum shadow-[0_28px_64px_-24px_rgba(13,13,13,0.22)]'
      } ${className}`}
    >
      {/* Top interactive status bar inside character stage */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-5 pt-4 sm:px-6">
        <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.14em] text-silver-muted">
          {isDark ? 'Black Hoodie · White Cargo' : 'White Hoodie · Black Cargo'}
        </p>

        <button
          type="button"
          onClick={toggleTheme}
          className="rozzor-glass-btn rozzor-squircle-sm inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold cursor-pointer"
          title="Invert outfit palette"
        >
          {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          <span>Invert Outfit</span>
        </button>
      </div>

      {/* Main Figure Stage with dual theme crossfade + touchable garment hit-zones */}
      <div
        className={`relative mx-auto flex w-full items-center justify-center overflow-hidden ${
          compact ? 'h-[390px] sm:h-[440px]' : 'min-h-[440px] flex-1 sm:min-h-[540px]'
        }`}
      >
        <div className="rozzor-figure-float relative h-full w-full max-w-[440px] select-none">
          {/* Dark Mode Image: Black Hoodie + White Cargo Pants (natural skin + crisp contrast) */}
          <img
            src={blackHoodieModelImg}
            alt="ROZZOR Menswear model wearing black hoodie and white utility cargo pants"
            className={`absolute inset-0 h-full w-full object-contain object-bottom contrast-[1.07] saturate-[0.98] transition-opacity duration-500 ${
              isDark ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          />

          {/* Light Mode Inverted Image: White Hoodie + Black Cargo Pants (natural skin + crisp contrast) */}
          <img
            src={whiteHoodieModelImg}
            alt="ROZZOR Menswear model wearing white hoodie and black utility cargo pants"
            className={`absolute inset-0 h-full w-full object-contain object-bottom contrast-[1.07] saturate-[0.98] transition-opacity duration-500 ${
              !isDark ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          />

          {/* Touchable Hit-Zone 1: Hoodie / Top (chest, shoulders, arms) */}
          <button
            type="button"
            onClick={() => openPiece('hoodie')}
            className="rozzor-squircle group absolute left-[20%] top-[27%] z-10 h-[37%] w-[60%] border border-transparent transition-colors hover:border-silver/35 focus-visible:border-silver cursor-pointer"
            aria-label="Inspect hoodie price and fabric details"
          >
            <span className="rozzor-garment-tag rozzor-squircle-sm absolute right-[4%] top-[24%] inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-semibold shadow-lg transition-transform duration-200 group-hover:scale-105">
              <span>Hoodie · {formatInr(GARMENT_SPECS.hoodie.priceInr)}</span>
            </span>
          </button>

          {/* Touchable Hit-Zone 2: Cargo Pants (lower legs / utility pockets) */}
          <button
            type="button"
            onClick={() => openPiece('pants')}
            className="rozzor-squircle group absolute left-[22%] top-[65%] z-10 h-[33%] w-[56%] border border-transparent transition-colors hover:border-silver/35 focus-visible:border-silver cursor-pointer"
            aria-label="Inspect cargo pants price and fabric details"
          >
            <span className="rozzor-garment-tag rozzor-squircle-sm absolute left-[6%] top-[36%] inline-flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-semibold shadow-lg transition-transform duration-200 group-hover:scale-105">
              <span>Cargo · {formatInr(GARMENT_SPECS.pants.priceInr)}</span>
            </span>
          </button>
        </div>

        {/* Garment Detail Pop-up Overlay (appears when touching/tapping Hoodie or Pants) */}
        {activeSpec && (
          <div
            className="rozzor-modal-in rozzor-hang-tag rozzor-squircle-md absolute inset-x-3 bottom-3 z-30 max-h-[84%] overflow-y-auto p-4 sm:inset-x-5 sm:bottom-5 sm:p-5"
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
                  Colorway
                </p>
                <p className="mt-0.5 font-medium text-silver-light">
                  {isDark ? activeSpec.colorDark : activeSpec.colorLight}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="font-mono-tabular text-[10px] uppercase tracking-[0.12em] text-silver-dim">
                  Cloth &amp; Weave
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 font-medium text-platinum">
                  <Layers className="h-3.5 w-3.5 shrink-0 text-silver" />
                  <span>
                    {activeSpec.fabric} · {activeSpec.gsm}
                  </span>
                </p>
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

      {/* Bottom Interactive Piece Selector Strip (easy thumb reach on mobile) */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-t border-charcoal/80 bg-jet/85 px-5 py-3 backdrop-blur-md">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-silver-muted">
          <Sparkles className="h-3.5 w-3.5 text-silver" />
          <span>Tap the clothes or choose a piece</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => openPiece('hoodie')}
            className={`rozzor-squircle-xs px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
              selectedPiece === 'hoodie' ? 'rozzor-glass-btn-solid' : 'rozzor-glass-btn'
            }`}
          >
            {isDark ? 'Black Hoodie' : 'White Hoodie'}
          </button>
          <button
            type="button"
            onClick={() => openPiece('pants')}
            className={`rozzor-squircle-xs px-3 py-1.5 text-[11px] font-semibold cursor-pointer ${
              selectedPiece === 'pants' ? 'rozzor-glass-btn-solid' : 'rozzor-glass-btn'
            }`}
          >
            {isDark ? 'White Cargo' : 'Black Cargo'}
          </button>
        </div>
      </div>
    </div>
  );
}
