import { useId } from 'react';

interface RozzorShirtCrestProps {
  size?: number;
  className?: string;
}

/**
 * Single iconic 'R' monogram traced faithfully from ROZZOR's brushed-silver woven label.
 * Renders cleanly with brushed silver shading and crisp drop-shadow depth.
 */
export function RozzorShirtCrest({ size = 32, className = '' }: RozzorShirtCrestProps) {
  const gradId = useId();

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)] ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="12" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="currentColor" stopOpacity="1" />
          <stop offset="55%" stopColor="currentColor" stopOpacity="0.82" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0.96" />
        </linearGradient>
      </defs>
      {/* Left serifed architectural stem matching ROZZOR label emblem */}
      <path
        d="M13 10.5C16.2 12.2 18.2 13.6 18.2 17.5V47.8C18.2 50.8 17.2 52.3 15.2 53.5H26.4C24.5 52.2 23.6 50.6 23.6 47.6V14.4L20.8 10.5H13Z"
        fill={`url(#${gradId})`}
      />
      {/* Upper curved arch, crisp mid-bar, and flared diagonal leg */}
      <path
        d="M23.5 10.5L26.2 14.3H36.6C42.5 14.3 46.2 17.4 46.2 22.8C46.2 28.4 42.1 31.8 35.6 31.8H28.4L42.8 50.5C44.2 52.2 46 53.1 49.5 53.5H51.5C49 52.1 47.4 50.3 45.7 48L36.5 35.5C45.3 34.4 51.6 29.6 51.6 22.6C51.6 14.8 45.8 10.5 37.2 10.5H23.5Z"
        fill={`url(#${gradId})`}
      />
    </svg>
  );
}

interface RozzorBrandLockupProps {
  compact?: boolean;
  showSubline?: boolean;
  invertedContrast?: boolean;
  onClick?: () => void;
  className?: string;
}

export function RozzorBrandLockup({
  compact = false,
  showSubline = true,
  invertedContrast = false,
  onClick,
  className = '',
}: RozzorBrandLockupProps) {
  const inner = (
    <span className={`inline-flex items-center gap-2.5 text-left ${className}`}>
      <RozzorShirtCrest
        size={compact ? 26 : 32}
        className={`shrink-0 transition-transform duration-200 group-hover:scale-105 ${
          invertedContrast ? 'text-current' : 'text-platinum'
        }`}
      />
      <span className="flex flex-col leading-none">
        <span
          className={`font-display font-bold tracking-[0.18em] ${
            compact ? 'text-[17px]' : 'text-[21px]'
          }`}
        >
          <span className={invertedContrast ? 'rozzor-silver-text font-extrabold' : 'rozzor-silver-text'}>
            ROZZOR
          </span>
        </span>
        {showSubline && (
          <span
            className={`mt-0.5 font-sans text-[8.5px] font-bold uppercase tracking-[0.26em] ${
              invertedContrast ? 'rozzor-contrast-footer-muted' : 'text-silver-muted'
            }`}
          >
            Premium Menswear
          </span>
        )}
      </span>
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="group shrink-0 whitespace-nowrap transition-opacity hover:opacity-90 cursor-pointer"
        aria-label="ROZZOR Premium Menswear Home"
      >
        {inner}
      </button>
    );
  }

  return inner;
}

interface RozzorWovenTagProps {
  label: string;
  code?: string;
  className?: string;
}

/**
 * Clean unboxed typographic kicker — no pill border, no diamond box.
 */
export function RozzorWovenTag({ label, code, className = '' }: RozzorWovenTagProps) {
  return (
    <span
      className={`inline-flex items-center gap-2 font-mono-tabular text-[11px] font-medium uppercase tracking-[0.16em] text-silver ${className}`}
    >
      <span>{label}</span>
      {code && (
        <>
          <span className="text-silver-dim" aria-hidden="true">·</span>
          <span className="text-silver-muted">{code}</span>
        </>
      )}
    </span>
  );
}
