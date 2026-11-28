import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { AlertCircle, Check, Clock, Heart, Leaf, Scale, Search, ShoppingBag, Sprout, WheatOff, X } from 'lucide-react';
import { Category, DietaryCategory, DietaryTagKey, ProductWithDetails } from '../types';
import { ProductImage } from './ProductImage';
import { ProductListSkeleton, StorefrontCategorySkeleton } from './Skeletons';
import { LoadingWrapper } from './LoadingWrapper';
import { StarRating } from './StarRating';
import { ProductLabels } from './ProductLabels';

const DIETARY_ICONS: Record<DietaryTagKey, typeof Leaf> = {
  EGGLESS: Leaf,
  GLUTEN_FREE: WheatOff,
  CONTAINS_NUTS: AlertCircle,
  VEGAN: Sprout,
};

interface ProductListProps {
  categories: Category[];
  dietaryCategories: DietaryCategory[];
  products: ProductWithDetails[];
  loading: boolean;
  error: string | null;
  wishlistIds: string[];
  compareIds: string[];
  onToggleWishlist: (productId: string) => void;
  onToggleCompare: (productId: string) => void;
  onOpenCompare: () => void;
  onSelectProduct: (product: ProductWithDetails) => void;
  onQuickAdd: (product: ProductWithDetails) => void;
}

const SEARCH_HISTORY_KEY = 'brownings_search_history_v1';
const MAX_HISTORY_ITEMS = 5;

function readSearchHistory(): string[] {
  try {
    const raw = window.localStorage.getItem(SEARCH_HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim().slice(0, 80))
      .filter((item) => item.length > 0)
      .slice(0, MAX_HISTORY_ITEMS);
  } catch {
    return [];
  }
}

