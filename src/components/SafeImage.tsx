import { useState } from 'react';
import { Package } from 'lucide-react';

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function SafeImage({ src, alt, className = '' }: SafeImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-charcoal-mid text-silver-muted ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="h-7 w-7 opacity-40" strokeWidth={1.5} />
        <span className="mt-2 px-4 text-center text-xs text-silver-muted/80">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`contrast-[1.12] saturate-[0.94] brightness-[0.99] ${className}`}
    />
  );
}
