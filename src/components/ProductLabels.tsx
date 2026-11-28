import { Award, Leaf, Sparkles, WheatOff } from 'lucide-react';
import { ProductLabelKey } from '../types';

export const PRODUCT_LABEL_META: Record<
  ProductLabelKey,
  { label: string; textClass: string; Icon: typeof Award }
> = {
  BEST_SELLER: {
    label: 'Best Seller',
    textClass: 'text-caramel-dark font-semibold',
    Icon: Award,
  },
  NEW_ARRIVAL: {
    label: 'New Arrival',
    textClass: 'text-espresso font-semibold',
    Icon: Sparkles,
  },
  EGGLESS: {
    label: 'Eggless',
    textClass: 'text-emerald-800 font-medium',
    Icon: Leaf,
  },
  GLUTEN_FREE: {
    label: 'Gluten-Free',
    textClass: 'text-amber-800 font-medium',
    Icon: WheatOff,
  },
};

export const ALL_PRODUCT_LABELS: ProductLabelKey[] = [
  'BEST_SELLER',
  'NEW_ARRIVAL',
  'EGGLESS',
  'GLUTEN_FREE',
];

interface ProductLabelsProps {
  labels: ProductLabelKey[];
  className?: string;
}

export function ProductLabels({ labels, className = '' }: ProductLabelsProps) {
  if (!labels || labels.length === 0) return null;

  return (
    <div
      className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] leading-tight ${className}`}
      aria-label="Product labels"
    >
      {labels.map((key, idx) => {
        const meta = PRODUCT_LABEL_META[key];
        if (!meta) return null;
        const { Icon } = meta;
        return (
          <span key={key} className="inline-flex items-center gap-1.5">
            {idx > 0 && (
              <span className="text-sand" aria-hidden="true">
                ·
              </span>
            )}
            <span className={`inline-flex items-center gap-1 whitespace-nowrap ${meta.textClass}`}>
              <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span>{meta.label}</span>
            </span>
          </span>
        );
      })}
    </div>
  );
}
