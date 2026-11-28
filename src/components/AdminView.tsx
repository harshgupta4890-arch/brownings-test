import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Beaker, Calculator, Check, ClipboardList, Lock, LogOut, PackageCheck, Plus, Scale, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AuthUser, ProductLabelKey } from '../types';
import { AdminAuthSkeleton, AdminOverviewSkeleton, InlineShimmerBar } from './Skeletons';
import { AdminProductTable } from './AdminProductTable';
import { LoadingWrapper } from './LoadingWrapper';
import { ALL_PRODUCT_LABELS, PRODUCT_LABEL_META } from './ProductLabels';
import { LabIngredient, LabRecipeVersion, RecipeBatchScaler } from './RecipeBatchScaler';
import { AdminRecipeVersionControl, VersionedRecipe } from './AdminRecipeVersionControl';

interface AdminViewProps {
  authUser: AuthUser | null;
  authToken: string | null;
  onAuthSuccess: (token: string, user: AuthUser) => void;
  onLogout: () => void;
  onCatalogMutated: () => void;
}

interface AdminStatus {
  configuredViaEnv: boolean;
  claimedInDb: boolean;
  needsFirstRunSetup: boolean;
}

interface AdminOverviewData {
  stats: {
    totalProducts: number;
    totalVariants: number;
    lowStockCount: number;
    totalOrders: number;
    totalCustomers: number;
    totalRevenueInr: number;
    activeIdeas: number;
    activeRecipes: number;
  };
  products: { id: string; name: string; labels: ProductLabelKey[] }[];
  variants: { id: string; productId: string; label: string; priceInr: number; stockQty: number; sku: string }[];
  orders: { id: string; orderNumber: string; customerName: string; totalInr: number; status: string; createdAt: string }[];
  customers: { id: string; name: string; email: string; rewardPoints: number; loyaltyTier: string }[];
  productLab: {
    ideas: {
      id: string;
      title: string;
      categoryName: string;
      targetSegment: string;
      evidenceType: string;
      rationale: string;
      stage: string;
      estimatedPriceInr: number;
    }[];
    competitors: {
      id: string;
      competitorName: string;
      cityPresence: string;
      benchmarkItem: string;
      priceInr: number;
      weightGrams: number;
      gapOpportunity: string;
      evidenceBasis: string;
    }[];
    recipes: VersionedRecipe[];
    recipeVersions: LabRecipeVersion[];
    ingredients: LabIngredient[];
    suppliers: {
      id: string;
      name: string;
      city: string;
      specialty: string;
      fssaiLicenseNo: string;
      leadTimeDays: number;
    }[];
    batchCostings: {
      id: string;
      recipeTitle: string;
      batchYieldUnits: number;
      unitCostInr: number;
      targetSellingPriceInr: number;
      contributionMarginInr: number;
      grossMarginPercent: number;
    }[];
    packagingConcepts: {
      id: string;
      name: string;
      format: string;
      materialSpec: string;
      unitCostInr: number;
      moistureBarrierNote: string;
    }[];
    customerSurveys: {
      id: string;
      respondentName: string;
      locality: string;
      preferredCategory: string;
      ratingOutOf5: number;
      feedbackText: string;
    }[];
  };
}

