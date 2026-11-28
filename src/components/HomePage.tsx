import { ArrowRight, Sparkles } from 'lucide-react';
import { Category, DietaryCategory, ProductWithDetails, Review, ViewRoute } from '../types';
import { ProductImage } from './ProductImage';
import { FeaturedSection } from './FeaturedSection';
import { ProductList } from './ProductList';
import { TestimonialsSkeleton } from './Skeletons';

interface HomePageProps {
  categories: Category[];
  dietaryCategories: DietaryCategory[];
  products: ProductWithDetails[];
  testimonials: Review[];
  loading: boolean;
  error: string | null;
  wishlistIds: string[];
  compareIds: string[];
  onToggleWishlist: (productId: string) => void;
  onToggleCompare: (productId: string) => void;
  onOpenCompare: () => void;
  onSelectProduct: (product: ProductWithDetails) => void;
  onQuickAdd: (product: ProductWithDetails) => void;
  onNavigate: (route: ViewRoute) => void;
}

export function HomePage({
  categories,
  dietaryCategories,
  products,
  testimonials,
  loading,
  error,
  wishlistIds,
  compareIds,
  onToggleWishlist,
  onToggleCompare,
  onOpenCompare,
  onSelectProduct,
  onQuickAdd,
  onNavigate,
}: HomePageProps) {
  return (
    <main>
      {/* 1. Storefront Split-Screen Hero */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-14 lg:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="text-xs font-medium tracking-wide text-muted-cocoa">
              Kumud Ghoshal Road, Ariadaha · Kolkata Patisserie
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-semibold leading-[1.08] tracking-tight text-espresso headline-balance">
              A Little Sweetness, A Lot of Love.
            </h1>
            <p className="text-base text-cocoa leading-relaxed max-w-xl">
              Handcrafted 54% Belgian couverture cakes, salted caramel brownies, and 72-hour laminated butter croissants baked fresh each morning in North Kolkata.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <a
                href="#bakery-store"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-caramel text-cream text-sm font-medium hover:bg-caramel-dark transition-colors duration-150 whitespace-nowrap shrink-0"
              >
                <span>Explore the Patisserie</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() => onNavigate('custom-cake')}
                className="px-5 py-3 rounded-lg border border-sand bg-cream text-espresso text-sm font-medium hover:border-caramel transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Design a Custom Cake
              </button>
            </div>
            <div className="pt-4 border-t border-sand grid grid-cols-3 gap-4 text-xs">
              <div>
                <div className="font-semibold text-espresso">100% Pure Butter</div>
                <div className="text-muted-cocoa mt-0.5">Zero compound fats</div>
              </div>
              <div>
                <div className="font-semibold text-espresso">Same-Day Kolkata</div>
                <div className="text-muted-cocoa mt-0.5">Pickup or chilled courier</div>
              </div>
              <div>
                <div className="font-semibold text-espresso">Eggless Craft</div>
                <div className="text-muted-cocoa mt-0.5">Available across all bakes</div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[380px] rounded-2xl overflow-hidden border border-sand bg-beige">
              <ProductImage
                src="/src/assets/images/hero_brownings_patisserie_1795845041385.jpg"
                alt="Brownings artisanal patisserie counter featuring Belgian chocolate ganache cake, croissants, and caramel brownies"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Featured Bestsellers Section */}
      <FeaturedSection
        products={products}
        loading={loading}
        onSelectProduct={onSelectProduct}
        onQuickAdd={onQuickAdd}
      />

      {/* 3. Filterable Bakery Storefront */}
      <ProductList
        categories={categories}
        dietaryCategories={dietaryCategories}
        products={products}
        loading={loading}
        error={error}
        wishlistIds={wishlistIds}
        compareIds={compareIds}
        onToggleWishlist={onToggleWishlist}
        onToggleCompare={onToggleCompare}
        onOpenCompare={onOpenCompare}
        onSelectProduct={onSelectProduct}
        onQuickAdd={onQuickAdd}
      />

      {/* 4. Signature Interactive Experiences */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 border-t border-sand">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-xl border border-sand bg-beige/50 p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-medium text-caramel">Bespoke Patisserie</div>
              <h3 className="font-display text-2xl font-semibold text-espresso">Custom Cake Studio</h3>
              <p className="text-sm text-cocoa leading-relaxed">
                Choose sponge flavour, frosting, toppings, eggless preference, and inscription with live server-validated pricing.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('custom-cake')}
              className="inline-flex items-center gap-2 text-sm font-medium text-espresso hover:text-caramel cursor-pointer"
            >
              <span>Build your celebration cake</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="rounded-xl border border-sand bg-beige/50 p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-medium text-caramel">5 Playable Arcade Challenges</div>
              <h3 className="font-display text-2xl font-semibold text-espresso">Brownings Bakery Arcade</h3>
              <p className="text-sm text-cocoa leading-relaxed">
                Play Cake Decorating, Catch the Cupcakes, Memory Match, Guess the Cake, and Daily Sweet Spin to earn verified points.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('games')}
              className="inline-flex items-center gap-2 text-sm font-medium text-espresso hover:text-caramel cursor-pointer"
            >
              <span>Play & earn reward points</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="rounded-xl border border-sand bg-beige/50 p-6 flex flex-col justify-between space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-medium text-caramel">Loyalty & Referrals</div>
              <h3 className="font-display text-2xl font-semibold text-espresso">Brownings Rewards</h3>
              <p className="text-sm text-cocoa leading-relaxed">
                Unlock Bronze Whisk, Caramel Reserve, and Golden Ganache tiers with referral bonuses and order point tracking.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('rewards')}
              className="inline-flex items-center gap-2 text-sm font-medium text-espresso hover:text-caramel cursor-pointer"
            >
              <span>View wallet & tiers</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 5. Kolkata Community Proof & Testimonials */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12 border-t border-sand">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div className="space-y-1.5">
            <h2 className="font-display text-3xl font-semibold text-espresso">Loved Across North Kolkata</h2>
            <p className="text-sm text-cocoa">
              Verified feedback from neighbours in Ariadaha, Dakshineswar, Belghoria, and Baranagar.
            </p>
          </div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-caramel">
            <Sparkles className="w-3.5 h-3.5" />
            <span>4.9 / 5 average across verified bakes</span>
          </div>
        </div>

        {loading ? (
          <TestimonialsSkeleton />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {testimonials.slice(0, 3).map((review) => (
              <div key={review.id} className="rounded-xl border border-sand bg-cream p-6 flex flex-col justify-between space-y-4">
                <p className="text-sm text-cocoa leading-relaxed">“{review.comment}”</p>
                <div className="pt-3 border-t border-sand/60 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-espresso">{review.authorName}</div>
                    <div className="text-muted-cocoa">{review.authorLocality}</div>
                  </div>
                  <span className="font-mono text-caramel tabular-nums">{review.rating}.0 ★</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
