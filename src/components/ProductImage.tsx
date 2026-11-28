import { useState } from 'react';
import { motion } from 'motion/react';
import { CakeSlice } from 'lucide-react';
import { SkeletonBlock } from './Skeletons';

interface ProductImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function ProductImage({ src, alt, className = '' }: ProductImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F3ECE1] via-[#E9DEC9] to-[#DFCEB6] text-cocoa p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <CakeSlice className="w-8 h-8 text-caramel mb-2 opacity-80" strokeWidth={1.5} />
        <span className="font-display text-lg font-semibold text-espresso leading-tight">{alt}</span>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden">
      {!loaded && (
        <div className="absolute inset-0 z-10">
          <SkeletonBlock className="w-full h-full rounded-none" />
        </div>
      )}
      <motion.img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        initial={{ opacity: 0 }}
        animate={{ opacity: loaded ? 1 : 0 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        className={className}
        loading="lazy"
      />
    </div>
  );
}
