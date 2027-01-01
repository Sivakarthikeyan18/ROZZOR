import { encodeCode39Bars } from '../utils.ts';

interface BarcodeLabelProps {
  code: string;
  label?: string;
  priceText?: string;
  compact?: boolean;
}

export function BarcodeLabel({ code, label, priceText, compact = false }: BarcodeLabelProps) {
  const { width, bars } = encodeCode39Bars(code);

  return (
    <div className="inline-flex flex-col items-center rounded-xl border border-charcoal bg-[#ffffff] p-3 text-[#0d0d0d] print:border-[#0d0d0d]">
      {label && (
        <p className="max-w-[190px] truncate text-[11px] font-semibold tracking-tight text-[#0d0d0d]">
          {label}
        </p>
      )}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox={`0 0 ${width} 50`}
        className={compact ? 'mt-1 h-9 w-40' : 'mt-1.5 h-12 w-48'}
        role="img"
        aria-label={`Code 39 barcode for ${code}`}
        preserveAspectRatio="none"
      >
        <rect width="100%" height="100%" fill="#ffffff" />
        <g fill="#000000">
          {bars.map((b, i) => (
            <rect key={i} x={b.x} y={2} width={b.w} height={46} />
          ))}
        </g>
      </svg>
      <div className="mt-1 flex w-full items-center justify-between gap-2 font-mono text-[10px] font-medium text-[#2b2b2b]">
        <span>{code.toUpperCase()}</span>
        {priceText && <span className="font-semibold text-[#0d0d0d]">{priceText}</span>}
      </div>
    </div>
  );
}
