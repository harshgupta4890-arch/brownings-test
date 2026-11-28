import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { apiFetch } from './lib/api';
import { AuthUser, BagItem, CatalogResponse, ProductVariant, ProductWithDetails, ViewRoute } from './types';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CompareModal } from './components/CompareModal';
import { BagDrawer } from './components/BagDrawer';
import { CustomCakeView } from './components/CustomCakeView';
import { GamesView } from './components/GamesView';
import { RewardsAccountView } from './components/RewardsAccountView';
import { AdminView } from './components/AdminView';
import { LoadingWrapper } from './components/LoadingWrapper';
import { CustomCakeSkeleton, HomePageCatalogSkeleton } from './components/Skeletons';
import { BackToTopButton } from './components/BackToTopButton';

const DEFAULT_CAKE_OPTIONS = {
  sizes: { '0.5': 750, '1.0': 1400, '1.5': 2050, '2.0': 2650 },
  flavours: {
    'Belgian 54% Dark Truffle': 180,
    'Madagascar Vanilla Bean': 90,
    'Kolkata Nolen Gur & Almond': 210,
  },
  frostings: {
    'Silky Dark Couverture Ganache': 140,
    'Swiss Meringue Buttercream': 110,
  },
  toppings: {
    'Roasted Turkish Hazelnuts': 110,
    'Edible 24K Gold Leaf': 190,
    'Belgian Chocolate Shards': 95,
  },
};

