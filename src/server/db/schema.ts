export type UserRole = 'CUSTOMER' | 'ADMIN';

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  passwordHash: string;
  passwordSalt: string;
  rewardPoints: number;
  loyaltyTier: 'Bronze Whisk' | 'Caramel Reserve' | 'Golden Ganache';
  referralCode: string;
  referredBy?: string;
  birthday?: string;
  lastBirthdayRewardYear?: number;
  createdAt: string;
}

export interface AdminCredential {
  id: 'primary-admin';
  passwordHash: string;
  passwordSalt: string;
  claimedByEmail: string;
  claimedAt: string;
}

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

export interface Ingredient {
  id: string;
  name: string;
  unit: 'g' | 'ml' | 'pcs';
  costPerUnitInr: number;
  supplierId: string;
  allergens: string[];
  fssaiCompliant: boolean;
  storageCondition: string;
  shelfLifeDays: number;
  notes?: string;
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

export type ProductLabelKey = 'BEST_SELLER' | 'NEW_ARRIVAL' | 'EGGLESS' | 'GLUTEN_FREE';
export type DietaryTagKey = 'EGGLESS' | 'GLUTEN_FREE' | 'CONTAINS_NUTS' | 'VEGAN';

export interface Product {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  categoryId: string;
  imageUrl: string;
  servingSize: string;
  prepTimeMinutes: number;
  storageInstructions: string;
  shelfLifeLabel: string;
  ingredientNames: string[];
  allergens: string[];
  labels?: ProductLabelKey[];
  dietaryTags?: DietaryTagKey[];
  isBestseller: boolean;
  isFeatured: boolean;
  isAvailable: boolean;
  ratingAvg: number;
  reviewCount: number;
  createdAt: string;
}

export interface CartItem {
  id: string;
  productId: string;
  variantId?: string;
  customCakeId?: string;
  title: string;
  variantLabel: string;
  unitPriceInr: number;
  quantity: number;
  imageUrl: string;
}

export interface Cart {
  id: string;
  userId?: string;
  sessionId: string;
  items: CartItem[];
  updatedAt: string;
}

export type FulfillmentType = 'DELIVERY' | 'PICKUP';
export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'CONFIRMED'
  | 'BAKING'
  | 'READY_FOR_PICKUP'
  | 'OUT_FOR_DELIVERY'
  | 'DELIVERED'
  | 'CANCELLED';

export interface OrderItem {
  id: string;
  orderId: string;
  productId?: string;
  variantId?: string;
  customCakeId?: string;
  title: string;
  variantLabel: string;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  fulfillmentType: FulfillmentType;
  addressSnapshot?: string;
  orderNotes?: string;
  couponCode?: string;
  subtotalInr: number;
  discountInr: number;
  deliveryFeeInr: number;
  totalInr: number;
  status: OrderStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  orderId: string;
  provider: 'RAZORPAY';
  razorpayOrderId: string;
  razorpayPaymentId?: string;
  razorpaySignature?: string;
  amountPaise: number;
  currency: 'INR';
  status: 'CREATED' | 'VERIFIED' | 'FAILED';
  createdAt: string;
  verifiedAt?: string;
}

export interface Address {
  id: string;
  userId: string;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  landmark?: string;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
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

export interface Wishlist {
  id: string;
  userId: string;
  productId: string;
  createdAt: string;
}

export interface CustomCake {
  id: string;
  userId?: string;
  sizeKg: '0.5' | '1.0' | '1.5' | '2.0';
  flavour: string;
  frosting: string;
  toppings: string[];
  occasion: string;
  messageOnCake: string;
  isEggless: boolean;
  calculatedPriceInr: number;
  createdAt: string;
}

export type GameType =
  | 'CAKE_DECORATING'
  | 'CATCH_CUPCAKES'
  | 'MEMORY_MATCH'
  | 'GUESS_CAKE'
  | 'DAILY_SPIN';

export interface GameSession {
  id: string;
  userId: string;
  gameType: GameType;
  score: number;
  pointsAwarded: number;
  playDate: string;
  createdAt: string;
}

export interface RewardTransaction {
  id: string;
  userId: string;
  type: 'EARN_PURCHASE' | 'EARN_GAME' | 'EARN_REFERRAL' | 'EARN_BIRTHDAY' | 'REDEEM_COUPON';
  pointsDelta: number;
  description: string;
  referenceId?: string;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountType: 'PERCENT' | 'FLAT_INR';
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr?: number;
  isActive: boolean;
  expiresAt: string;
}

// --- PRODUCT RESEARCH & DEVELOPMENT (PRODUCT LAB) ENTITIES ---

export interface Supplier {
  id: string;
  name: string;
  city: string;
  specialty: string;
  fssaiLicenseNo: string;
  leadTimeDays: number;
  reliabilityRating: number;
}

export interface ProductIdea {
  id: string;
  title: string;
  categoryName: string;
  targetSegment: string;
  evidenceType: 'VERIFIED_FINDING' | 'ESTIMATE' | 'HYPOTHESIS';
  rationale: string;
  stage: 'IDEATION' | 'FORMULATION' | 'PROTOTYPE' | 'SENSORY_TESTING' | 'PILOT' | 'APPROVED' | 'LAUNCHED';
  estimatedPriceInr: number;
  ownerName: string;
  updatedAt: string;
}

export interface CompetitorRecord {
  id: string;
  competitorName: string;
  cityPresence: string;
  categoryName: string;
  benchmarkItem: string;
  priceInr: number;
  weightGrams: number;
  strengthNote: string;
  gapOpportunity: string;
  evidenceBasis: string;
}

export interface RecipeVersion {
  id: string;
  recipeId: string;
  versionNumber: string;
  changelog: string;
  yieldUnits: number;
  yieldWeightGrams: number;
  bakeTempCelsius: number;
  bakeMinutes: number;
  ingredientLines: { ingredientId: string; quantity: number }[];
  approvedBy?: string;
  createdAt: string;
}

export interface Recipe {
  id: string;
  productId?: string;
  title: string;
  categoryName: string;
  currentVersion: string;
  fssaiCategoryCode: string;
  validatedShelfLifeHours: number;
  storageTempNote: string;
  status: 'DRAFT' | 'TESTING' | 'APPROVED';
  lastRestoredAt?: string;
  lastRestoreNote?: string;
}

export interface BatchCosting {
  id: string;
  recipeId: string;
  recipeTitle: string;
  batchYieldUnits: number;
  ingredientCostInr: number;
  packagingCostInr: number;
  labourCostInr: number;
  wastagePercent: number;
  overheadAllocationInr: number;
  totalBatchCostInr: number;
  unitCostInr: number;
  targetSellingPriceInr: number;
  contributionMarginInr: number;
  grossMarginPercent: number;
  updatedAt: string;
}

export interface PrototypeRecord {
  id: string;
  ideaId: string;
  batchCode: string;
  bakerName: string;
  outcomeSummary: string;
  textureScore: number;
  aromaScore: number;
  appearanceScore: number;
  status: 'ITERATING' | 'PASSED_SENSORY' | 'REJECTED';
  testedAt: string;
}

export interface SensoryFeedback {
  id: string;
  prototypeId: string;
  panelistName: string;
  panelistRole: 'INTERNAL_CHEF' | 'PILOT_CUSTOMER';
  sweetnessBalance: number;
  mouthfeelRating: number;
  willingnessToPayInr: number;
  notes: string;
  createdAt: string;
}

export interface PackagingConcept {
  id: string;
  name: string;
  format: string;
  materialSpec: string;
  foodGradeCertified: boolean;
  unitCostInr: number;
  moistureBarrierNote: string;
}

export interface CustomerSurvey {
  id: string;
  respondentName: string;
  locality: string;
  preferredCategory: string;
  preferredFlavour: string;
  priceSensitivityBand: 'UNDER_400' | '400_TO_800' | '800_TO_1500' | 'ABOVE_1500';
  purchaseFrequency: 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY' | 'OCCASIONS_ONLY';
  ratingOutOf5: number;
  feedbackText: string;
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  source: 'FOOTER';
  subscribedAt: string;
}

export interface DatabaseSchema {
  adminCredential: AdminCredential | null;
  users: User[];
  categories: Category[];
  dietaryCategories: DietaryCategory[];
  products: Product[];
  variants: ProductVariant[];
  nutrition: Nutrition[];
  ingredients: Ingredient[];
  suppliers: Supplier[];
  carts: Cart[];
  orders: Order[];
  orderItems: OrderItem[];
  payments: Payment[];
  addresses: Address[];
  reviews: Review[];
  wishlists: Wishlist[];
  customCakes: CustomCake[];
  gameSessions: GameSession[];
  rewardTransactions: RewardTransaction[];
  coupons: Coupon[];
  productIdeas: ProductIdea[];
  competitors: CompetitorRecord[];
  recipes: Recipe[];
  recipeVersions: RecipeVersion[];
  batchCostings: BatchCosting[];
  prototypes: PrototypeRecord[];
  sensoryFeedback: SensoryFeedback[];
  packagingConcepts: PackagingConcept[];
  customerSurveys: CustomerSurvey[];
  newsletterSubscribers: NewsletterSubscriber[];
}
