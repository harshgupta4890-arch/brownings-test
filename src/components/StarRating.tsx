import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Star } from 'lucide-react';

interface StarRatingProps {
  rating: number;
  count?: number;
  size?: 'sm' | 'md';
  showValue?: boolean;
  className?: string;
}

export function StarRating({
  rating,
  count,
  size = 'sm',
  showValue = true,
  className = '',
}: StarRatingProps) {
  const clamped = Math.max(0, Math.min(5, rating));
  const iconSize = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

  return (
    <div
      className={`inline-flex items-center gap-1.5 ${className}`}
      aria-label={`Rated ${clamped.toFixed(1)} out of 5 stars${typeof count === 'number' ? ` from ${count} ratings` : ''}`}
    >
      <div className="inline-flex items-center gap-0.5" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((star) => {
          const fillRatio = Math.max(0, Math.min(1, clamped - (star - 1)));
          return (
            <span key={star} className={`relative inline-block ${iconSize}`}>
              <Star className={`${iconSize} text-sand fill-sand/40`} />
              {fillRatio > 0 && (
                <span
                  className="absolute inset-0 overflow-hidden"
                  style={{ width: `${Math.round(fillRatio * 100)}%` }}
                >
                  <Star className={`${iconSize} text-caramel fill-caramel`} />
                </span>
              )}
            </span>
          );
        })}
      </div>

      {showValue && (
        <span className="font-mono text-xs text-cocoa tabular-nums inline-flex items-center gap-1">
          <span className="font-medium text-espresso">{clamped.toFixed(1)}</span>
          {typeof count === 'number' && <span className="text-muted-cocoa">({count})</span>}
        </span>
      )}
    </div>
  );
}

interface StarRatingInputProps {
  value: number;
  onChange: (rating: number) => void;
  disabled?: boolean;
}

export function StarRatingInput({ value, onChange, disabled = false }: StarRatingInputProps) {
  const [hovered, setHovered] = useState<number>(0);
  const shouldReduceMotion = useReducedMotion();
  const displayValue = hovered || value;

  return (
    <div
      role="radiogroup"
      aria-label="Select a star rating from 1 to 5"
      className="inline-flex items-center gap-1"
      onMouseLeave={() => setHovered(0)}
    >
      {[1, 2, 3, 4, 5].map((star) => {
        const active = star <= displayValue;
        return (
          <motion.button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
            disabled={disabled}
            onMouseEnter={() => setHovered(star)}
            onFocus={() => setHovered(star)}
            onBlur={() => setHovered(0)}
            onClick={() => onChange(star)}
            whileTap={shouldReduceMotion || disabled ? undefined : { scale: 0.9 }}
            transition={{ duration: 0.12 }}
            className="w-10 h-10 rounded-lg inline-flex items-center justify-center hover:bg-beige/70 transition-colors cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-caramel"
          >
            <Star
              className={`w-5 h-5 transition-colors ${
                active ? 'text-caramel fill-caramel' : 'text-sand fill-transparent'
              }`}
              aria-hidden="true"
            />
          </motion.button>
        );
      })}
    </div>
  );
}