export default function App() {
  const [route, setRoute] = useState<ViewRoute>('home');
  const [catalog, setCatalog] = useState<CatalogResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasLoadedCatalogRef = useRef(false);
  const hasOpenedSharedProductRef = useRef(false);

  // In-memory auth session (never persisted in localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);

  // Shopping bag & interactive modals
  const [bag, setBag] = useState<BagItem[]>([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<ProductWithDetails | null>(null);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    if (hasLoadedCatalogRef.current) {
      setIsSyncing(true);
    } else {
      setLoading(true);
    }
    try {
      const data = await apiFetch<CatalogResponse>('/api/catalog');
      setCatalog(data);
      hasLoadedCatalogRef.current = true;
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load bakery catalog.');
    } finally {
      setLoading(false);
      setIsSyncing(false);
    }
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    if (!catalog || hasOpenedSharedProductRef.current) return;
    hasOpenedSharedProductRef.current = true;
    const sharedSlug = new URLSearchParams(window.location.search).get('product');
    if (!sharedSlug) return;
    const matched = catalog.products.find((p) => p.slug === sharedSlug || p.id === sharedSlug);
    if (matched) {
      setSelectedProduct(matched);
    }
  }, [catalog]);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2500);
  }

  function handleNavigate(nextRoute: ViewRoute) {
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleAddToBag(product: ProductWithDetails, variant: ProductVariant) {
    setBag((prev) => {
      const existing = prev.find((i) => i.variantId === variant.id);
      if (existing) {
        return prev.map((i) =>
          i.variantId === variant.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [
        ...prev,
        {
          id: `bag_${variant.id}`,
          productId: product.id,
          variantId: variant.id,
          title: product.name,
          variantLabel: variant.label,
          unitPriceInr: variant.priceInr,
          quantity: 1,
          imageUrl: product.imageUrl,
        },
      ];
    });
    showToast(`Added ${product.name} to bag`);
  }

  function handleQuickAdd(product: ProductWithDetails) {
    const firstAvailable = product.variants.find((v) => v.stockQty > 0) || product.variants[0];
    if (firstAvailable) {
      handleAddToBag(product, firstAvailable);
    }
  }

  function handleAddCustomToBag(item: BagItem) {
    setBag((prev) => [...prev, item]);
    setBagOpen(true);
  }

  async function handleToggleWishlist(productId: string) {
    if (authToken && authUser?.role === 'CUSTOMER') {
      try {
        const res = await apiFetch<{ saved: boolean }>(
          '/api/wishlist/toggle',
          { method: 'POST', body: JSON.stringify({ productId }) },
          authToken
        );
        setWishlistIds((prev) =>
          res.saved ? [...prev, productId] : prev.filter((id) => id !== productId)
        );
        showToast(res.saved ? 'Saved to your wishlist' : 'Removed from wishlist');
        return;
      } catch {
        // Fall through to local preview toggle
      }
    }
    setWishlistIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  }

  function handleToggleCompare(productId: string) {
    setCompareIds((prev) => {
      if (prev.includes(productId)) return prev.filter((id) => id !== productId);
      if (prev.length >= 3) {
        showToast('You can compare up to 3 bakery items at a time');
        return prev;
      }
      return [...prev, productId];
    });
  }

  const products = catalog?.products || [];
  const comparedProducts = products.filter((p) => compareIds.includes(p.id));
  const bagCount = bag.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-cream text-espresso">
      <Navbar
        activeRoute={route}
        onNavigate={handleNavigate}
        bagCount={bagCount}
        onOpenBag={() => setBagOpen(true)}
      />

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 right-6 z-50 px-4 py-2.5 rounded-xl bg-espresso text-cream text-xs font-medium shadow-lg"
        >
          {toastMessage}
        </div>
      )}

      <div className="flex-1">
        <AnimatePresence mode="wait">
          {route === 'home' && (
            <motion.div
              key="route-home"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              <LoadingWrapper
                isLoading={loading && !catalog}
                isSyncing={isSyncing}
                error={error && !catalog ? error : null}
                onRetry={loadCatalog}
                skeleton={<HomePageCatalogSkeleton />}
              >
                <HomePage
                  categories={catalog?.categories || []}
                  dietaryCategories={catalog?.dietaryCategories || []}
                  products={products}
                  testimonials={catalog?.testimonials || []}
                  loading={loading && !catalog}
                  error={error}
                  wishlistIds={wishlistIds}
                  compareIds={compareIds}
                  onToggleWishlist={handleToggleWishlist}
                  onToggleCompare={handleToggleCompare}
                  onOpenCompare={() => setCompareOpen(true)}
                  onSelectProduct={setSelectedProduct}
                  onQuickAdd={handleQuickAdd}
                  onNavigate={handleNavigate}
                />
              </LoadingWrapper>
            </motion.div>
          )}

          {route === 'custom-cake' && (
            <motion.div
              key="route-custom-cake"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              <LoadingWrapper
                isLoading={loading && !catalog}
                isSyncing={isSyncing}
                error={error && !catalog ? error : null}
                onRetry={loadCatalog}
                skeleton={
                  <main className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
                    <CustomCakeSkeleton />
                  </main>
                }
              >
                <CustomCakeView
                  options={catalog?.cakeOptions || DEFAULT_CAKE_OPTIONS}
                  loading={loading && !catalog}
                  onAddCustomToBag={handleAddCustomToBag}
                />
              </LoadingWrapper>
            </motion.div>
          )}

          {route === 'games' && (
            <motion.div
              key="route-games"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              <GamesView
                authUser={authUser}
                authToken={authToken}
                onPointsUpdated={(points, tier) =>
                  setAuthUser((prev) => (prev ? { ...prev, rewardPoints: points, loyaltyTier: tier } : prev))
                }
                onNavigate={handleNavigate}
              />
            </motion.div>
          )}

          {route === 'rewards' && (
            <motion.div
              key="route-rewards"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              <RewardsAccountView
                authUser={authUser}
                authToken={authToken}
                products={products}
                onAuthSuccess={(token, user) => {
                  setAuthToken(token);
                  setAuthUser(user);
                }}
                onLogout={() => {
                  setAuthToken(null);
                  setAuthUser(null);
                }}
                onSelectProduct={setSelectedProduct}
              />
            </motion.div>
          )}

          {route === 'admin' && (
            <motion.div
              key="route-admin"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
            >
              <AdminView
                authUser={authUser}
                authToken={authToken}
                onAuthSuccess={(token, user) => {
                  setAuthToken(token);
                  setAuthUser(user);
                }}
                onLogout={() => {
                  setAuthToken(null);
                  setAuthUser(null);
                }}
                onCatalogMutated={loadCatalog}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Footer onNavigate={handleNavigate} />

      <ProductDetailModal
        product={selectedProduct}
        authUser={authUser}
        authToken={authToken}
        onClose={() => setSelectedProduct(null)}
        onAddToBag={handleAddToBag}
        onRatingSubmitted={(productId, updated) => {
          setCatalog((prev) => {
            if (!prev) return prev;
            return {
              ...prev,
              products: prev.products.map((p) =>
                p.id === productId
                  ? {
                      ...p,
                      ratingAvg: updated.ratingAvg,
                      reviewCount: updated.reviewCount,
                      reviews: updated.reviews,
                    }
                  : p
              ),
              testimonials: [...updated.reviews, ...prev.testimonials]
                .filter(
                  (rev, idx, arr) =>
                    rev.comment.trim().length > 0 &&
                    arr.findIndex((item) => item.id === rev.id) === idx
                )
                .slice(0, 6),
            };
          });
          setSelectedProduct((prev) =>
            prev && prev.id === productId
              ? {
                  ...prev,
                  ratingAvg: updated.ratingAvg,
                  reviewCount: updated.reviewCount,
                  reviews: updated.reviews,
                }
              : prev
          );
          showToast('Thank you for rating this bake');
        }}
      />

      <CompareModal
        open={compareOpen}
        products={comparedProducts}
        onClose={() => setCompareOpen(false)}
        onRemove={(id) => setCompareIds((prev) => prev.filter((item) => item !== id))}
      />

      <BagDrawer
        open={bagOpen}
        items={bag}
        authUser={authUser}
        authToken={authToken}
        onClose={() => setBagOpen(false)}
        onUpdateQty={(id, delta) =>
          setBag((prev) =>
            prev
              .map((i) => (i.id === id ? { ...i, quantity: i.quantity + delta } : i))
              .filter((i) => i.quantity > 0)
          )
        }
        onRemoveItem={(id) => setBag((prev) => prev.filter((i) => i.id !== id))}
        onClearBag={() => setBag([])}
        onNavigate={handleNavigate}
      />

      <BackToTopButton />
    </div>
  );
}
