interface AmbientBackdropProps {
  variant?: 'hero' | 'warm' | 'navy' | 'subtle';
  className?: string;
}

/**
 * Lightweight CSS-only ambient lighting backdrop (zero JS animation loops,
 * compositor-only transforms, ROZZOR Jet Black / Charcoal / Silver palette).
 */
export function AmbientBackdrop({ variant = 'warm', className = '' }: AmbientBackdropProps) {
  if (variant === 'navy') {
    return (
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
        aria-hidden="true"
      >
        <div
          className="ambient-bloom-a absolute -left-24 -top-28 h-[420px] w-[420px] rounded-full opacity-22 blur-[110px]"
          style={{ background: 'radial-gradient(circle, rgba(192,192,192,0.34), transparent 68%)' }}
        />
        <div
          className="ambient-bloom-b absolute -bottom-32 -right-24 h-[460px] w-[460px] rounded-full opacity-24 blur-[120px]"
          style={{ background: 'radial-gradient(circle, rgba(192,192,192,0.2), rgba(43,43,43,0.45) 55%, transparent 72%)' }}
        />
        <div
          className="ambient-bloom-c absolute left-1/3 top-1/4 h-56 w-80 rounded-[44px] border border-silver/10 bg-silver/[0.02]"
          style={{ transform: 'rotate(-8deg)' }}
        />
        <span
          className="ambient-mote absolute left-[12%] top-[24%] h-1.5 w-1.5 rounded-full bg-silver/50"
          style={{ animationDelay: '0s', animationDuration: '12s' }}
        />
        <span
          className="ambient-mote absolute left-[78%] top-[18%] h-1 w-1 rounded-full bg-platinum/40"
          style={{ animationDelay: '3s', animationDuration: '14s' }}
        />
        <span
          className="ambient-mote absolute left-[62%] bottom-[22%] h-1.5 w-1.5 rounded-full bg-silver/35"
          style={{ animationDelay: '6s', animationDuration: '11s' }}
        />
        <span
          className="ambient-mote absolute left-[28%] bottom-[16%] h-1 w-1 rounded-full bg-silver-bright/30"
          style={{ animationDelay: '4s', animationDuration: '15s' }}
        />
      </div>
    );
  }

  if (variant === 'hero') {
    return (
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
        aria-hidden="true"
      >
        <div
          className="ambient-bloom-a absolute -left-24 top-0 h-[440px] w-[480px] rounded-full opacity-28 blur-[120px]"
          style={{ background: 'radial-gradient(circle, rgba(192,192,192,0.26), rgba(43,43,43,0.35) 50%, transparent 72%)' }}
        />
        <div
          className="ambient-bloom-b absolute -right-28 top-12 h-[420px] w-[460px] rounded-full opacity-35 blur-[120px]"
          style={{ background: 'radial-gradient(circle, rgba(43,43,43,0.65), rgba(192,192,192,0.16) 50%, transparent 72%)' }}
        />
        <div
          className="ambient-bloom-c absolute right-[8%] top-[12%] h-40 w-64 rounded-[36px] border border-silver/15 bg-charcoal/25"
          style={{ backdropFilter: 'blur(8px)' }}
        />
        <span
          className="ambient-mote absolute left-[8%] top-[30%] h-1.5 w-1.5 rounded-full bg-silver/45"
          style={{ animationDelay: '1s', animationDuration: '13s' }}
        />
        <span
          className="ambient-mote absolute right-[14%] bottom-[24%] h-1.5 w-1.5 rounded-full bg-silver-bright/30"
          style={{ animationDelay: '4s', animationDuration: '15s' }}
        />
      </div>
    );
  }

  if (variant === 'subtle') {
    return (
      <div
        className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
        aria-hidden="true"
      >
        <div
          className="ambient-bloom-a absolute -right-20 -top-24 h-72 w-72 rounded-full opacity-22 blur-[95px]"
          style={{ background: 'radial-gradient(circle, rgba(192,192,192,0.24), transparent 70%)' }}
        />
        <div
          className="ambient-bloom-b absolute -left-24 top-10 h-64 w-64 rounded-full opacity-28 blur-[95px]"
          style={{ background: 'radial-gradient(circle, rgba(43,43,43,0.55), transparent 70%)' }}
        />
      </div>
    );
  }

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
      aria-hidden="true"
    >
      <div
        className="ambient-bloom-a absolute -right-20 -top-24 h-[380px] w-[380px] rounded-full opacity-24 blur-[105px]"
        style={{ background: 'radial-gradient(circle, rgba(192,192,192,0.25), rgba(43,43,43,0.4) 55%, transparent 74%)' }}
      />
      <div
        className="ambient-bloom-b absolute -bottom-24 -left-20 h-[360px] w-[360px] rounded-full opacity-30 blur-[105px]"
        style={{ background: 'radial-gradient(circle, rgba(43,43,43,0.6), transparent 70%)' }}
      />
      <div
        className="ambient-bloom-c absolute bottom-10 right-[12%] h-32 w-52 rounded-[28px] border border-charcoal-light/40 bg-charcoal/20"
        style={{ transform: 'rotate(6deg)' }}
      />
      <span
        className="ambient-mote absolute left-[18%] top-[20%] h-1.5 w-1.5 rounded-full bg-silver/40"
        style={{ animationDelay: '2s', animationDuration: '12s' }}
      />
      <span
        className="ambient-mote absolute right-[22%] bottom-[26%] h-1 w-1 rounded-full bg-silver-muted/40"
        style={{ animationDelay: '5s', animationDuration: '16s' }}
      />
    </div>
  );
}
