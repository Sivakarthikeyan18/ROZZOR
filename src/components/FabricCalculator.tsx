import { useState, useMemo } from 'react';
import { Calculator, Check, Info, ShieldCheck, Sparkles } from 'lucide-react';
import { formatInr, type ProductVariant } from '../shared/types.ts';

interface FabricCalculatorProps {
  variants: ProductVariant[];
  basePriceInr: number;
  unitLabel: string;
}

export function FabricCalculator({ variants, basePriceInr, unitLabel }: FabricCalculatorProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<string>(variants[0]?.id ?? '');
  const [meters, setMeters] = useState<number>(3.5);
  const [stitchType, setStitchType] = useState<'none' | 'shirt' | 'kurta' | 'suit'>('none');

  const activeVariant =
    variants.find((v) => v.id === selectedVariantId) ?? variants[0];
  const unitPrice = activeVariant ? activeVariant.priceInr : basePriceInr;

  const stitchingCost = useMemo(() => {
    switch (stitchType) {
      case 'shirt': return 450;
      case 'kurta': return 650;
      case 'suit': return 1800;
      default: return 0;
    }
  }, [stitchType]);

  const totalCost = Math.round(unitPrice * meters + stitchingCost);

  return (
    <div className="editorial-card-surface rozzor-squircle p-6 sm:p-7 space-y-5 border border-charcoal-light">
      <div className="flex items-center justify-between border-b border-charcoal pb-4">
        <div className="flex items-center gap-2.5">
          <div className="rozzor-squircle-xs inline-flex h-9 w-9 items-center justify-center border border-silver/30 bg-charcoal text-silver">
            <Calculator className="h-4 w-4" />
          </div>
          <div>
            <h3 className="font-display text-lg font-semibold text-platinum">
              Textile Meter & Tailoring Estimator
            </h3>
            <p className="text-xs text-silver-muted">Estimate cloth meterage and optional stitching</p>
          </div>
        </div>
        <span className="rozzor-squircle-xs inline-flex items-center gap-1 bg-silver px-2.5 py-1 text-[10px] font-semibold tracking-wider uppercase text-jet">
          Live Stock
        </span>
      </div>

      {variants.length > 0 && (
        <div>
          <label className="block text-xs font-semibold text-silver-light uppercase tracking-wider">
            Select Fabric Finish & Color
          </label>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {variants.map((v) => {
              const active = v.id === activeVariant?.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVariantId(v.id)}
                  className={`rozzor-squircle-xs inline-flex items-center gap-2 border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-silver bg-silver text-jet'
                      : 'border-charcoal-light bg-charcoal-dark text-silver-light hover:bg-charcoal'
                  }`}
                >
                  <span
                    className="h-3 w-3 rounded-full border border-silver/40"
                    style={{ backgroundColor: v.colorHex }}
                    aria-hidden="true"
                  />
                  <span>{v.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <div className="flex items-center justify-between">
          <label htmlFor="meter-range" className="block text-xs font-semibold text-silver-light uppercase tracking-wider">
            Required Length ({unitLabel || 'Meters / Yards'})
          </label>
          <span className="font-mono-tabular text-sm font-bold text-silver-bright">
            {meters.toFixed(1)} {unitLabel || 'Meters'}
          </span>
        </div>
        <input
          id="meter-range"
          type="range"
          min={1}
          max={25}
          step={0.5}
          value={meters}
          onChange={(e) => setMeters(Number(e.target.value))}
          className="mt-3 w-full accent-silver cursor-pointer"
        />
        <div className="mt-1.5 flex justify-between text-[11px] text-silver-muted font-mono-tabular">
          <span>1.0m (Sample)</span>
          <span>5.0m (Standard suit)</span>
          <span>25.0m (Wholesale roll)</span>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-silver-light uppercase tracking-wider">
          Custom Tailoring Service (Optional)
        </label>
        <div className="mt-2.5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            { id: 'none', label: 'Unstitched Fabric', price: 0 },
            { id: 'shirt', label: 'Custom Shirt', price: 450 },
            { id: 'kurta', label: 'Custom Kurta', price: 650 },
            { id: 'suit', label: '3-Piece Suit', price: 1800 },
          ].map((opt) => {
            const active = stitchType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStitchType(opt.id as typeof stitchType)}
                className={`rozzor-squircle-sm flex flex-col items-start border p-3 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-silver bg-charcoal ring-1 ring-silver'
                    : 'border-charcoal-light bg-charcoal-dark hover:bg-charcoal'
                }`}
              >
                <span className="text-xs font-semibold text-platinum">{opt.label}</span>
                <span className="mt-1 font-mono-tabular text-[11px] text-silver-muted">
                  {opt.price === 0 ? 'Included' : `+${formatInr(opt.price)}`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-charcoal-light bg-jet p-4">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-silver-muted">Estimated Total Cost</p>
          <p className="mt-0.5 font-mono-tabular text-2xl font-bold text-platinum">
            {formatInr(totalCost)}
          </p>
          <p className="text-[11px] text-silver-muted">
            Includes {meters}m fabric {stitchingCost > 0 ? '+ tailoring package' : ''}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-silver font-medium">
          <ShieldCheck className="h-4 w-4" />
          <span>STOCKWISE™ Inventory Synced</span>
        </div>
      </div>
    </div>
  );
}
