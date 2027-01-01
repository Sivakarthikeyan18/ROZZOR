import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { RozzorShirtCrest } from './RozzorBrandMark.tsx';

interface MenswearTagsShowcaseProps {
  onExploreCatalog: () => void;
  onOpenContact: () => void;
}

const SIZES = ['S', 'M', 'L', 'XL', 'XXL'] as const;

/**
 * Real animated hanging & stitched menswear garment tags inspired by the
 * ROZZOR Complete Label Set — featuring true pendulum sway physics, varied physical
 * die-cut shapes (tall chamfered hang tags, woven neck label, square loop size tab,
 * care ribbon, circular seal, stitched leather patch), deep drop shadows, and silver glint.
 */
export function MenswearTagsShowcase({
  onExploreCatalog,
  onOpenContact,
}: MenswearTagsShowcaseProps) {
  const [sizeIdx, setSizeIdx] = useState(1); // 'M'
  const [sealSpun, setSealSpun] = useState(false);

  return (
    <section
      className="relative mx-auto max-w-7xl overflow-hidden px-4 py-14 sm:px-6 lg:px-10 lg:py-20"
      aria-label="Animated ROZZOR hanging garment tags and labels"
    >
      {/* Header Row */}
      <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono-tabular text-[11px] font-medium uppercase tracking-[0.16em] text-silver">
            Garment Finishing
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-[0.03em] text-platinum sm:text-[40px]">
            Woven Labels &amp; Hang Tags
          </h2>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-silver-muted">
            Every shirt, hoodie, and suiting parcel ships with heavy 400gsm silver-foil hang tags, stitched neck labels, wash care ribbons, and embossed leather patches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onExploreCatalog}
            className="rozzor-glass-btn-solid rozzor-squircle-sm inline-flex min-h-[42px] items-center gap-2 px-5 text-xs font-semibold cursor-pointer"
          >
            <span>Browse Shop</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenContact}
            className="rozzor-glass-btn rozzor-squircle-sm inline-flex min-h-[42px] items-center gap-2 px-4 text-xs font-semibold cursor-pointer"
          >
            <span>Message Desk</span>
          </button>
        </div>
      </div>

      {/* Horizontal Brushed-Steel Garment Rail holding real suspended hanging tags */}
      <div className="relative pt-3">
        <div
          className="h-[3px] w-full rounded-full bg-gradient-to-r from-transparent via-silver/70 to-transparent shadow-[0_2px_12px_rgba(192,192,192,0.35)]"
          aria-hidden="true"
        />

        {/* Row 1: Suspended Swinging Tags (Various Shapes hanging from cords & grommets) */}
        <div className="grid grid-cols-1 items-start gap-8 pt-0 sm:grid-cols-2 lg:grid-cols-4">
          {/* 1. Hanging Front Hang-Tag (Chamfered Matte Black 400gsm + Braided Cord + R Cord Lock) */}
          <div className="rozzor-pendulum-a flex flex-col items-center">
            {/* Braided cord & cord-lock cube anchored to rail */}
            <div className="relative flex flex-col items-center" aria-hidden="true">
              <div className="h-2.5 w-2.5 -mt-1.5 rounded-full border border-silver/70 bg-charcoal shadow-sm" />
              <div className="h-7 w-[2px] bg-gradient-to-b from-silver/80 to-silver/35" />
              <span className="rozzor-garment-tag rozzor-squircle-xs -my-1 inline-flex h-4 w-4 items-center justify-center text-[8px] font-bold">
                R
              </span>
              <div className="h-5 w-[2px] bg-gradient-to-b from-silver/50 to-silver/75" />
            </div>

            <div className="rozzor-hang-tag rozzor-foil-glint group relative w-[205px] rounded-t-[10px] rounded-b-[4px] px-5 pb-7 pt-5 text-center shadow-[0_28px_48px_-14px_rgba(0,0,0,0.88)] transition-transform duration-300 hover:scale-[1.03]">
              {/* Top punched silver eyelet */}
              <div className="mx-auto mb-5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-silver/80 bg-jet shadow-inner" />

              <RozzorShirtCrest size={34} className="mx-auto text-platinum" />
              <p className="mt-2.5 font-display text-lg font-bold tracking-[0.22em] text-platinum">
                ROZZOR
              </p>
              <p className="mt-0.5 text-[8.5px] font-bold uppercase tracking-[0.28em] text-silver-muted">
                Premium Menswear
              </p>

              <div className="mx-auto my-6 h-px w-16 bg-gradient-to-r from-transparent via-silver/45 to-transparent" />

              <p className="font-mono-tabular text-[9.5px] font-semibold uppercase tracking-[0.2em] text-silver">
                Built For Excellence
              </p>
              <p className="mt-2 font-mono-tabular text-[9px] text-silver-dim">
                90×55mm · 400gsm Foil
              </p>
            </div>
          </div>

          {/* 2. Hanging Back Hang-Tag (Dual Cord + Manifesto & URL) */}
          <div className="rozzor-pendulum-b flex flex-col items-center">
            <div className="relative flex flex-col items-center" aria-hidden="true">
              <div className="h-2.5 w-2.5 -mt-1.5 rounded-full border border-silver/70 bg-charcoal shadow-sm" />
              <div className="h-12 w-[2px] bg-gradient-to-b from-silver/80 via-silver/45 to-silver/75" />
            </div>

            <div className="rozzor-hang-tag rozzor-foil-glint relative w-[205px] rounded-[6px] px-5 pb-7 pt-5 text-center shadow-[0_28px_48px_-14px_rgba(0,0,0,0.88)] transition-transform duration-300 hover:scale-[1.03]">
              <div className="mx-auto mb-5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-silver/80 bg-jet shadow-inner" />

              <p className="font-display text-sm font-bold tracking-[0.22em] text-platinum">
                ROZZOR
              </p>
              <div className="mx-auto my-3 h-px w-20 bg-silver/30" />

              <p className="font-mono-tabular text-[10px] font-medium uppercase leading-relaxed tracking-[0.16em] text-silver-light">
                Crafted With Precision.
                <br />
                Designed For
                <br />
                The Modern Man.
              </p>

              <div className="mt-7 flex flex-col items-center">
                <RozzorShirtCrest size={22} className="text-silver" />
                <p className="mt-2 font-mono-tabular text-[9px] font-semibold tracking-[0.18em] text-silver-muted">
                  WWW.ROZZOR.COM
                </p>
              </div>
            </div>
          </div>

          {/* 3. Tall Vertical Woven Care Ribbon (Swaying Silk-Satin Ribbon Shape 30x70mm) */}
          <div className="rozzor-pendulum-c flex flex-col items-center">
            <div className="relative flex flex-col items-center" aria-hidden="true">
              <div className="h-2.5 w-2.5 -mt-1.5 rounded-full border border-silver/70 bg-charcoal shadow-sm" />
              <div className="h-9 w-[2px] bg-gradient-to-b from-silver/80 to-silver/45" />
            </div>

            <div className="rozzor-garment-tag rozzor-foil-glint rozzor-squircle-sm relative w-[164px] border-t-4 border-t-silver/50 px-4 pb-6 pt-4 text-center font-mono-tabular shadow-[0_24px_42px_-12px_rgba(0,0,0,0.85)] transition-transform duration-300 hover:scale-[1.03]">
              <RozzorShirtCrest size={20} className="mx-auto text-platinum" />
              <p className="mt-1 font-display text-xs font-bold tracking-[0.2em] text-platinum">
                ROZZOR
              </p>
              <p className="mt-2 text-[9px] uppercase tracking-[0.14em] text-silver-light">
                Made In India
              </p>
              <p className="text-[9px] uppercase tracking-[0.14em] text-silver">
                100% Cotton
              </p>

              {/* Care Symbols Row */}
              <div className="my-3 flex items-center justify-center gap-2 border-y border-silver/20 py-2 text-[9px] font-bold text-silver-light">
                <span className="border border-silver/40 px-1">30°</span>
                <span className="border border-silver/40 px-1">×△</span>
                <span className="border border-silver/40 px-1">◯</span>
                <span className="border border-silver/40 px-1">⏣</span>
              </div>

              <div className="space-y-1 text-[8px] uppercase leading-tight tracking-[0.1em] text-silver-muted">
                <p>Machine Wash Cold</p>
                <p>With Like Colors</p>
                <p>Do Not Bleach</p>
                <p>Warm Iron · No Dry Clean</p>
              </div>
            </div>
          </div>

          {/* 4. Circular Die-Cut Packaging Seal + Folded Square Collar Size Tab */}
          <div className="flex flex-col items-center gap-7 pt-4">
            {/* Hanging Square Folded Size Tab (Interactive click cycles S/M/L/XL/XXL) */}
            <div className="rozzor-pendulum-a flex flex-col items-center">
              <div className="h-4 w-12 rounded-t-[2px] border-x border-t border-silver/40 bg-charcoal/80" aria-hidden="true" />
              <button
                type="button"
                onClick={() => setSizeIdx((prev) => (prev + 1) % SIZES.length)}
                className="rozzor-garment-tag rozzor-foil-glint rozzor-squircle-sm flex h-16 w-16 flex-col items-center justify-center shadow-[0_18px_32px_-8px_rgba(0,0,0,0.85)] transition-transform hover:scale-105 cursor-pointer"
                title="Tap to cycle menswear collar size tab"
              >
                <span className="font-display text-xl font-bold text-platinum">
                  {SIZES[sizeIdx]}
                </span>
                <span className="mt-0.5 font-mono-tabular text-[7.5px] uppercase tracking-[0.14em] text-silver-dim">
                  Tap Size
                </span>
              </button>
            </div>

            {/* Die-Cut Circular Packaging Sticker / Seal (40mm Diameter) */}
            <button
              type="button"
              onClick={() => setSealSpun((v) => !v)}
              className={`rozzor-hang-tag rozzor-foil-glint group relative flex h-36 w-36 flex-col items-center justify-center rounded-full p-4 text-center shadow-[0_24px_46px_-12px_rgba(0,0,0,0.9)] transition-all duration-500 hover:-translate-y-1 cursor-pointer ${
                sealSpun ? 'rotate-[360deg]' : ''
              }`}
              title="Packaging sticker seal (40mm matte metallic)"
            >
              <span className="pointer-events-none absolute inset-1.5 rounded-full border border-silver/30" aria-hidden="true" />
              <RozzorShirtCrest size={26} className="text-platinum" />
              <p className="mt-1.5 font-display text-sm font-bold tracking-[0.2em] text-platinum">
                ROZZOR
              </p>
              <p className="mt-0.5 text-[7.5px] font-bold uppercase tracking-[0.22em] text-silver-muted">
                Packaging Seal
              </p>
            </button>
          </div>
        </div>

        {/* Row 2: Wide Woven Collar Label (60x30mm) + Stitched Debossed Leather Patch (60x40mm) */}
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          {/* Wide Woven Main Label */}
          <div className="rozzor-hang-tag rozzor-foil-glint flex flex-col justify-between rounded-xl p-6 shadow-editorial">
            <div className="flex items-center justify-between font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-silver-dim">
              <span>Main Woven Collar Label</span>
              <span>60×30mm · High-Density Satin</span>
            </div>
            <div className="rozzor-garment-tag rozzor-squircle-md my-5 flex flex-col items-center justify-center border-dashed px-6 py-7 text-center shadow-[0_18px_36px_-12px_rgba(0,0,0,0.9)] transition-transform duration-300 hover:-translate-y-0.5">
              <RozzorShirtCrest size={30} className="text-platinum" />
              <p className="mt-2 font-display text-xl font-bold tracking-[0.26em] text-platinum">
                ROZZOR
              </p>
              <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.3em] text-silver-muted">
                Premium Menswear
              </p>
            </div>
            <p className="text-xs text-silver-muted">
              Folded &amp; stitched at inner neck yoke across every tailored ROZZOR shirt and jacket.
            </p>
          </div>

          {/* Stitched PU Leather / Debossed Hem Patch */}
          <div className="rozzor-hang-tag rozzor-foil-glint flex flex-col justify-between rounded-xl p-6 shadow-editorial">
            <div className="flex items-center justify-between font-mono-tabular text-[10px] uppercase tracking-[0.18em] text-silver-dim">
              <span>Debossed Leather Hem Patch</span>
              <span>60×40mm · Bottom Placket</span>
            </div>
            <div className="my-5 flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-silver/30 bg-jet/90 px-6 py-6 text-center shadow-[inset_0_2px_12px_rgba(0,0,0,0.8),0_18px_36px_-12px_rgba(0,0,0,0.9)] transition-transform duration-300 hover:-translate-y-0.5">
              <RozzorShirtCrest size={28} className="text-silver" />
              <p className="mt-2 font-display text-lg font-bold tracking-[0.24em] text-silver-bright drop-shadow-[0_1px_0_rgba(255,255,255,0.18)]">
                ROZZOR
              </p>
              <p className="mt-1 font-mono-tabular text-[8.5px] uppercase tracking-[0.28em] text-silver-dim">
                Debossed · Heavyweight Finish
              </p>
            </div>
            <p className="text-xs text-silver-muted">
              Matte-grain bottom hem signature sewn onto heavyweight hoodies, cargo trousers, and overshirts.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
