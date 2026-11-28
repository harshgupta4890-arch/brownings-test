import { useRef, useState } from 'react';
import { motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { ProductImage } from './ProductImage';

interface ZoomableProductImageProps {
  src: string;
  alt: string;
  zoomScale?: number;
}

export function ZoomableProductImage({
  src,
  alt,
  zoomScale = 1.85,
}: ZoomableProductImageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [pinnedZoom, setPinnedZoom] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const activeZoom = isHovered || pinnedZoom;

  const rawScale = useMotionValue(1);
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);

  const springConfig = shouldReduceMotion
    ? { stiffness: 1000, damping: 100 }
    : { stiffness: 260, damping: 28, mass: 0.55 };

  const scale = useSpring(rawScale, springConfig);
  const x = useSpring(rawX, springConfig);
  const y = useSpring(rawY, springConfig);

  function updatePanFromPointer(clientX: number, clientY: number) {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const nx = Math.max(-0.5, Math.min(0.5, (clientX - rect.left) / rect.width - 0.5));
    const ny = Math.max(-0.5, Math.min(0.5, (clientY - rect.top) / rect.height - 0.5));

    rawScale.set(zoomScale);
    rawX.set(-nx * rect.width * (zoomScale - 1));
    rawY.set(-ny * rect.height * (zoomScale - 1));
  }

  function resetZoom() {
    rawScale.set(1);
    rawX.set(0);
    rawY.set(0);
  }

  function handleMouseEnter(e: React.MouseEvent<HTMLDivElement>) {
    setIsHovered(true);
    updatePanFromPointer(e.clientX, e.clientY);
  }

  function handleMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!isHovered && !pinnedZoom) return;
    updatePanFromPointer(e.clientX, e.clientY);
  }

  function handleMouseLeave() {
    setIsHovered(false);
    if (pinnedZoom) {
      rawScale.set(zoomScale);
      rawX.set(0);
      rawY.set(0);
    } else {
      resetZoom();
    }
  }

  function togglePinnedZoom() {
    setPinnedZoom((prev) => {
      const next = !prev;
      if (next) {
        rawScale.set(zoomScale);
        rawX.set(0);
        rawY.set(0);
      } else if (!isHovered) {
        resetZoom();
      }
      return next;
    });
  }

  return (
    <div
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative aspect-[4/3] rounded-xl overflow-hidden border border-sand bg-beige select-none ${
        activeZoom ? 'cursor-zoom-out' : 'cursor-zoom-in'
      }`}
    >
      <motion.div
        style={{ scale, x, y }}
        className="w-full h-full will-change-transform"
      >
        <ProductImage
          src={src}
          alt={alt}
          className="w-full h-full object-cover pointer-events-none"
        />
      </motion.div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          togglePinnedZoom();
        }}
        aria-label={pinnedZoom ? 'Reset texture zoom' : 'Inspect texture zoom'}
        aria-pressed={pinnedZoom}
        title={pinnedZoom ? 'Reset zoom' : 'Zoom in on texture'}
        className="absolute bottom-2.5 right-2.5 z-10 w-9 h-9 rounded-lg border border-sand bg-cream/90 text-espresso hover:bg-cream shadow-xs inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-caramel"
      >
        {activeZoom ? (
          <ZoomOut className="w-4 h-4" aria-hidden="true" />
        ) : (
          <ZoomIn className="w-4 h-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}
