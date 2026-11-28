import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  AuthedRequest,
  getAdminPasscodeMode,
  hashPassword,
  rateLimit,
  requireAdmin,
  requireAuth,
  signAuthToken,
  verifyAdminPasscode,
  verifyAuthToken,
  verifyPassword,
} from './src/server/auth.ts';
import { mutateDb, readDb } from './src/server/db/store.ts';
import { CustomCake, DietaryTagKey, GameType, Product, ProductLabelKey } from './src/server/db/schema.ts';

const VALID_PRODUCT_LABELS: ProductLabelKey[] = ['BEST_SELLER', 'NEW_ARRIVAL', 'EGGLESS', 'GLUTEN_FREE'];
const VALID_DIETARY_TAGS: DietaryTagKey[] = ['EGGLESS', 'GLUTEN_FREE', 'CONTAINS_NUTS', 'VEGAN'];

function resolveProductLabels(product: Product, hasEgglessVariant: boolean): ProductLabelKey[] {
  if (Array.isArray(product.labels)) {
    return product.labels.filter((l): l is ProductLabelKey => VALID_PRODUCT_LABELS.includes(l));
  }
  const derived: ProductLabelKey[] = [];
  if (product.isBestseller) derived.push('BEST_SELLER');
  if (hasEgglessVariant) derived.push('EGGLESS');
  return derived;
}

function resolveDietaryTags(
  product: Product,
  labels: ProductLabelKey[],
  hasEgglessVariant: boolean
): DietaryTagKey[] {
  const tags = new Set<DietaryTagKey>(
    Array.isArray(product.dietaryTags)
      ? product.dietaryTags.filter((t): t is DietaryTagKey => VALID_DIETARY_TAGS.includes(t))
      : []
  );

  if (labels.includes('EGGLESS') || hasEgglessVariant) {
    tags.add('EGGLESS');
  }
  if (labels.includes('GLUTEN_FREE')) {
    tags.add('GLUTEN_FREE');
  }
  if (
    product.allergens.some((a) => /nut|hazelnut|almond|walnut|pistachio|cashew/i.test(a))
  ) {
    tags.add('CONTAINS_NUTS');
  }

  return Array.from(tags);
}

const PORT = Number(process.env.PORT || 3000);

// Server-authoritative Custom Cake pricing table (INR)
const CAKE_SIZE_PRICE: Record<CustomCake['sizeKg'], number> = {
  '0.5': 750,
  '1.0': 1400,
  '1.5': 2050,
  '2.0': 2650,
};

const CAKE_FLAVOUR_SURCHARGE: Record<string, number> = {
  'Belgian 54% Dark Truffle': 180,
  'Madagascar Vanilla Bean': 90,
  'Kolkata Nolen Gur & Almond': 210,
  'Salted Caramel Mocha': 150,
  'Red Velvet Cream Cheese': 160,
};

const CAKE_FROSTING_SURCHARGE: Record<string, number> = {
  'Silky Dark Couverture Ganache': 140,
  'Swiss Meringue Buttercream': 110,
  'Whipped Mascarpone Cream': 150,
  'Salted Caramel Drip': 130,
};

const CAKE_TOPPING_PRICE: Record<string, number> = {
  'Roasted Turkish Hazelnuts': 110,
  'Edible 24K Gold Leaf': 190,
  'Fresh Seasonal Berries': 160,
  'Belgian Chocolate Shards': 95,
  'Almond Praline Crunch': 105,
};

