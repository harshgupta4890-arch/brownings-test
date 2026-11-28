export type ViewRoute = 'home' | 'custom-cake' | 'games' | 'rewards' | 'admin';

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
}

export interface DietaryCategory {
  id: string;
  key: DietaryTagKey;
  label: string;
  sortOrder: number;
}

export interface ProductVariant {
  id: string;
  productId: string;
  label: string;
  weightGrams: number;
  priceInr: number;
  stockQty: number;
  sku: string;
  isEggless: boolean;
}

export interface Nutrition {
  id: string;
  productId: string;
  servingSizeGrams: number;
  caloriesKcal: number | null;
  proteinGrams: number | null;
  carbsGrams: number | null;
  sugarGrams: number | null;
  fatGrams: number | null;
  saturatedFatGrams: number | null;
  sodiumMg: number | null;
  verificationStatus: 'CALCULATED_FROM_VERIFIED_RECIPE' | 'PENDING_LAB_VALIDATION';
  sourceNote: string;
}

export interface Review {
  id: string;
  productId: string;
  userId: string;
  authorName: string;
  authorLocality: string;
  rating: number;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export type ProductLabelKey = 'BEST_SELLER' | 'NEW_ARRIVAL' | 'EGGLESS' | 'GLUTEN_FREE';
export type DietaryTagKey = 'EGGLESS' | 'GLUTEN_FREE' | 'CONTAINS_NUTS' | 'VEGAN';

export interface ProductWithDetails {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  imageUrl: string;
  servingSize: string;
  prepTimeMinutes: number;
  storageInstructions: string;
  shelfLifeLabel: string;
  ingredientNames: string[];
  allergens: string[];
  labels: ProductLabelKey[];
  dietaryTags: DietaryTagKey[];
  isBestseller: boolean;
  isFeatured: boolean;
  isAvailable: boolean;
  ratingAvg: number;
  reviewCount: number;
  variants: ProductVariant[];
  nutrition: Nutrition | null;
  reviews: Review[];
  minPriceInr: number;
  totalStock: number;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountType: 'PERCENT' | 'FLAT_INR';
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr?: number;
}

export interface CakeOptions {
  sizes: Record<'0.5' | '1.0' | '1.5' | '2.0', number>;
  flavours: Record<string, number>;
  frostings: Record<string, number>;
  toppings: Record<string, number>;
}

export interface CatalogResponse {
  categories: Category[];
  dietaryCategories: DietaryCategory[];
  products: ProductWithDetails[];
  testimonials: Review[];
  coupons: Coupon[];
  cakeOptions: CakeOptions;
}

export interface BagItem {
  id: string;
  productId?: string;
  variantId?: string;
  customCakeId?: string;
  title: string;
  variantLabel: string;
  unitPriceInr: number;
  quantity: number;
  imageUrl: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'CUSTOMER' | 'ADMIN';
  rewardPoints?: number;
  loyaltyTier?: string;
  referralCode?: string;
}

export interface RewardTransaction {
  id: string;
  type: string;
  pointsDelta: number;
  description: string;
  createdAt: string;
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  fulfillmentType: 'DELIVERY' | 'PICKUP';
  addressSnapshot?: string;
  subtotalInr: number;
  discountInr: number;
  deliveryFeeInr: number;
  totalInr: number;
  status: string;
  createdAt: string;
  items: {
    id: string;
    title: string;
    variantLabel: string;
    quantity: number;
    lineTotalInr: number;
  }[];
}