export function AdminView({
  authUser,
  authToken,
  onAuthSuccess,
  onLogout,
  onCatalogMutated,
}: AdminViewProps) {
  const [adminStatus, setAdminStatus] = useState<AdminStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [email, setEmail] = useState('admin@brownings.in');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [savingVariantId, setSavingVariantId] = useState<string | null>(null);
  const [savingLabelProductId, setSavingLabelProductId] = useState<string | null>(null);
  const [tab, setTab] = useState<'store' | 'ideas' | 'costing' | 'scaler' | 'safety'>('store');
  const [stockDrafts, setStockDrafts] = useState<Record<string, number>>({});
  const [saveNote, setSaveNote] = useState('');

  // New R&D Idea form
  const [ideaTitle, setIdeaTitle] = useState('');
  const [ideaCategory, setIdeaCategory] = useState('Dessert Jars');
  const [ideaPrice, setIdeaPrice] = useState('340');
  const [ideaEvidence, setIdeaEvidence] = useState<'HYPOTHESIS' | 'ESTIMATE' | 'VERIFIED_FINDING'>('HYPOTHESIS');
  const [ideaRationale, setIdeaRationale] = useState('');

  // Interactive Batch Costing Calculator
  const [calcYield, setCalcYield] = useState(10);
  const [calcIngCost, setCalcIngCost] = useState(1450);
  const [calcPkgCost, setCalcPkgCost] = useState(320);
  const [calcLabourCost, setCalcLabourCost] = useState(450);
  const [calcWastagePct, setCalcWastagePct] = useState(4);
  const [calcOverhead, setCalcOverhead] = useState(250);
  const [calcSellingPrice, setCalcSellingPrice] = useState(420);

  useEffect(() => {
    setStatusLoading(true);
    apiFetch<AdminStatus>('/api/auth/admin/status')
      .then(setAdminStatus)
      .catch(() => {})
      .finally(() => setStatusLoading(false));
  }, []);

  const fetchOverview = useCallback(async () => {
    if (!authToken || authUser?.role !== 'ADMIN') return;
    setOverviewLoading(true);
    try {
      const data = await apiFetch<AdminOverviewData>('/api/admin/overview', {}, authToken);
      setOverview(data);
      const drafts: Record<string, number> = {};
      data.variants.forEach((v) => {
        drafts[v.id] = v.stockQty;
      });
      setStockDrafts(drafts);
    } catch {
      // handled gracefully
    } finally {
      setOverviewLoading(false);
    }
  }, [authToken, authUser]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  async function handleAdminAuth(e: React.FormEvent) {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      const endpoint = adminStatus?.needsFirstRunSetup ? '/api/auth/admin/claim' : '/api/auth/admin/login';
      const res = await apiFetch<{ token: string; user: AuthUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      onAuthSuccess(res.token, res.user);
      setPassword('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Admin authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSaveStock(variantId: string) {
    if (!authToken) return;
    setSaveNote('');
    setSavingVariantId(variantId);
    try {
      await apiFetch(
        `/api/admin/variants/${variantId}/stock`,
        {
          method: 'PATCH',
          body: JSON.stringify({ stockQty: Number(stockDrafts[variantId] ?? 0) }),
        },
        authToken
      );
      setSaveNote('Inventory stock updated on server.');
      onCatalogMutated();
      await fetchOverview();
    } catch (err) {
      setSaveNote(err instanceof Error ? err.message : 'Failed to update stock.');
    } finally {
      setSavingVariantId(null);
    }
  }

  async function handleToggleProductLabel(productId: string, labelKey: ProductLabelKey) {
    if (!authToken || !overview) return;
    const target = overview.products.find((p) => p.id === productId);
    if (!target) return;

    const currentLabels = target.labels || [];
    const nextLabels = currentLabels.includes(labelKey)
      ? currentLabels.filter((item) => item !== labelKey)
      : [...currentLabels, labelKey];

    setSaveNote('');
    setSavingLabelProductId(productId);
    try {
      const res = await apiFetch<{ product: { id: string; labels: ProductLabelKey[] } }>(
        `/api/admin/products/${encodeURIComponent(productId)}/labels`,
        {
          method: 'PATCH',
          body: JSON.stringify({ labels: nextLabels }),
        },
        authToken
      );
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              products: prev.products.map((p) =>
                p.id === productId ? { ...p, labels: res.product.labels } : p
              ),
            }
          : prev
      );
      setSaveNote(`Updated labels for ${target.name}.`);
      onCatalogMutated();
    } catch (err) {
      setSaveNote(err instanceof Error ? err.message : 'Failed to update product labels.');
    } finally {
      setSavingLabelProductId(null);
    }
  }

  async function handleCreateIdea(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) return;
    try {
      const res = await apiFetch<{ idea: AdminOverviewData['productLab']['ideas'][number] }>(
        '/api/admin/rd/ideas',
        {
          method: 'POST',
          body: JSON.stringify({
            title: ideaTitle,
            categoryName: ideaCategory,
            estimatedPriceInr: Number(ideaPrice),
            evidenceType: ideaEvidence,
            rationale: ideaRationale,
          }),
        },
        authToken
      );
      setOverview((prev) =>
        prev
          ? {
              ...prev,
              productLab: {
                ...prev.productLab,
                ideas: [res.idea, ...prev.productLab.ideas],
              },
            }
          : prev
      );
      setIdeaTitle('');
      setIdeaRationale('');
    } catch (err) {
      setSaveNote(err instanceof Error ? err.message : 'Could not add product idea.');
    }
  }

  if (!authUser || authUser.role !== 'ADMIN') {
    if (statusLoading) {
      return <AdminAuthSkeleton />;
    }
    const isClaim = adminStatus?.needsFirstRunSetup ?? false;
    return (
      <main className="max-w-lg mx-auto px-4 sm:px-6 py-16">
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="rounded-2xl border border-sand bg-cream p-7 sm:p-9 space-y-5 shadow-xs"
        >
          <div className="flex items-center gap-2 text-xs font-medium text-caramel">
            <Lock className="w-4 h-4" />
            <span>{isClaim ? 'First-Run Admin Setup' : 'Protected Admin Portal'}</span>
          </div>
          <h1 className="font-display text-3xl font-semibold text-espresso">
            {isClaim ? 'Claim Brownings Admin Access' : 'Brownings Store & Product Lab'}
          </h1>
          <p className="text-xs text-cocoa leading-relaxed">
            {isClaim
              ? 'No ADMIN_PASSCODE secret is set yet. Choose your administrator password below to lock and initialize admin access on the server.'
              : 'Sign in with your administrator credentials to manage bakery inventory, orders, and the Product R&D Lab.'}
          </p>

          <form onSubmit={handleAdminAuth} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="admin-email" className="text-xs font-medium text-espresso">
                Administrator Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-sand bg-cream text-espresso"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="admin-pass" className="text-xs font-medium text-espresso">
                {isClaim ? 'Set Admin Password (min 8 chars)' : 'Admin Password'}
              </label>
              <input
                id="admin-pass"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-sand bg-cream text-espresso"
              />
            </div>

            {authError && <p className="text-xs text-red-700">{authError}</p>}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full py-3 rounded-lg bg-espresso text-cream text-sm font-medium hover:bg-cocoa disabled:opacity-60 cursor-pointer space-y-1.5"
            >
              <span>{authLoading ? 'Authenticating...' : isClaim ? 'Claim & Enter Admin Lab' : 'Sign In to Admin Lab'}</span>
              {authLoading && <InlineShimmerBar className="max-w-[140px] mx-auto" />}
            </button>
          </form>
        </motion.div>
      </main>
    );
  }

  // Costing calculator math
  const baseBatchCost = calcIngCost + calcPkgCost + calcLabourCost + calcOverhead;
  const totalBatchCost = Math.round(baseBatchCost * (1 + calcWastagePct / 100));
  const unitCost = calcYield > 0 ? Math.round(totalBatchCost / calcYield) : 0;
  const unitMargin = calcSellingPrice - unitCost;
  const marginPct = calcSellingPrice > 0 ? ((unitMargin / calcSellingPrice) * 100).toFixed(1) : '0.0';

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-sand pb-6">
        <div>
          <div className="text-xs font-medium text-caramel">Admin Operations & Product R&D Lab</div>
          <h1 className="font-display text-4xl font-semibold text-espresso">Brownings Command Desk</h1>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-sand text-xs font-medium text-espresso hover:bg-beige cursor-pointer self-start"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      <LoadingWrapper
        isLoading={overviewLoading && !overview}
        isSyncing={overviewLoading && Boolean(overview)}
        skeleton={<AdminOverviewSkeleton />}
      >
        {overview && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-xl border border-sand bg-beige/40 p-4">
              <div className="text-xs text-muted-cocoa">Verified Revenue</div>
              <div className="font-mono text-2xl font-semibold text-espresso tabular-nums mt-1">
                ₹{overview.stats.totalRevenueInr}
              </div>
            </div>
            <div className="rounded-xl border border-sand bg-beige/40 p-4">
              <div className="text-xs text-muted-cocoa">Total Orders</div>
              <div className="font-mono text-2xl font-semibold text-espresso tabular-nums mt-1">
                {overview.stats.totalOrders}
              </div>
            </div>
            <div className="rounded-xl border border-sand bg-beige/40 p-4">
              <div className="text-xs text-muted-cocoa">Low Stock Variants</div>
              <div className="font-mono text-2xl font-semibold text-espresso tabular-nums mt-1">
                {overview.stats.lowStockCount}
              </div>
            </div>
            <div className="rounded-xl border border-sand bg-beige/40 p-4">
              <div className="text-xs text-muted-cocoa">Active R&D Ideas</div>
              <div className="font-mono text-2xl font-semibold text-espresso tabular-nums mt-1">
                {overview.stats.activeIdeas}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2" role="tablist">
            {[
              { id: 'store', label: 'Store Inventory & Orders', icon: PackageCheck },
              { id: 'ideas', label: 'R&D Pipeline & Competitors', icon: Beaker },
              { id: 'costing', label: 'Batch Costing & Margins', icon: Calculator },
              { id: 'scaler', label: 'Recipe Batch Scaler', icon: Scale },
              { id: 'safety', label: 'Recipes, Versions & FSSAI', icon: ShieldCheck },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === item.id}
                  onClick={() => setTab(item.id as typeof tab)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                    tab === item.id ? 'bg-espresso text-cream' : 'bg-beige text-cocoa hover:text-espresso'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {saveNote && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
              {saveNote}
            </div>
          )}

          {tab === 'store' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-espresso">Variant Inventory Control</h2>
                <AdminProductTable
                  variants={overview.variants}
                  loading={overviewLoading && !overview}
                  isSyncing={overviewLoading && Boolean(overview)}
                  savingVariantId={savingVariantId}
                  stockDrafts={stockDrafts}
                  onStockDraftChange={(variantId, qty) =>
                    setStockDrafts((prev) => ({ ...prev, [variantId]: qty }))
                  }
                  onSaveStock={handleSaveStock}
                />
              </div>

              <div className="lg:col-span-5 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-espresso">Recent Orders</h2>
                <div className="rounded-xl border border-sand bg-cream divide-y divide-sand/70">
                  {overview.orders.length === 0 ? (
                    <div className="p-5 text-xs text-cocoa">No orders recorded yet.</div>
                  ) : (
                    overview.orders.map((ord) => (
                      <div key={ord.id} className="p-4 text-xs flex justify-between items-center">
                        <div>
                          <div className="font-semibold text-espresso">{ord.orderNumber}</div>
                          <div className="text-muted-cocoa">{ord.customerName} · {ord.status}</div>
                        </div>
                        <span className="font-mono font-semibold text-espresso tabular-nums">₹{ord.totalInr}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="lg:col-span-12 space-y-4 pt-2">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl font-semibold text-espresso">
                      Product Merchandising Labels
                    </h2>
                    <p className="text-xs text-cocoa">
                      Toggle storefront tags for Best Seller, New Arrival, Eggless, and Gluten-Free badges across product cards.
                    </p>
                  </div>
                </div>
                <div className="rounded-xl border border-sand bg-cream divide-y divide-sand/70">
                  {overview.products.map((prod) => {
                    const isSaving = savingLabelProductId === prod.id;
                    const activeLabels = prod.labels || [];
                    return (
                      <div
                        key={prod.id}
                        className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-espresso truncate">{prod.name}</div>
                          <div className="text-[11px] text-muted-cocoa mt-0.5">
                            {activeLabels.length > 0
                              ? activeLabels.map((k) => PRODUCT_LABEL_META[k]?.label).join(' · ')
                              : 'No labels active'}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {ALL_PRODUCT_LABELS.map((labelKey) => {
                            const meta = PRODUCT_LABEL_META[labelKey];
                            const active = activeLabels.includes(labelKey);
                            return (
                              <button
                                key={labelKey}
                                type="button"
                                role="switch"
                                aria-checked={active}
                                disabled={isSaving}
                                onClick={() => handleToggleProductLabel(prod.id, labelKey)}
                                className={`h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-60 ${
                                  active
                                    ? 'border-espresso bg-espresso text-cream'
                                    : 'border-sand bg-cream text-cocoa hover:border-caramel hover:text-espresso'
                                }`}
                              >
                                {active && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                                <span>{meta.label}</span>
                              </button>
                            );
                          })}
                          {isSaving && (
                            <div className="w-12">
                              <InlineShimmerBar />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {tab === 'ideas' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-7 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-espresso">
                  Innovation Pipeline (Evidence-Tagged)
                </h2>
                <div className="space-y-3">
                  {overview.productLab.ideas.map((idea) => (
                    <div key={idea.id} className="rounded-xl border border-sand bg-cream p-5 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs text-muted-cocoa">
                        <span>{idea.categoryName} · {idea.stage} · {idea.evidenceType}</span>
                        <span className="font-mono font-semibold text-espresso tabular-nums">
                          Est. ₹{idea.estimatedPriceInr}
                        </span>
                      </div>
                      <h3 className="font-sans text-sm font-semibold text-espresso">{idea.title}</h3>
                      <p className="text-xs text-cocoa leading-relaxed">{idea.rationale}</p>
                    </div>
                  ))}
                </div>

                <h2 className="font-display text-2xl font-semibold text-espresso pt-4">
                  Kolkata Competitor Benchmarks
                </h2>
                <div className="space-y-3">
                  {overview.productLab.competitors.map((c) => (
                    <div key={c.id} className="rounded-xl border border-sand bg-beige/40 p-4 text-xs space-y-1.5">
                      <div className="flex justify-between font-semibold text-espresso">
                        <span>{c.competitorName}</span>
                        <span className="font-mono tabular-nums">
                          ₹{c.priceInr} / {c.weightGrams}g
                        </span>
                      </div>
                      <div className="text-cocoa">{c.gapOpportunity}</div>
                      <div className="text-[11px] text-muted-cocoa">{c.evidenceBasis}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5">
                <form onSubmit={handleCreateIdea} className="rounded-xl border border-sand bg-beige/50 p-5 space-y-3">
                  <h3 className="font-display text-xl font-semibold text-espresso flex items-center gap-2">
                    <Plus className="w-4 h-4 text-caramel" />
                    <span>Log New Product Concept</span>
                  </h3>
                  <input
                    type="text"
                    required
                    placeholder="Product concept title"
                    value={ideaTitle}
                    onChange={(e) => setIdeaTitle(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-sand bg-cream text-espresso"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={ideaCategory}
                      onChange={(e) => setIdeaCategory(e.target.value)}
                      className="px-3 py-2 text-xs rounded-lg border border-sand bg-cream text-espresso"
                    >
                      <option value="Cakes">Cakes</option>
                      <option value="Brownies">Brownies</option>
                      <option value="Dessert Jars">Dessert Jars</option>
                      <option value="Festival Gift Boxes">Festival Gift Boxes</option>
                    </select>
                    <input
                      type="number"
                      required
                      min={50}
                      placeholder="Target ₹"
                      value={ideaPrice}
                      onChange={(e) => setIdeaPrice(e.target.value)}
                      className="px-3 py-2 text-xs rounded-lg border border-sand bg-cream text-espresso font-mono"
                    />
                  </div>
                  <select
                    value={ideaEvidence}
                    onChange={(e) => setIdeaEvidence(e.target.value as typeof ideaEvidence)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-sand bg-cream text-espresso"
                  >
                    <option value="HYPOTHESIS">Evidence Status: Hypothesis</option>
                    <option value="ESTIMATE">Evidence Status: Estimate</option>
                    <option value="VERIFIED_FINDING">Evidence Status: Verified Finding</option>
                  </select>
                  <textarea
                    required
                    rows={3}
                    placeholder="Market rationale & differentiation..."
                    value={ideaRationale}
                    onChange={(e) => setIdeaRationale(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-sand bg-cream text-espresso"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-lg bg-caramel text-cream text-xs font-medium cursor-pointer"
                  >
                    Save to Product Lab
                  </button>
                </form>
              </div>
            </div>
          )}

          {tab === 'costing' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-6 rounded-xl border border-sand bg-cream p-6 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-espresso">
                  Interactive Batch Costing & Margin Calculator
                </h2>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-muted-cocoa">Batch Yield (units)</span>
                    <input
                      type="number"
                      min={1}
                      value={calcYield}
                      onChange={(e) => setCalcYield(Math.max(1, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-lg border border-sand font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-muted-cocoa">Ingredients Cost (₹)</span>
                    <input
                      type="number"
                      min={0}
                      value={calcIngCost}
                      onChange={(e) => setCalcIngCost(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-sand font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-muted-cocoa">Packaging Cost (₹)</span>
                    <input
                      type="number"
                      min={0}
                      value={calcPkgCost}
                      onChange={(e) => setCalcPkgCost(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-sand font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-muted-cocoa">Labour Cost (₹)</span>
                    <input
                      type="number"
                      min={0}
                      value={calcLabourCost}
                      onChange={(e) => setCalcLabourCost(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-sand font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-muted-cocoa">Wastage (%)</span>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={calcWastagePct}
                      onChange={(e) => setCalcWastagePct(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-sand font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-muted-cocoa">Overhead Allocation (₹)</span>
                    <input
                      type="number"
                      min={0}
                      value={calcOverhead}
                      onChange={(e) => setCalcOverhead(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-sand font-mono tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 col-span-2">
                    <span className="text-muted-cocoa">Target Selling Price per Unit (₹)</span>
                    <input
                      type="number"
                      min={1}
                      value={calcSellingPrice}
                      onChange={(e) => setCalcSellingPrice(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-lg border border-sand font-mono tabular-nums"
                    />
                  </label>
                </div>

                <div className="pt-4 border-t border-sand grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 rounded-lg bg-beige/60">
                    <div className="font-mono text-lg font-semibold text-espresso tabular-nums">₹{unitCost}</div>
                    <div className="text-[11px] text-muted-cocoa">Unit Cost</div>
                  </div>
                  <div className="p-3 rounded-lg bg-beige/60">
                    <div className="font-mono text-lg font-semibold text-espresso tabular-nums">₹{unitMargin}</div>
                    <div className="text-[11px] text-muted-cocoa">Contribution</div>
                  </div>
                  <div className="p-3 rounded-lg bg-beige/60">
                    <div className="font-mono text-lg font-semibold text-caramel tabular-nums">{marginPct}%</div>
                    <div className="text-[11px] text-muted-cocoa">Gross Margin</div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 space-y-4">
                <h2 className="font-display text-2xl font-semibold text-espresso">Standardized Cost Sheets</h2>
                {overview.productLab.batchCostings.map((bc) => (
                  <div key={bc.id} className="rounded-xl border border-sand bg-cream p-5 text-xs space-y-2">
                    <div className="flex justify-between font-semibold text-espresso">
                      <span>{bc.recipeTitle}</span>
                      <span className="font-mono text-caramel tabular-nums">{bc.grossMarginPercent}% Margin</span>
                    </div>
                    <div className="flex justify-between text-cocoa font-mono tabular-nums">
                      <span>Unit Cost: ₹{bc.unitCostInr}</span>
                      <span>Selling: ₹{bc.targetSellingPriceInr}</span>
                      <span>Contribution: ₹{bc.contributionMarginInr}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'scaler' && (
            <RecipeBatchScaler
              recipes={overview.productLab.recipes}
              recipeVersions={overview.productLab.recipeVersions}
              ingredients={overview.productLab.ingredients}
            />
          )}

          {tab === 'safety' && (
            <div className="space-y-10">
              {authToken && (
                <AdminRecipeVersionControl
                  authToken={authToken}
                  recipes={overview.productLab.recipes}
                  recipeVersions={overview.productLab.recipeVersions}
                  ingredients={overview.productLab.ingredients}
                  onVersionsUpdated={(updatedRecipe, updatedVersionsForRecipe) => {
                    setOverview((prev) => {
                      if (!prev) return prev;
                      const otherVersions = prev.productLab.recipeVersions.filter(
                        (v) => v.recipeId !== updatedRecipe.id
                      );
                      return {
                        ...prev,
                        productLab: {
                          ...prev.productLab,
                          recipes: prev.productLab.recipes.map((r) =>
                            r.id === updatedRecipe.id ? updatedRecipe : r
                          ),
                          recipeVersions: [...updatedVersionsForRecipe, ...otherVersions],
                        },
                      };
                    });
                  }}
                />
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 border-t border-sand pt-8">
                <div className="space-y-4">
                  <h2 className="font-display text-2xl font-semibold text-espresso flex items-center gap-2">
                    <ClipboardList className="w-5 h-5 text-caramel" />
                    <span>Packaging & Cold-Chain Concepts</span>
                  </h2>
                  {overview.productLab.packagingConcepts.map((pkg) => (
                    <div key={pkg.id} className="rounded-xl border border-sand bg-beige/40 p-4 text-xs space-y-1">
                      <div className="flex justify-between font-semibold text-espresso">
                        <span>{pkg.name}</span>
                        <span className="font-mono tabular-nums">₹{pkg.unitCostInr}/unit</span>
                      </div>
                      <div className="text-cocoa">{pkg.materialSpec}</div>
                      <div className="text-muted-cocoa">{pkg.moistureBarrierNote}</div>
                    </div>
                  ))}
                </div>

                <div className="space-y-4">
                  <h2 className="font-display text-2xl font-semibold text-espresso">Customer Taste Surveys</h2>
                  {overview.productLab.customerSurveys.map((s) => (
                    <div key={s.id} className="rounded-xl border border-sand bg-cream p-4 text-xs space-y-1.5">
                      <div className="flex justify-between font-semibold text-espresso">
                        <span>{s.respondentName} · {s.locality}</span>
                        <span className="font-mono text-caramel">{s.ratingOutOf5}/5</span>
                      </div>
                      <div className="text-muted-cocoa">Preference: {s.preferredCategory}</div>
                      <p className="text-cocoa leading-relaxed">{s.feedbackText}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
          </div>
        )}
      </LoadingWrapper>
    </main>
  );
}