function writeSearchHistory(items: string[]): void {
  try {
    window.localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(items.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function ProductList({
  categories,
  dietaryCategories,
  products,
  loading,
  error,
  wishlistIds,
  compareIds,
  onToggleWishlist,
  onToggleCompare,
  onOpenCompare,
  onSelectProduct,
  onQuickAdd,
}: ProductListProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchHistory, setSearchHistory] = useState<string[]>(() => readSearchHistory());
  const [historyOpen, setHistoryOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedDietary, setSelectedDietary] = useState<DietaryTagKey[]>([]);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc' | 'rating'>('featured');
  const searchContainerRef = useRef<HTMLDivElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  function toggleDietaryFilter(tag: DietaryTagKey) {
    setSelectedDietary((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  }

  function recordSearchQuery(rawQuery: string) {
    const normalized = rawQuery.trim().slice(0, 80);
    if (normalized.length < 2) return;
    setSearchHistory((prev) => {
      const next = [
        normalized,
        ...prev.filter((item) => item.toLowerCase() !== normalized.toLowerCase()),
      ].slice(0, MAX_HISTORY_ITEMS);
      writeSearchHistory(next);
      return next;
    });
  }

  function removeHistoryItem(itemToRemove: string) {
    setSearchHistory((prev) => {
      const next = prev.filter((item) => item.toLowerCase() !== itemToRemove.toLowerCase());
      writeSearchHistory(next);
      return next;
    });
  }

  function clearHistory() {
    setSearchHistory([]);
    writeSearchHistory([]);
    setHistoryOpen(false);
  }

  // Persist settled search queries after a brief typing pause
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) return;
    const timer = window.setTimeout(() => {
      recordSearchQuery(trimmed);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Close dropdown on outside click or focus leaving search container
  useEffect(() => {
    function handlePointerDown(e: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setHistoryOpen(false);
      }
    }
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  const visibleHistory = useMemo(() => {
    const trimmed = searchQuery.trim().toLowerCase();
    if (!trimmed) return searchHistory;
    return searchHistory.filter((item) => item.toLowerCase().includes(trimmed));
  }, [searchHistory, searchQuery]);

  const baseFilteredProducts = useMemo(() => {
    let list = [...products];
    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.categorySlug === selectedCategory);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q)
      );
    }
    return list;
  }, [products, selectedCategory, searchQuery]);

  const filteredProducts = useMemo(() => {
    let list = [...baseFilteredProducts];
    if (selectedDietary.length > 0) {
      list = list.filter((p) =>
        selectedDietary.every((tag) => (p.dietaryTags || []).includes(tag))
      );
    }
    if (sortBy === 'price_asc') list.sort((a, b) => a.minPriceInr - b.minPriceInr);
    else if (sortBy === 'price_desc') list.sort((a, b) => b.minPriceInr - a.minPriceInr);
    else if (sortBy === 'rating') list.sort((a, b) => b.ratingAvg - a.ratingAvg);
    else list.sort((a, b) => Number(b.isBestseller) - Number(a.isBestseller));
    return list;
  }, [baseFilteredProducts, selectedDietary, sortBy]);

  return (
    <section id="bakery-store" className="max-w-6xl mx-auto px-4 sm:px-6 py-12 border-t border-sand">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
        <div className="space-y-1.5">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-espresso">
            Fresh from the Ariadaha Oven
          </h2>
          <p className="text-sm text-cocoa">
            Every item lists verified recipe nutrition, allergens, and live batch availability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div ref={searchContainerRef} className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-muted-cocoa absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setHistoryOpen(true)}
              onClick={() => setHistoryOpen(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setHistoryOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  recordSearchQuery(searchQuery);
                  setHistoryOpen(false);
                } else if (e.key === 'Escape') {
                  setHistoryOpen(false);
                }
              }}
              placeholder="Search cakes, brownies..."
              aria-label="Search bakery products"
              aria-expanded={historyOpen && visibleHistory.length > 0}
              aria-controls="bakery-search-history"
              aria-autocomplete="list"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-sand bg-cream text-espresso placeholder:text-muted-cocoa focus:outline-none focus:border-caramel"
            />

            <AnimatePresence>
              {historyOpen && visibleHistory.length > 0 && (
                <motion.div
                  id="bakery-search-history"
                  role="listbox"
                  aria-label="Recent searches"
                  initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl border border-sand bg-cream shadow-md overflow-hidden"
                >
                  <div className="px-3 py-2 border-b border-sand/70 bg-beige/40 flex items-center justify-between text-[11px] text-muted-cocoa">
                    <span className="font-medium">Recent Searches</span>
                    <button
                      type="button"
                      onClick={clearHistory}
                      className="text-caramel hover:text-caramel-dark font-medium cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                  <ul className="divide-y divide-sand/50">
                    {visibleHistory.map((item) => (
                      <li key={item} role="option" aria-selected={searchQuery === item} className="flex items-center">
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery(item);
                            recordSearchQuery(item);
                            setHistoryOpen(false);
                          }}
                          className="flex-1 min-h-10 px-3 py-2 text-left text-xs text-espresso hover:bg-beige/60 transition-colors flex items-center gap-2.5 truncate cursor-pointer"
                        >
                          <Clock className="w-3.5 h-3.5 text-muted-cocoa shrink-0" aria-hidden="true" />
                          <span className="truncate">{item}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeHistoryItem(item)}
                          aria-label={`Remove ${item} from search history`}
                          className="w-9 h-10 inline-flex items-center justify-center text-muted-cocoa hover:text-espresso hover:bg-beige/60 transition-colors shrink-0 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort bakery products"
            className="px-3 py-2 text-sm rounded-lg border border-sand bg-cream text-espresso focus:outline-none focus:border-caramel"
          >
            <option value="featured">Bestsellers First</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>

          {compareIds.length > 0 && (
            <button
              type="button"
              onClick={onOpenCompare}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium rounded-lg bg-espresso text-cream hover:bg-cocoa transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Scale className="w-4 h-4" />
              <span>Compare ({compareIds.length}/3)</span>
            </button>
          )}
        </div>
      </div>

      {/* Category Segmented Controls & Dietary Filter Chips */}
      {loading ? (
        <StorefrontCategorySkeleton />
      ) : (
        <div className="space-y-3 mb-8">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1" role="tablist" aria-label="Product categories">
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-espresso text-cream'
                  : 'bg-beige/70 text-cocoa hover:bg-beige hover:text-espresso'
              }`}
            >
              All Creations
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={selectedCategory === cat.slug}
                onClick={() => setSelectedCategory(cat.slug)}
                className={`px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === cat.slug
                    ? 'bg-espresso text-cream'
                    : 'bg-beige/70 text-cocoa hover:bg-beige hover:text-espresso'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Dietary requirements">
            <span className="text-xs text-muted-cocoa mr-1">Dietary:</span>
            {dietaryCategories.map(({ id, key, label }) => {
              const Icon = DIETARY_ICONS[key] || Leaf;
              const active = selectedDietary.includes(key);
              const matchCount = baseFilteredProducts.filter((p) =>
                (p.dietaryTags || []).includes(key)
              ).length;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleDietaryFilter(key)}
                  className={`h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-caramel ${
                    active
                      ? 'border-caramel bg-caramel text-cream'
                      : 'border-sand bg-cream text-cocoa hover:border-caramel hover:text-espresso'
                  }`}
                >
                  {active ? (
                    <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>{label}</span>
                  <span className={`font-mono text-[11px] tabular-nums ${active ? 'text-cream/85' : 'text-muted-cocoa'}`}>
                    {matchCount}
                  </span>
                </button>
              );
            })}
            {selectedDietary.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedDietary([])}
                className="px-2.5 py-1.5 text-xs font-medium text-caramel hover:text-caramel-dark cursor-pointer whitespace-nowrap shrink-0"
              >
                Clear dietary
              </button>
            )}
            <span className="ml-auto font-mono text-xs text-muted-cocoa tabular-nums">
              Showing {filteredProducts.length} of {products.length}
            </span>
          </div>
        </div>
      )}

      {/* Framer Motion Skeleton / Error / Empty / Product Grid */}
      <LoadingWrapper isLoading={loading} error={error} skeleton={<ProductListSkeleton />}>
        {filteredProducts.length === 0 ? (
          <div className="rounded-xl border border-sand bg-beige/40 p-10 text-center space-y-3">
            <p className="font-display text-2xl text-espresso">No pastries match your search</p>
            <p className="text-sm text-cocoa">Try clearing your search term, dietary filters, or viewing all categories.</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
                setSelectedDietary([]);
              }}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-espresso text-cream cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <motion.div
            key="product-list-grid"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.22 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7"
          >
            <AnimatePresence mode="popLayout">
              {filteredProducts.map((product) => {
                const isSaved = wishlistIds.includes(product.id);
                const isCompared = compareIds.includes(product.id);
                const defaultVariant = product.variants[0];

                return (
                  <motion.article
                    key={product.id}
                    initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                    animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                    exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98 }}
                    whileHover={shouldReduceMotion ? undefined : { y: -2 }}
                    transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                    className="group rounded-xl border border-sand bg-cream overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
                  >
                  <div>
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product)}
                      className="block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-caramel"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-beige">
                        <ProductImage
                          src={product.imageUrl}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      </div>
                    </button>

                    <div className="p-5 space-y-2">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-cocoa">
                        <span>{product.categoryName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{product.variants.length} {product.variants.length === 1 ? 'pack' : 'packs'}</span>
                        {(product.dietaryTags || []).includes('VEGAN') && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-800 font-medium">Vegan</span>
                          </>
                        )}
                        {(product.dietaryTags || []).includes('CONTAINS_NUTS') && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Contains Nuts</span>
                          </>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="block text-left cursor-pointer"
                      >
                        <h3 className="font-sans text-base font-semibold text-espresso leading-snug group-hover:text-caramel transition-colors">
                          {product.name}
                        </h3>
                      </button>

                      <p className="text-xs text-cocoa line-clamp-2 leading-relaxed">{product.subtitle}</p>

                      <ProductLabels labels={product.labels} className="pt-0.5" />

                      <div className="pt-0.5">
                        <StarRating rating={product.ratingAvg} count={product.reviewCount} size="sm" />
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-2 flex items-center justify-between gap-3 border-t border-sand/60">
                    <div>
                      <div className="font-mono text-[15px] font-medium text-espresso tabular-nums">
                        ₹{product.minPriceInr}
                      </div>
                      <div className="text-[11px] text-muted-cocoa">
                        {defaultVariant ? defaultVariant.label : 'Fresh batch'}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(product.id)}
                        aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
                        className={`w-9 h-9 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                          isSaved
                            ? 'border-caramel bg-beige text-caramel'
                            : 'border-sand text-cocoa hover:border-caramel hover:text-espresso'
                        }`}
                      >
                        <Heart className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleCompare(product.id)}
                        aria-label={isCompared ? 'Remove from comparison' : 'Compare product'}
                        className={`w-9 h-9 inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                          isCompared
                            ? 'border-espresso bg-espresso text-cream'
                            : 'border-sand text-cocoa hover:border-caramel hover:text-espresso'
                        }`}
                      >
                        <Scale className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={product.totalStock <= 0}
                        onClick={() => onQuickAdd(product)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-caramel text-cream text-xs font-medium hover:bg-caramel-dark disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>{product.totalStock > 0 ? 'Add' : 'Sold Out'}</span>
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
              })}
            </AnimatePresence>
          </motion.div>
        )}
      </LoadingWrapper>
    </section>
  );
}
