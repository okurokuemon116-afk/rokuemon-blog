import { useState } from 'react';
import { BookOpen } from 'lucide-react';

interface ArchivalImageProps {
  src?: string;
  alt: string;
  fallbackTitle: string;
  className?: string;
  aspectClass?: string;
  zoomOnHover?: boolean;
  fit?: 'cover' | 'natural';
}

export function ArchivalImage({
  src,
  alt,
  fallbackTitle,
  className = '',
  aspectClass = 'aspect-[4/3]',
  zoomOnHover = false,
  fit = 'cover',
}: ArchivalImageProps) {
  const [hasError, setHasError] = useState(false);
  const [loaded, setLoaded] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className={`${aspectClass} w-full bg-gradient-to-br from-[#F2EFE9] to-[#E8E2D5] border border-[#D6CEBE] flex flex-col items-center justify-center p-6 text-center select-none ${className}`}
      >
        <div className="w-10 h-10 border border-[#C9BEA8] bg-[#FBF9F5] flex items-center justify-center mb-3 text-[#8C6A2E]">
          <BookOpen className="w-5 h-5 stroke-[1.5]" />
        </div>
        <p className="font-editorial text-sm text-[#1C1917] max-w-xs line-clamp-2">
          {fallbackTitle}
        </p>
        <span className="mt-1.5 text-[11px] text-[#78716C] tracking-widest">
          ARCHIVE PLATE
        </span>
      </div>
    );
  }

  if (fit === 'natural') {
    return (
      <div
        className={`w-full overflow-hidden bg-[#F2EFE9] border border-[#DFD8CA] ${className}`}
      >
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => setHasError(true)}
          className={`w-full h-auto block transition-all duration-500 ease-out ${
            loaded ? 'opacity-100' : 'opacity-0'
          } ${zoomOnHover ? 'group-hover:scale-[1.02]' : ''}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`${aspectClass} w-full overflow-hidden bg-[#F2EFE9] border border-[#DFD8CA] ${className}`}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setHasError(true)}
        className={`w-full h-full object-cover transition-all duration-500 ease-out ${
          loaded ? 'opacity-100' : 'opacity-0'
        } ${zoomOnHover ? 'group-hover:scale-[1.03]' : ''}`}
      />
    </div>
  );
}
