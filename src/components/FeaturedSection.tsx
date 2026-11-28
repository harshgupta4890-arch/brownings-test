import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { ProductWithDetails } from '../types';
import { ProductImage } from './ProductImage';
import { FeaturedSectionSkeleton } from './Skeletons';
import { LoadingWrapper } from './LoadingWrapper';
import { StarRating } from './StarRating';
import { ProductLabels } from './ProductLabels';

interface FeaturedSectionProps {
  products: ProductWithDetails[];
  loading: boolean;
  onSelectProduct: (product: ProductWithDetails) => void;
  onQuickAdd: (product: ProductWithDetails) => void;
}

export function FeaturedSection({
  products,
  loading,
  onSelectProduct,
  onQuickAdd,
}: FeaturedSectionProps) {
  const featured = products.filter((p) => p.isBestseller).slice(0, 3);

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 border-t border-sand">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-caramel">Ariadaha House Classics</div>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-espresso">
            Signature Bestsellers
          </h2>
        </div>
        <a
          href="#bakery-store"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-espresso hover:text-caramel transition-colors"
        >
          <span>Browse full menu</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </a>
      </div>

      <LoadingWrapper isLoading={loading} skeleton={<FeaturedSectionSkeleton />}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {featured.map((product) => (
            <motion.article
              key={product.id}
              whileHover={{ y: -2 }}
              transition={{ duration: 0.16 }}
              className="rounded-xl border border-sand bg-beige/45 overflow-hidden flex flex-col justify-between"
            >
              <div>
                <button
                  type="button"
                  onClick={() => onSelectProduct(product)}
                  className="block w-full text-left cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-beige">
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </button>
                <div className="p-5 space-y-1.5">
                  <div className="text-xs text-muted-cocoa">
                    {product.categoryName} · {product.prepTimeMinutes}m fresh prep
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="block text-left cursor-pointer"
                  >
                    <h3 className="font-sans text-base font-semibold text-espresso hover:text-caramel transition-colors">
                      {product.name}
                    </h3>
                  </button>
                  <ProductLabels labels={product.labels} className="pt-1" />
                  <div className="pt-1">
                    <StarRating rating={product.ratingAvg} count={product.reviewCount} size="sm" />
                  </div>
                </div>
              </div>
              <div className="px-5 pb-5 pt-3 border-t border-sand/60 flex items-center justify-between">
                <span className="font-mono text-sm font-semibold text-espresso tabular-nums">
                  From ₹{product.minPriceInr}
                </span>
                <button
                  type="button"
                  disabled={product.totalStock <= 0}
                  onClick={() => onQuickAdd(product)}
                  className="px-3.5 py-2 rounded-lg bg-espresso text-cream text-xs font-medium hover:bg-cocoa disabled:opacity-50 cursor-pointer"
                >
                  {product.totalStock > 0 ? 'Quick Add' : 'Sold Out'}
                </button>
              </div>
            </motion.article>
          ))}
        </div>
      </LoadingWrapper>
    </section>
  );
}
