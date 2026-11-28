import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, ShieldAlert, ShoppingBag, ThermometerSnowflake, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AuthUser, ProductVariant, ProductWithDetails, Review } from '../types';
import { StarRating, StarRatingInput } from './StarRating';
import { InlineShimmerBar } from './Skeletons';
import { ProductShare } from './ProductShare';
import { ZoomableProductImage } from './ZoomableProductImage';
import { ProductLabels } from './ProductLabels';

interface ProductDetailModalProps {
  product: ProductWithDetails | null;
  authUser?: AuthUser | null;
  authToken?: string | null;
  onClose: () => void;
  onAddToBag: (product: ProductWithDetails, variant: ProductVariant) => void;
  onRatingSubmitted?: (
    productId: string,
    updated: { ratingAvg: number; reviewCount: number; reviews: Review[] }
  ) => void;
}

export function ProductDetailModal({
  product,
  authUser,
  authToken,
  onClose,
  onAddToBag,
  onRatingSubmitted,
}: ProductDetailModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [ratingInput, setRatingInput] = useState<number>(5);
  const [authorName, setAuthorName] = useState('');
  const [authorLocality, setAuthorLocality] = useState('');
  const [comment, setComment] = useState('');
  const [submittingRating, setSubmittingRating] = useState(false);
  const [ratingError, setRatingError] = useState('');
  const [ratingSuccess, setRatingSuccess] = useState('');

  useEffect(() => {
    setSelectedVariantId('');
    setRatingInput(5);
    setAuthorName(authUser?.name || '');
    setAuthorLocality('');
    setComment('');
    setRatingError('');
    setRatingSuccess('');
  }, [product?.id, authUser?.name]);

  if (!product) return null;

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const writtenReviews = product.reviews.filter((r) => r.comment.trim().length > 0);

  async function handleSubmitRating(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;

    if (ratingInput < 1 || ratingInput > 5) {
      setRatingError('Please choose a rating between 1 and 5 stars.');
      return;
    }

    setSubmittingRating(true);
    setRatingError('');
    setRatingSuccess('');

    try {
      const res = await apiFetch<{
        review: Review;
        ratingAvg: number;
        reviewCount: number;
        reviews: Review[];
      }>(
        `/api/products/${encodeURIComponent(product.id)}/ratings`,
        {
          method: 'POST',
          body: JSON.stringify({
            rating: ratingInput,
            authorName: authorName.trim(),
            authorLocality: authorLocality.trim(),
            comment: comment.trim(),
          }),
        },
        authToken
      );

      onRatingSubmitted?.(product.id, {
        ratingAvg: res.ratingAvg,
        reviewCount: res.reviewCount,
        reviews: res.reviews,
      });

      setRatingSuccess(`Saved your ${ratingInput}-star rating. Updated average: ${res.ratingAvg.toFixed(1)} / 5.`);
      setComment('');
    } catch (err) {
      setRatingError(err instanceof Error ? err.message : 'Unable to save rating right now.');
    } finally {
      setSubmittingRating(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/50 backdrop-blur-xs p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div className="relative w-full max-w-4xl bg-cream rounded-2xl border border-sand shadow-xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-sand bg-beige/40">
          <div className="text-xs text-muted-cocoa truncate">
            {product.categoryName} · {product.servingSize}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ProductShare
              productName={product.name}
              productSubtitle={product.subtitle}
              productSlug={product.slug}
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product details"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-sand bg-cream text-espresso hover:bg-beige cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-12 gap-8">
          <div className="md:col-span-5 space-y-4">
            <ZoomableProductImage src={product.imageUrl} alt={product.name} />

            <div className="rounded-xl border border-sand bg-beige/40 p-4 space-y-2.5 text-xs text-cocoa">
              <div className="flex items-start gap-2">
                <Clock className="w-4 h-4 text-caramel shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-espresso">Preparation time: </span>
                  {product.prepTimeMinutes} minutes fresh batch prep
                </div>
              </div>
              <div className="flex items-start gap-2">
                <ThermometerSnowflake className="w-4 h-4 text-caramel shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-espresso">Storage & shelf life: </span>
                  {product.storageInstructions} ({product.shelfLifeLabel})
                </div>
              </div>
              <div className="flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-caramel shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-espresso">Allergens: </span>
                  {product.allergens.join(', ')}
                </div>
              </div>
            </div>
          </div>

          <div className="md:col-span-7 space-y-6">
            <div className="space-y-2">
              <h2 id="product-modal-title" className="font-display text-3xl font-semibold text-espresso">
                {product.name}
              </h2>
              <div className="flex flex-wrap items-center gap-3">
                <StarRating rating={product.ratingAvg} count={product.reviewCount} size="md" />
                <span className="text-xs text-muted-cocoa">· Ariadaha Fresh Bake</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <ProductLabels labels={product.labels} />
                {(product.dietaryTags || []).includes('VEGAN') && (
                  <span className="text-[11px] font-medium text-emerald-800">· Vegan</span>
                )}
                {(product.dietaryTags || []).includes('CONTAINS_NUTS') && (
                  <span className="text-[11px] text-cocoa">· Contains Nuts</span>
                )}
              </div>
              <p className="text-sm text-cocoa leading-relaxed">{product.description}</p>
            </div>

            {/* Variants */}
            <div className="space-y-2.5">
              <div className="text-xs font-semibold text-espresso">Select Pack / Weight Variant</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {product.variants.map((variant) => {
                  const selected = activeVariant?.id === variant.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-caramel bg-beige/70'
                          : 'border-sand bg-cream hover:border-caramel/60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-espresso">{variant.label}</span>
                        <span className="font-mono text-sm font-medium text-espresso tabular-nums">
                          ₹{variant.priceInr}
                        </span>
                      </div>
                      <div className="text-[11px] text-muted-cocoa mt-1">
                        {variant.weightGrams}g · {variant.stockQty > 0 ? `${variant.stockQty} available` : 'Out of stock'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Purchase Action */}
            {activeVariant && (
              <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-sand bg-beige/50">
                <div>
                  <div className="font-mono text-2xl font-semibold text-espresso tabular-nums">
                    ₹{activeVariant.priceInr}
                  </div>
                  <div className="text-xs text-muted-cocoa">Inclusive of food-grade box · SKU {activeVariant.sku}</div>
                </div>
                <button
                  type="button"
                  disabled={activeVariant.stockQty <= 0}
                  onClick={() => {
                    onAddToBag(product, activeVariant);
                    onClose();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-caramel text-cream text-sm font-medium hover:bg-caramel-dark disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{activeVariant.stockQty > 0 ? 'Add to Bag' : 'Out of Stock'}</span>
                </button>
              </div>
            )}

            {/* Ingredients & Nutrition Transparency */}
            <div className="space-y-3 border-t border-sand pt-4">
              <div>
                <h3 className="text-xs font-semibold text-espresso mb-1">Key Ingredients</h3>
                <p className="text-xs text-cocoa leading-relaxed">{product.ingredientNames.join(' · ')}</p>
              </div>

              {product.nutrition && (
                <div className="rounded-xl border border-sand p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-espresso">
                      Nutrition per {product.nutrition.servingSizeGrams}g Serving
                    </h3>
                    <span className="text-[11px] text-muted-cocoa">
                      {product.nutrition.verificationStatus === 'CALCULATED_FROM_VERIFIED_RECIPE'
                        ? 'Recipe-Calculated (IFCT/USDA)'
                        : 'Pending NABL Lab Validation'}
                    </span>
                  </div>

                  {product.nutrition.caloriesKcal !== null ? (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1 text-center">
                      <div className="p-2 rounded-lg bg-beige/50">
                        <div className="font-mono text-xs font-semibold text-espresso tabular-nums">
                          {product.nutrition.caloriesKcal}
                        </div>
                        <div className="text-[10px] text-muted-cocoa">kcal</div>
                      </div>
                      <div className="p-2 rounded-lg bg-beige/50">
                        <div className="font-mono text-xs font-semibold text-espresso tabular-nums">
                          {product.nutrition.proteinGrams}g
                        </div>
                        <div className="text-[10px] text-muted-cocoa">Protein</div>
                      </div>
                      <div className="p-2 rounded-lg bg-beige/50">
                        <div className="font-mono text-xs font-semibold text-espresso tabular-nums">
                          {product.nutrition.carbsGrams}g
                        </div>
                        <div className="text-[10px] text-muted-cocoa">Carbs</div>
                      </div>
                      <div className="p-2 rounded-lg bg-beige/50">
                        <div className="font-mono text-xs font-semibold text-espresso tabular-nums">
                          {product.nutrition.sugarGrams}g
                        </div>
                        <div className="text-[10px] text-muted-cocoa">Sugar</div>
                      </div>
                      <div className="p-2 rounded-lg bg-beige/50">
                        <div className="font-mono text-xs font-semibold text-espresso tabular-nums">
                          {product.nutrition.fatGrams}g
                        </div>
                        <div className="text-[10px] text-muted-cocoa">Fat</div>
                      </div>
                      <div className="p-2 rounded-lg bg-beige/50">
                        <div className="font-mono text-xs font-semibold text-espresso tabular-nums">
                          {product.nutrition.sodiumMg}mg
                        </div>
                        <div className="text-[10px] text-muted-cocoa">Sodium</div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-muted-cocoa">{product.nutrition.sourceNote}</p>
                  )}
                </div>
              )}
            </div>

            {/* Customer Ratings & Reviews */}
            <div className="space-y-4 border-t border-sand pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-espresso">Customer Ratings & Tasting Notes</h3>
                <StarRating rating={product.ratingAvg} count={product.reviewCount} size="sm" />
              </div>

              <form onSubmit={handleSubmitRating} className="rounded-xl border border-sand bg-beige/35 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-espresso">Rate this bake</span>
                  <StarRatingInput
                    value={ratingInput}
                    onChange={setRatingInput}
                    disabled={submittingRating}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="Your name (optional)"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    aria-label="Your name"
                    className="px-3 py-2 text-xs rounded-lg border border-sand bg-cream text-espresso placeholder:text-muted-cocoa focus:outline-none focus:border-caramel"
                  />
                  <input
                    type="text"
                    maxLength={60}
                    placeholder="Locality (e.g., Ariadaha, Kolkata)"
                    value={authorLocality}
                    onChange={(e) => setAuthorLocality(e.target.value)}
                    aria-label="Your locality"
                    className="px-3 py-2 text-xs rounded-lg border border-sand bg-cream text-espresso placeholder:text-muted-cocoa focus:outline-none focus:border-caramel"
                  />
                </div>

                <textarea
                  rows={2}
                  maxLength={400}
                  placeholder="Share texture, sweetness, or pairing notes (optional)..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  aria-label="Review comment"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-sand bg-cream text-espresso placeholder:text-muted-cocoa focus:outline-none focus:border-caramel"
                />

                {ratingError && (
                  <p role="alert" className="text-xs text-red-700">
                    {ratingError}
                  </p>
                )}
                {ratingSuccess && (
                  <p role="status" className="text-xs text-emerald-800 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{ratingSuccess}</span>
                  </p>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingRating}
                    className="px-4 py-2 rounded-lg bg-espresso text-cream text-xs font-medium hover:bg-caramel disabled:opacity-60 transition-colors cursor-pointer inline-flex flex-col items-center gap-1"
                  >
                    <span>{submittingRating ? 'Saving Rating...' : 'Submit Rating'}</span>
                    {submittingRating && <InlineShimmerBar className="max-w-[90px]" />}
                  </button>
                </div>
              </form>

              {writtenReviews.length > 0 && (
                <div className="space-y-3">
                  {writtenReviews.slice(0, 4).map((review) => (
                    <div key={review.id} className="rounded-xl border border-sand/80 bg-cream p-3.5 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-xs">
                          <span className="font-semibold text-espresso">{review.authorName}</span>
                          <span className="text-muted-cocoa"> · {review.authorLocality}</span>
                          {review.verifiedPurchase && (
                            <span className="text-caramel"> · Verified Order</span>
                          )}
                        </div>
                        <StarRating rating={review.rating} size="sm" showValue={false} />
                      </div>
                      <p className="text-xs text-cocoa leading-relaxed">{review.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