function computeCustomCakePrice(input: {
  sizeKg: CustomCake['sizeKg'];
  flavour: string;
  frosting: string;
  toppings: string[];
  isEggless: boolean;
}): number {
  const base = CAKE_SIZE_PRICE[input.sizeKg];
  const flavour = CAKE_FLAVOUR_SURCHARGE[input.flavour] ?? 120;
  const frosting = CAKE_FROSTING_SURCHARGE[input.frosting] ?? 110;
  const toppingsTotal = input.toppings.reduce((sum, t) => sum + (CAKE_TOPPING_PRICE[t] ?? 80), 0);
  const egglessFee = input.isEggless ? 40 : 0;
  return base + flavour + frosting + toppingsTotal + egglessFee;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // --- SEO ENDPOINTS ---
  app.get('/robots.txt', (_req, res) => {
    const baseUrl = process.env.APP_URL || 'http://localhost:3000';
    res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (_req, res) => {
    const baseUrl = process.env.APP_URL || 'http://localhost:3000';
    const db = readDb();
    const productUrls = db.products
      .map((p) => `<url><loc>${baseUrl}/product/${p.slug}</loc><changefreq>weekly</changefreq></url>`)
      .join('\n');
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>${baseUrl}/</loc><changefreq>daily</changefreq></url>\n${productUrls}\n</urlset>`
    );
  });

  // --- HEALTH ---
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', brand: 'Brownings', city: 'Kolkata' });
  });

  // --- CATALOG & STOREFRONT PUBLIC ROUTES ---
  app.get('/api/catalog', (req, res) => {
    const db = readDb();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const categorySlug = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const dietaryParam = typeof req.query.dietary === 'string' ? req.query.dietary.trim().toUpperCase() : '';
    const requiredDietary = dietaryParam
      ? dietaryParam
          .split(',')
          .map((t) => t.trim())
          .filter((t): t is DietaryTagKey => VALID_DIETARY_TAGS.includes(t as DietaryTagKey))
      : [];
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';

    let products = db.products.map((product) => {
      const category = db.categories.find((c) => c.id === product.categoryId);
      const variants = db.variants.filter((v) => v.productId === product.id);
      const nutrition = db.nutrition.find((n) => n.productId === product.id) || null;
      const reviews = db.reviews
        .filter((r) => r.productId === product.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      const minPriceInr = variants.length > 0 ? Math.min(...variants.map((v) => v.priceInr)) : 0;
      const totalStock = variants.reduce((acc, v) => acc + v.stockQty, 0);
      const hasEgglessVariant = variants.some((v) => v.isEggless);
      const labels = resolveProductLabels(product, hasEgglessVariant);
      const dietaryTags = resolveDietaryTags(product, labels, hasEgglessVariant);
      return {
        ...product,
        labels,
        dietaryTags,
        categoryName: category?.name || 'Bakery',
        categorySlug: category?.slug || 'bakery',
        variants,
        nutrition,
        reviews,
        minPriceInr,
        totalStock,
      };
    });

    if (categorySlug && categorySlug !== 'all') {
      products = products.filter((p) => p.categorySlug === categorySlug);
    }
    if (requiredDietary.length > 0) {
      products = products.filter((p) => requiredDietary.every((tag) => p.dietaryTags.includes(tag)));
    }
    if (q) {
      products = products.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.subtitle.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q)
      );
    }

    if (sort === 'price_asc') {
      products.sort((a, b) => a.minPriceInr - b.minPriceInr);
    } else if (sort === 'price_desc') {
      products.sort((a, b) => b.minPriceInr - a.minPriceInr);
    } else if (sort === 'rating') {
      products.sort((a, b) => b.ratingAvg - a.ratingAvg);
    } else {
      products.sort((a, b) => Number(b.isBestseller) - Number(a.isBestseller));
    }

    res.json({
      categories: [...db.categories].sort((a, b) => a.sortOrder - b.sortOrder),
      dietaryCategories: [...(db.dietaryCategories || [])].sort((a, b) => a.sortOrder - b.sortOrder),
      products,
      testimonials: [...db.reviews]
        .filter((r) => r.comment.trim().length > 0)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 6),
      coupons: db.coupons.filter((c) => c.isActive),
      cakeOptions: {
        sizes: CAKE_SIZE_PRICE,
        flavours: CAKE_FLAVOUR_SURCHARGE,
        frostings: CAKE_FROSTING_SURCHARGE,
        toppings: CAKE_TOPPING_PRICE,
      },
    });
  });

  // --- PRODUCT STAR RATINGS & REVIEWS ---
  app.post('/api/products/:id/ratings', rateLimit(15, 60_000), (req, res) => {
    const productId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const rating = Number(req.body?.rating);
    const authorNameInput = typeof req.body?.authorName === 'string' ? req.body.authorName.trim().slice(0, 60) : '';
    const authorLocalityInput =
      typeof req.body?.authorLocality === 'string' ? req.body.authorLocality.trim().slice(0, 60) : '';
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim().slice(0, 400) : '';

    if (!productId) {
      return res.status(400).json({ error: 'Product ID is required.' });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Please select a star rating between 1 and 5.' });
    }

    // Optional bearer authentication for verified-purchase attribution
    let verifiedUser: ReturnType<typeof verifyAuthToken> = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      verifiedUser = verifyAuthToken(authHeader.slice('Bearer '.length).trim());
    }

    const outcome = mutateDb((db) => {
      const product = db.products.find((p) => p.id === productId);
      if (!product) {
        return { error: 'Bakery product not found.', status: 404 as const };
      }

      let verifiedPurchase = false;
      if (verifiedUser && verifiedUser.role === 'CUSTOMER') {
        const userOrderIds = new Set(
          db.orders
            .filter((o) => o.userId === verifiedUser.sub && o.status !== 'CANCELLED' && o.status !== 'PENDING_PAYMENT')
            .map((o) => o.id)
        );
        verifiedPurchase = db.orderItems.some(
          (oi) => userOrderIds.has(oi.orderId) && oi.productId === product.id
        );
      }

      const prevCount = Math.max(0, product.reviewCount);
      const prevSum = product.ratingAvg * prevCount;
      const nextCount = prevCount + 1;
      const nextAvg = Math.round(((prevSum + rating) / nextCount) * 100) / 100;

      product.reviewCount = nextCount;
      product.ratingAvg = nextAvg;

      const review = {
        id: `rev_${crypto.randomUUID().slice(0, 8)}`,
        productId: product.id,
        userId: verifiedUser?.sub || 'guest',
        authorName: authorNameInput || verifiedUser?.name || 'Ariadaha Taster',
        authorLocality: authorLocalityInput || 'Kolkata',
        rating,
        comment,
        verifiedPurchase,
        createdAt: new Date().toISOString(),
      };

      db.reviews.unshift(review);

      const reviews = db.reviews
        .filter((r) => r.productId === product.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      return {
        review,
        ratingAvg: product.ratingAvg,
        reviewCount: product.reviewCount,
        reviews,
      };
    });

    if ('error' in outcome && outcome.status) {
      return res.status(outcome.status).json({ error: outcome.error });
    }
    return res.status(201).json(outcome);
  });

  // --- ADMIN AUTHENTICATION (First-run claim + env override) ---
  app.get('/api/auth/admin/status', (_req, res) => {
    res.json(getAdminPasscodeMode());
  });

  app.post('/api/auth/admin/claim', rateLimit(10, 60_000), (req, res) => {
    const mode = getAdminPasscodeMode();
    if (!mode.needsFirstRunSetup) {
      return res.status(409).json({
        error: mode.configuredViaEnv
          ? 'Admin passcode is already managed via environment configuration.'
          : 'Admin access has already been claimed.',
      });
    }

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Please provide a valid admin email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
    }

    const { hash, salt } = hashPassword(password);
    mutateDb((db) => {
      db.adminCredential = {
        id: 'primary-admin',
        passwordHash: hash,
        passwordSalt: salt,
        claimedByEmail: email,
        claimedAt: new Date().toISOString(),
      };
    });

    const token = signAuthToken({
      sub: 'admin-primary',
      email,
      name: 'Brownings Admin',
      role: 'ADMIN',
    });

    return res.json({
      token,
      user: { id: 'admin-primary', email, name: 'Brownings Admin', role: 'ADMIN' },
    });
  });

  app.post('/api/auth/admin/login', rateLimit(12, 60_000), (req, res) => {
    const mode = getAdminPasscodeMode();
    if (mode.needsFirstRunSetup) {
      return res.status(400).json({ error: 'Admin password is not set yet. Claim admin access first.' });
    }
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : 'admin@brownings.in';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || !verifyAdminPasscode(password)) {
      return res.status(401).json({ error: 'Invalid administrator credentials.' });
    }

    const token = signAuthToken({
      sub: 'admin-primary',
      email,
      name: 'Brownings Admin',
      role: 'ADMIN',
    });

    return res.json({
      token,
      user: { id: 'admin-primary', email, name: 'Brownings Admin', role: 'ADMIN' },
    });
  });

  // --- CUSTOMER AUTHENTICATION ---
  app.post('/api/auth/register', rateLimit(10, 60_000), (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const referralCodeInput = typeof req.body?.referralCode === 'string' ? req.body.referralCode.trim().toUpperCase() : '';

    if (name.length < 2) return res.status(400).json({ error: 'Name must be at least 2 characters.' });
    if (!email.includes('@')) return res.status(400).json({ error: 'Valid email is required.' });
    if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters.' });

    const existing = readDb().users.find((u) => u.email === email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const { hash, salt } = hashPassword(password);
    const userId = `usr_${crypto.randomUUID().slice(0, 8)}`;
    const ownReferralCode = `BRW${name.replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'KOL'}${Math.floor(100 + Math.random() * 900)}`;

    const createdUser = mutateDb((db) => {
      let welcomePoints = 100;
      let referredById: string | undefined;

      if (referralCodeInput) {
        const referrer = db.users.find((u) => u.referralCode === referralCodeInput);
        if (referrer) {
          referredById = referrer.id;
          welcomePoints += 150;
          referrer.rewardPoints += 150;
          db.rewardTransactions.push({
            id: `rtx_${crypto.randomUUID().slice(0, 8)}`,
            userId: referrer.id,
            type: 'EARN_REFERRAL',
            pointsDelta: 150,
            description: `Referral bonus for welcoming ${name}`,
            referenceId: userId,
            createdAt: new Date().toISOString(),
          });
        }
      }

      const newUser = {
        id: userId,
        name,
        email,
        phone,
        role: 'CUSTOMER' as const,
        passwordHash: hash,
        passwordSalt: salt,
        rewardPoints: welcomePoints,
        loyaltyTier: 'Bronze Whisk' as const,
        referralCode: ownReferralCode,
        referredBy: referredById,
        createdAt: new Date().toISOString(),
      };
      db.users.push(newUser);
      db.rewardTransactions.push({
        id: `rtx_${crypto.randomUUID().slice(0, 8)}`,
        userId,
        type: 'EARN_REFERRAL',
        pointsDelta: welcomePoints,
        description: referredById
          ? 'Welcome bonus + Referral credit (Brownings Rewards)'
          : 'Welcome bonus on joining Brownings Rewards',
        createdAt: new Date().toISOString(),
      });
      return newUser;
    });

    const token = signAuthToken({
      sub: createdUser.id,
      email: createdUser.email,
      name: createdUser.name,
      role: 'CUSTOMER',
    });

    return res.status(201).json({
      token,
      user: {
        id: createdUser.id,
        name: createdUser.name,
        email: createdUser.email,
        role: createdUser.role,
        rewardPoints: createdUser.rewardPoints,
        loyaltyTier: createdUser.loyaltyTier,
        referralCode: createdUser.referralCode,
      },
    });
  });

  app.post('/api/auth/login', rateLimit(15, 60_000), (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const user = readDb().users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signAuthToken({
      sub: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    });

    return res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        rewardPoints: user.rewardPoints,
        loyaltyTier: user.loyaltyTier,
        referralCode: user.referralCode,
      },
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    if (req.authUser?.role === 'ADMIN') {
      return res.json({
        user: {
          id: req.authUser.sub,
          email: req.authUser.email,
          name: req.authUser.name,
          role: 'ADMIN',
        },
      });
    }

    const db = readDb();
    const user = db.users.find((u) => u.id === req.authUser?.sub);
    if (!user) return res.status(404).json({ error: 'Account not found' });

    const addresses = db.addresses.filter((a) => a.userId === user.id);
    const orders = db.orders
      .filter((o) => o.userId === user.id)
      .map((o) => ({
        ...o,
        items: db.orderItems.filter((oi) => oi.orderId === o.id),
      }));
    const rewardHistory = db.rewardTransactions.filter((t) => t.userId === user.id).reverse();
    const wishlistProductIds = db.wishlists.filter((w) => w.userId === user.id).map((w) => w.productId);

    return res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        rewardPoints: user.rewardPoints,
        loyaltyTier: user.loyaltyTier,
        referralCode: user.referralCode,
      },
      addresses,
      orders,
      rewardHistory,
      wishlistProductIds,
    });
  });

  // --- CUSTOM CAKE SERVER-VALIDATED PRICING ---
  app.post('/api/custom-cakes/quote', (req, res) => {
    const sizeKg = req.body?.sizeKg as CustomCake['sizeKg'];
    const flavour = typeof req.body?.flavour === 'string' ? req.body.flavour : '';
    const frosting = typeof req.body?.frosting === 'string' ? req.body.frosting : '';
    const toppings = Array.isArray(req.body?.toppings)
      ? req.body.toppings.filter((t: unknown): t is string => typeof t === 'string').slice(0, 5)
      : [];
    const occasion = typeof req.body?.occasion === 'string' ? req.body.occasion.trim().slice(0, 60) : 'Celebration';
    const messageOnCake = typeof req.body?.messageOnCake === 'string' ? req.body.messageOnCake.trim().slice(0, 48) : '';
    const isEggless = Boolean(req.body?.isEggless);

    if (!CAKE_SIZE_PRICE[sizeKg] || !CAKE_FLAVOUR_SURCHARGE[flavour] || !CAKE_FROSTING_SURCHARGE[frosting]) {
      return res.status(400).json({ error: 'Invalid cake size, flavour, or frosting selection.' });
    }

    const calculatedPriceInr = computeCustomCakePrice({ sizeKg, flavour, frosting, toppings, isEggless });

    const saved = mutateDb((db) => {
      const cake: CustomCake = {
        id: `cake_${crypto.randomUUID().slice(0, 8)}`,
        sizeKg,
        flavour,
        frosting,
        toppings,
        occasion,
        messageOnCake,
        isEggless,
        calculatedPriceInr,
        createdAt: new Date().toISOString(),
      };
      db.customCakes.push(cake);
      return cake;
    });

    return res.json({ customCake: saved });
  });

  // --- COUPON VALIDATION ---
  app.post('/api/coupons/validate', (req, res) => {
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const subtotalInr = Number(req.body?.subtotalInr || 0);
    if (!code) return res.status(400).json({ error: 'Enter a coupon code.' });

    const coupon = readDb().coupons.find((c) => c.code === code && c.isActive);
    if (!coupon) return res.status(404).json({ error: 'Coupon code not recognized or expired.' });
    if (subtotalInr < coupon.minOrderInr) {
      return res.status(400).json({ error: `Minimum order of ₹${coupon.minOrderInr} required for ${coupon.code}.` });
    }

    let discountInr =
      coupon.discountType === 'PERCENT'
        ? Math.round((subtotalInr * coupon.discountValue) / 100)
        : coupon.discountValue;
    if (coupon.maxDiscountInr) {
      discountInr = Math.min(discountInr, coupon.maxDiscountInr);
    }

    return res.json({ coupon, discountInr });
  });

  // --- MINI-GAMES & SERVER-VALIDATED REWARD CLAIMS ---
  app.post('/api/games/claim', requireAuth, rateLimit(15, 60_000), (req: AuthedRequest, res) => {
    const gameType = req.body?.gameType as GameType;
    const rawScore = Number(req.body?.score || 0);
    const validGames: GameType[] = [
      'CAKE_DECORATING',
      'CATCH_CUPCAKES',
      'MEMORY_MATCH',
      'GUESS_CAKE',
      'DAILY_SPIN',
    ];
    if (!validGames.includes(gameType) || !Number.isFinite(rawScore) || rawScore < 0) {
      return res.status(400).json({ error: 'Invalid game submission.' });
    }

    const today = new Date().toISOString().slice(0, 10);
    const userId = req.authUser!.sub;

    const outcome = mutateDb((db) => {
      const user = db.users.find((u) => u.id === userId);
      if (!user) return { error: 'Customer account required to earn rewards.', status: 403 as const };

      // Prevent duplicate daily claims per game type
      const alreadyPlayedToday = db.gameSessions.find(
        (g) => g.userId === userId && g.gameType === gameType && g.playDate === today
      );
      if (alreadyPlayedToday) {
        return {
          error: 'Daily reward already claimed for this game today. Come back tomorrow!',
          status: 409 as const,
        };
      }

      // Server-capped reward points calculation
      const cappedScore = Math.min(1000, Math.round(rawScore));
      const pointsAwarded =
        gameType === 'DAILY_SPIN'
          ? [15, 25, 35, 50, 75][cappedScore % 5]
          : Math.max(10, Math.min(60, Math.round(cappedScore / 15) + 10));

      const session = {
        id: `gm_${crypto.randomUUID().slice(0, 8)}`,
        userId,
        gameType,
        score: cappedScore,
        pointsAwarded,
        playDate: today,
        createdAt: new Date().toISOString(),
      };
      db.gameSessions.push(session);

      user.rewardPoints += pointsAwarded;
      if (user.rewardPoints >= 1500) user.loyaltyTier = 'Golden Ganache';
      else if (user.rewardPoints >= 500) user.loyaltyTier = 'Caramel Reserve';

      db.rewardTransactions.push({
        id: `rtx_${crypto.randomUUID().slice(0, 8)}`,
        userId,
        type: 'EARN_GAME',
        pointsDelta: pointsAwarded,
        description: `Earned ${pointsAwarded} pts in ${gameType.replace(/_/g, ' ')}`,
        referenceId: session.id,
        createdAt: new Date().toISOString(),
      });

      return {
        session,
        rewardPoints: user.rewardPoints,
        loyaltyTier: user.loyaltyTier,
      };
    });

    if ('error' in outcome && outcome.status) {
      return res.status(outcome.status).json({ error: outcome.error });
    }
    return res.json(outcome);
  });

  // --- WISHLIST & REVIEWS (AUTHENTICATED CUSTOMERS) ---
  app.post('/api/wishlist/toggle', requireAuth, (req: AuthedRequest, res) => {
    const productId = typeof req.body?.productId === 'string' ? req.body.productId : '';
    const userId = req.authUser!.sub;
    const result = mutateDb((db) => {
      const idx = db.wishlists.findIndex((w) => w.userId === userId && w.productId === productId);
      if (idx >= 0) {
        db.wishlists.splice(idx, 1);
        return { saved: false };
      }
      db.wishlists.push({
        id: `wl_${crypto.randomUUID().slice(0, 8)}`,
        userId,
        productId,
        createdAt: new Date().toISOString(),
      });
      return { saved: true };
    });
    res.json(result);
  });

  // --- CHECKOUT & ORDER CREATION (SERVER-VALIDATED PRICES & INVENTORY) ---
  app.post('/api/orders/checkout', requireAuth, (req: AuthedRequest, res) => {
    const itemsInput = Array.isArray(req.body?.items) ? req.body.items : [];
    const fulfillmentType: 'DELIVERY' | 'PICKUP' = req.body?.fulfillmentType === 'PICKUP' ? 'PICKUP' : 'DELIVERY';
    const addressSnapshot = typeof req.body?.addressSnapshot === 'string' ? req.body.addressSnapshot.trim() : '';
    const orderNotes = typeof req.body?.orderNotes === 'string' ? req.body.orderNotes.trim().slice(0, 240) : '';
    const couponCode = typeof req.body?.couponCode === 'string' ? req.body.couponCode.trim().toUpperCase() : '';
    const customerPhone = typeof req.body?.customerPhone === 'string' ? req.body.customerPhone.trim() : '';

    if (itemsInput.length === 0) {
      return res.status(400).json({ error: 'Your bag is empty.' });
    }
    if (fulfillmentType === 'DELIVERY' && addressSnapshot.length < 8) {
      return res.status(400).json({ error: 'Please provide a complete Kolkata delivery address.' });
    }

    const result = mutateDb((db) => {
      const user = db.users.find((u) => u.id === req.authUser!.sub);
      const verifiedLines: {
        productId?: string;
        variantId?: string;
        customCakeId?: string;
        title: string;
        variantLabel: string;
        unitPriceInr: number;
        quantity: number;
      }[] = [];

      let subtotalInr = 0;

      for (const rawLine of itemsInput) {
        const qty = Math.max(1, Math.min(20, Number(rawLine?.quantity || 1)));
        if (rawLine?.customCakeId) {
          const custom = db.customCakes.find((c) => c.id === rawLine.customCakeId);
          if (!custom) return { error: 'Custom cake quote not found.', status: 400 as const };
          subtotalInr += custom.calculatedPriceInr * qty;
          verifiedLines.push({
            customCakeId: custom.id,
            title: `Custom ${custom.sizeKg}kg ${custom.flavour}`,
            variantLabel: `${custom.frosting} · ${custom.isEggless ? 'Eggless' : 'Classic'}`,
            unitPriceInr: custom.calculatedPriceInr,
            quantity: qty,
          });
        } else {
          const variant = db.variants.find((v) => v.id === rawLine?.variantId);
          const product = variant ? db.products.find((p) => p.id === variant.productId) : undefined;
          if (!variant || !product) {
            return { error: 'One or more selected bakery items could not be verified.', status: 400 as const };
          }
          if (variant.stockQty < qty) {
            return {
              error: `Insufficient fresh stock for ${product.name} (${variant.label}). Available: ${variant.stockQty}.`,
              status: 409 as const,
            };
          }
          subtotalInr += variant.priceInr * qty;
          verifiedLines.push({
            productId: product.id,
            variantId: variant.id,
            title: product.name,
            variantLabel: variant.label,
            unitPriceInr: variant.priceInr,
            quantity: qty,
          });
        }
      }

      let discountInr = 0;
      if (couponCode) {
        const coupon = db.coupons.find((c) => c.code === couponCode && c.isActive);
        if (coupon && subtotalInr >= coupon.minOrderInr) {
          discountInr =
            coupon.discountType === 'PERCENT'
              ? Math.round((subtotalInr * coupon.discountValue) / 100)
              : coupon.discountValue;
          if (coupon.maxDiscountInr) discountInr = Math.min(discountInr, coupon.maxDiscountInr);
        }
      }

      const deliveryFeeInr = fulfillmentType === 'PICKUP' || subtotalInr >= 1000 ? 0 : 60;
      const totalInr = Math.max(0, subtotalInr - discountInr + deliveryFeeInr);
      const orderId = `ord_${crypto.randomUUID().slice(0, 8)}`;
      const orderNumber = `BRW-${Math.floor(100000 + Math.random() * 900000)}`;
      const razorpayOrderId = `order_rzp_${crypto.randomUUID().slice(0, 10)}`;

      const order = {
        id: orderId,
        orderNumber,
        userId: req.authUser!.sub,
        customerName: user?.name || req.authUser!.name,
        customerEmail: user?.email || req.authUser!.email,
        customerPhone: customerPhone || user?.phone || '',
        fulfillmentType,
        addressSnapshot: fulfillmentType === 'PICKUP' ? 'Pickup · Kumud Ghoshal Road, Ariadaha, Kolkata' : addressSnapshot,
        orderNotes,
        couponCode: discountInr > 0 ? couponCode : undefined,
        subtotalInr,
        discountInr,
        deliveryFeeInr,
        totalInr,
        status: 'PENDING_PAYMENT' as const,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      db.orders.push(order);

      for (const line of verifiedLines) {
        db.orderItems.push({
          id: `oi_${crypto.randomUUID().slice(0, 8)}`,
          orderId,
          ...line,
          lineTotalInr: line.unitPriceInr * line.quantity,
        });
      }

      const payment = {
        id: `pay_${crypto.randomUUID().slice(0, 8)}`,
        orderId,
        provider: 'RAZORPAY' as const,
        razorpayOrderId,
        amountPaise: totalInr * 100,
        currency: 'INR' as const,
        status: 'CREATED' as const,
        createdAt: new Date().toISOString(),
      };
      db.payments.push(payment);

      return {
        order,
        payment,
        razorpayConfigured: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        razorpayKeyId: process.env.RAZORPAY_KEY_ID || null,
      };
    });

    if ('error' in result && result.status) {
      return res.status(result.status).json({ error: result.error });
    }
    return res.status(201).json(result);
  });

  // Verify Razorpay signature when configured (never fakes payment success when credentials are missing)
  app.post('/api/payments/razorpay/verify', requireAuth, (req: AuthedRequest, res) => {
    const razorpaySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!razorpaySecret) {
      return res.status(503).json({
        error:
          'Razorpay payment gateway keys are not configured on the server yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings → Secrets to verify live INR payments.',
      });
    }

    const razorpayOrderId = typeof req.body?.razorpayOrderId === 'string' ? req.body.razorpayOrderId : '';
    const razorpayPaymentId = typeof req.body?.razorpayPaymentId === 'string' ? req.body.razorpayPaymentId : '';
    const razorpaySignature = typeof req.body?.razorpaySignature === 'string' ? req.body.razorpaySignature : '';

    const expectedSig = crypto
      .createHmac('sha256', razorpaySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    const a = Buffer.from(razorpaySignature);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(400).json({ error: 'Invalid Razorpay payment signature.' });
    }

    const outcome = mutateDb((db) => {
      const payment = db.payments.find((p) => p.razorpayOrderId === razorpayOrderId);
      if (!payment) return { error: 'Payment record not found.', status: 404 as const };
      if (payment.status === 'VERIFIED') return { error: 'Payment already processed.', status: 409 as const };

      payment.status = 'VERIFIED';
      payment.razorpayPaymentId = razorpayPaymentId;
      payment.razorpaySignature = razorpaySignature;
      payment.verifiedAt = new Date().toISOString();

      const order = db.orders.find((o) => o.id === payment.orderId);
      if (order) {
        order.status = 'CONFIRMED';
        order.updatedAt = new Date().toISOString();
        const items = db.orderItems.filter((oi) => oi.orderId === order.id);
        for (const item of items) {
          if (item.variantId) {
            const v = db.variants.find((vr) => vr.id === item.variantId);
            if (v) v.stockQty = Math.max(0, v.stockQty - item.quantity);
          }
        }
        const user = db.users.find((u) => u.id === order.userId);
        if (user) {
          const earned = Math.floor(order.totalInr / 20);
          user.rewardPoints += earned;
          db.rewardTransactions.push({
            id: `rtx_${crypto.randomUUID().slice(0, 8)}`,
            userId: user.id,
            type: 'EARN_PURCHASE',
            pointsDelta: earned,
            description: `Points earned on Order ${order.orderNumber}`,
            referenceId: order.id,
            createdAt: new Date().toISOString(),
          });
        }
      }

      return { verified: true, order };
    });

    if ('error' in outcome && outcome.status) return res.status(outcome.status).json({ error: outcome.error });
    return res.json(outcome);
  });

  // --- ADMIN & PRODUCT LAB R&D PROTECTED ROUTES ---
  app.get('/api/admin/overview', requireAdmin, (_req, res) => {
    const db = readDb();
    const totalRevenueInr = db.orders
      .filter((o) => o.status !== 'CANCELLED' && o.status !== 'PENDING_PAYMENT')
      .reduce((sum, o) => sum + o.totalInr, 0);

    return res.json({
      stats: {
        totalProducts: db.products.length,
        totalVariants: db.variants.length,
        lowStockCount: db.variants.filter((v) => v.stockQty <= 10).length,
        totalOrders: db.orders.length,
        totalCustomers: db.users.length,
        totalRevenueInr,
        activeIdeas: db.productIdeas.length,
        activeRecipes: db.recipes.length,
      },
      products: db.products.map((p) => ({
        ...p,
        labels: resolveProductLabels(
          p,
          db.variants.some((v) => v.productId === p.id && v.isEggless)
        ),
      })),
      variants: db.variants,
      categories: db.categories,
      nutrition: db.nutrition,
      orders: db.orders.map((o) => ({
        ...o,
        items: db.orderItems.filter((oi) => oi.orderId === o.id),
      })),
      coupons: db.coupons,
      customers: db.users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        rewardPoints: u.rewardPoints,
        loyaltyTier: u.loyaltyTier,
        createdAt: u.createdAt,
      })),
      gameSessions: db.gameSessions,
      productLab: {
        ideas: db.productIdeas,
        competitors: db.competitors,
        recipes: db.recipes,
        recipeVersions: [...db.recipeVersions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        ingredients: db.ingredients,
        suppliers: db.suppliers,
        batchCostings: db.batchCostings,
        prototypes: db.prototypes,
        sensoryFeedback: db.sensoryFeedback,
        packagingConcepts: db.packagingConcepts,
        customerSurveys: db.customerSurveys,
      },
    });
  });

  app.post('/api/admin/rd/ideas', requireAdmin, (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const categoryName = typeof req.body?.categoryName === 'string' ? req.body.categoryName.trim() : 'Cakes';
    const targetSegment = typeof req.body?.targetSegment === 'string' ? req.body.targetSegment.trim() : '';
    const rationale = typeof req.body?.rationale === 'string' ? req.body.rationale.trim() : '';
    const estimatedPriceInr = Number(req.body?.estimatedPriceInr || 0);
    const evidenceType = ['VERIFIED_FINDING', 'ESTIMATE', 'HYPOTHESIS'].includes(req.body?.evidenceType)
      ? req.body.evidenceType
      : 'HYPOTHESIS';

    if (title.length < 3 || rationale.length < 5 || !Number.isFinite(estimatedPriceInr) || estimatedPriceInr <= 0) {
      return res.status(400).json({ error: 'Provide a valid idea title, rationale, and estimated INR price.' });
    }

    const created = mutateDb((db) => {
      const idea = {
        id: `idea_${crypto.randomUUID().slice(0, 8)}`,
        title,
        categoryName,
        targetSegment: targetSegment || 'Kolkata urban bakery buyers',
        evidenceType,
        rationale,
        stage: 'IDEATION' as const,
        estimatedPriceInr: Math.round(estimatedPriceInr),
        ownerName: 'Brownings R&D Lab',
        updatedAt: new Date().toISOString(),
      };
      db.productIdeas.unshift(idea);
      return idea;
    });

    res.status(201).json({ idea: created });
  });

  app.get('/api/admin/rd/recipes/:id/versions', requireAdmin, (req, res) => {
    const recipeId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const db = readDb();
    const recipe = db.recipes.find((r) => r.id === recipeId);
    if (!recipe) {
      return res.status(404).json({ error: 'Recipe not found.' });
    }

    const recipeVersions = db.recipeVersions
      .filter((v) => v.recipeId === recipe.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    return res.json({
      recipe,
      recipeVersions,
      ingredients: db.ingredients,
    });
  });

  app.post('/api/admin/rd/recipes/:id/versions', requireAdmin, (req: AuthedRequest, res) => {
    const recipeId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const changelog = typeof req.body?.changelog === 'string' ? req.body.changelog.trim().slice(0, 400) : '';
    const requestedVersion =
      typeof req.body?.versionNumber === 'string' ? req.body.versionNumber.trim().slice(0, 24) : '';
    const yieldUnits = Number(req.body?.yieldUnits);
    const yieldWeightGrams = Number(req.body?.yieldWeightGrams);
    const bakeTempCelsius = Number(req.body?.bakeTempCelsius);
    const bakeMinutes = Number(req.body?.bakeMinutes);
    const statusInput = req.body?.status;
    const rawLines: unknown[] = Array.isArray(req.body?.ingredientLines) ? req.body.ingredientLines : [];

    if (changelog.length < 3) {
      return res.status(400).json({ error: 'Please provide snapshot notes (at least 3 characters).' });
    }
    if (
      !Number.isFinite(yieldUnits) ||
      yieldUnits <= 0 ||
      !Number.isFinite(yieldWeightGrams) ||
      yieldWeightGrams <= 0 ||
      !Number.isFinite(bakeTempCelsius) ||
      bakeTempCelsius < 50 ||
      bakeTempCelsius > 320 ||
      !Number.isFinite(bakeMinutes) ||
      bakeMinutes <= 0
    ) {
      return res.status(400).json({ error: 'Provide valid yield, weight, temperature, and bake duration.' });
    }

    const ingredientLines = rawLines
      .filter(
        (line: unknown): line is { ingredientId: string; quantity: number } =>
          typeof line === 'object' &&
          line !== null &&
          typeof (line as { ingredientId?: unknown }).ingredientId === 'string' &&
          (line as { ingredientId: string }).ingredientId.trim().length > 0 &&
          Number.isFinite(Number((line as { quantity?: unknown }).quantity)) &&
          Number((line as { quantity?: unknown }).quantity) >= 0
      )
      .map((line: { ingredientId: string; quantity: number }) => ({
        ingredientId: line.ingredientId.trim(),
        quantity: Math.round(Number(line.quantity) * 100) / 100,
      }))
      .slice(0, 40);

    if (ingredientLines.length === 0) {
      return res.status(400).json({ error: 'Include at least one ingredient quantity in the snapshot.' });
    }

    const outcome = mutateDb((db) => {
      const recipe = db.recipes.find((r) => r.id === recipeId);
      if (!recipe) return { error: 'Recipe not found.', status: 404 as const };

      const existingVersions = db.recipeVersions.filter((v) => v.recipeId === recipe.id);
      let versionNumber = requestedVersion;
      if (!versionNumber) {
        const match = recipe.currentVersion.match(/^v?(\d+)\.(\d+)$/i);
        if (match) {
          versionNumber = `v${match[1]}.${Number(match[2]) + 1}`;
        } else {
          versionNumber = `v1.${existingVersions.length + 1}`;
        }
      }

      if (['DRAFT', 'TESTING', 'APPROVED'].includes(statusInput)) {
        recipe.status = statusInput;
      }
      recipe.currentVersion = versionNumber;

      const snapshot = {
        id: `rv_${crypto.randomUUID().slice(0, 8)}`,
        recipeId: recipe.id,
        versionNumber,
        changelog,
        yieldUnits: Math.round(yieldUnits * 10) / 10,
        yieldWeightGrams: Math.round(yieldWeightGrams),
        bakeTempCelsius: Math.round(bakeTempCelsius),
        bakeMinutes: Math.round(bakeMinutes),
        ingredientLines,
        approvedBy: req.authUser?.name || 'Brownings R&D Admin',
        createdAt: new Date().toISOString(),
      };

      db.recipeVersions.unshift(snapshot);
      const recipeVersions = db.recipeVersions
        .filter((v) => v.recipeId === recipe.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      return { snapshot, recipe, recipeVersions };
    });

    if ('error' in outcome && outcome.status) {
      return res.status(outcome.status).json({ error: outcome.error });
    }
    return res.status(201).json(outcome);
  });

  app.post('/api/admin/rd/recipes/:id/restore', requireAdmin, (req: AuthedRequest, res) => {
    const recipeId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const versionId = typeof req.body?.versionId === 'string' ? req.body.versionId.trim() : '';
    const restoreNote =
      typeof req.body?.restoreNote === 'string' ? req.body.restoreNote.trim().slice(0, 240) : '';

    if (!versionId) {
      return res.status(400).json({ error: 'Target version ID is required.' });
    }

    const outcome = mutateDb((db) => {
      const recipe = db.recipes.find((r) => r.id === recipeId);
      if (!recipe) return { error: 'Recipe not found.', status: 404 as const };

      const targetVersion = db.recipeVersions.find(
        (v) => v.id === versionId && v.recipeId === recipe.id
      );
      if (!targetVersion) {
        return { error: 'Selected recipe version not found.', status: 404 as const };
      }

      const previousVersion = recipe.currentVersion;
      recipe.currentVersion = targetVersion.versionNumber;
      recipe.lastRestoredAt = new Date().toISOString();
      recipe.lastRestoreNote =
        restoreNote || `Restored ${targetVersion.versionNumber} (previously ${previousVersion}) by ${req.authUser?.name || 'Admin'}`;

      return {
        recipe,
        restoredVersion: targetVersion,
      };
    });

    if ('error' in outcome && outcome.status) {
      return res.status(outcome.status).json({ error: outcome.error });
    }
    return res.json(outcome);
  });

  app.patch('/api/admin/variants/:id/stock', requireAdmin, (req, res) => {
    const stockQty = Number(req.body?.stockQty);
    if (!Number.isInteger(stockQty) || stockQty < 0 || stockQty > 1000) {
      return res.status(400).json({ error: 'Stock quantity must be an integer between 0 and 1000.' });
    }

    const updated = mutateDb((db) => {
      const variant = db.variants.find((v) => v.id === req.params.id);
      if (!variant) return null;
      variant.stockQty = stockQty;
      return variant;
    });
    if (!updated) return res.status(404).json({ error: 'Variant not found.' });
    return res.json({ variant: updated });
  });

  app.patch('/api/admin/products/:id/labels', requireAdmin, (req, res) => {
    const productId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const rawLabels = req.body?.labels;
    if (!Array.isArray(rawLabels)) {
      return res.status(400).json({ error: 'Labels must be provided as an array.' });
    }

    const sanitizedLabels: ProductLabelKey[] = Array.from(
      new Set(
        rawLabels.filter(
          (item): item is ProductLabelKey =>
            typeof item === 'string' && VALID_PRODUCT_LABELS.includes(item as ProductLabelKey)
        )
      )
    );

    const updated = mutateDb((db) => {
      const product = db.products.find((p) => p.id === productId);
      if (!product) return null;
      product.labels = sanitizedLabels;
      product.isBestseller = sanitizedLabels.includes('BEST_SELLER');
      const existingDietary = new Set<DietaryTagKey>(
        Array.isArray(product.dietaryTags) ? product.dietaryTags : []
      );
      if (sanitizedLabels.includes('EGGLESS')) existingDietary.add('EGGLESS');
      if (sanitizedLabels.includes('GLUTEN_FREE')) existingDietary.add('GLUTEN_FREE');
      else existingDietary.delete('GLUTEN_FREE');
      product.dietaryTags = Array.from(existingDietary);
      return {
        ...product,
        labels: sanitizedLabels,
        dietaryTags: product.dietaryTags,
      };
    });

    if (!updated) return res.status(404).json({ error: 'Product not found.' });
    return res.json({ product: updated });
  });

  app.post('/api/admin/rd/surveys', (req, res) => {
    const respondentName = typeof req.body?.respondentName === 'string' ? req.body.respondentName.trim() : '';
    const locality = typeof req.body?.locality === 'string' ? req.body.locality.trim() : 'Kolkata';
    const preferredCategory = typeof req.body?.preferredCategory === 'string' ? req.body.preferredCategory.trim() : 'Cakes';
    const preferredFlavour = typeof req.body?.preferredFlavour === 'string' ? req.body.preferredFlavour.trim() : '';
    const ratingOutOf5 = Math.max(1, Math.min(5, Number(req.body?.ratingOutOf5 || 5)));
    const feedbackText = typeof req.body?.feedbackText === 'string' ? req.body.feedbackText.trim() : '';

    if (respondentName.length < 2 || feedbackText.length < 5) {
      return res.status(400).json({ error: 'Please include your name and feedback.' });
    }

    const survey = mutateDb((db) => {
      const record = {
        id: `surv_${crypto.randomUUID().slice(0, 8)}`,
        respondentName,
        locality,
        preferredCategory,
        preferredFlavour: preferredFlavour || 'Belgian Dark Chocolate',
        priceSensitivityBand: '400_TO_800' as const,
        purchaseFrequency: 'BIWEEKLY' as const,
        ratingOutOf5,
        feedbackText,
        createdAt: new Date().toISOString(),
      };
      db.customerSurveys.unshift(record);
      return record;
    });

    res.status(201).json({ survey });
  });

  // --- NEWSLETTER SUBSCRIPTION ---
  app.post('/api/newsletter/subscribe', rateLimit(10, 60_000), (req, res) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    if (!rawEmail || rawEmail.length > 254 || !emailPattern.test(rawEmail)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const outcome = mutateDb((db) => {
      if (!Array.isArray(db.newsletterSubscribers)) {
        db.newsletterSubscribers = [];
      }
      const existing = db.newsletterSubscribers.find((s) => s.email === rawEmail);
      if (existing) {
        return { alreadySubscribed: true, email: existing.email };
      }
      const subscriber = {
        id: `nws_${crypto.randomUUID().slice(0, 8)}`,
        email: rawEmail,
        source: 'FOOTER' as const,
        subscribedAt: new Date().toISOString(),
      };
      db.newsletterSubscribers.push(subscriber);
      return { alreadySubscribed: false, email: subscriber.email };
    });

    return res.status(outcome.alreadySubscribed ? 200 : 201).json({
      alreadySubscribed: outcome.alreadySubscribed,
      email: outcome.email,
      message: outcome.alreadySubscribed
        ? 'You are already subscribed to the Ariadaha Oven Dispatch.'
        : 'Welcome to the Ariadaha Oven Dispatch. Fresh seasonal drops will arrive in your inbox.',
    });
  });

  // --- VITE / STATIC SERVING ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Brownings server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
