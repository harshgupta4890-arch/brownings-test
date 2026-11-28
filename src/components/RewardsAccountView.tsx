import { useEffect, useState } from 'react';
import { Award, Copy, Heart, LogOut, Package } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AuthUser, CustomerOrder, ProductWithDetails, RewardTransaction } from '../types';
import { AccountDashboardSkeleton, InlineShimmerBar } from './Skeletons';
import { LoadingWrapper } from './LoadingWrapper';

interface RewardsAccountViewProps {
  authUser: AuthUser | null;
  authToken: string | null;
  products: ProductWithDetails[];
  onAuthSuccess: (token: string, user: AuthUser) => void;
  onLogout: () => void;
  onSelectProduct: (product: ProductWithDetails) => void;
}

export function RewardsAccountView({
  authUser,
  authToken,
  products,
  onAuthSuccess,
  onLogout,
  onSelectProduct,
}: RewardsAccountViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [rewardHistory, setRewardHistory] = useState<RewardTransaction[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [accountLoading, setAccountLoading] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  useEffect(() => {
    if (!authToken || authUser?.role !== 'CUSTOMER') return;
    setAccountLoading(true);
    apiFetch<{
      orders: CustomerOrder[];
      rewardHistory: RewardTransaction[];
      wishlistProductIds: string[];
    }>('/api/auth/me', {}, authToken)
      .then((data) => {
        setOrders(data.orders || []);
        setRewardHistory(data.rewardHistory || []);
        setWishlistIds(data.wishlistProductIds || []);
      })
      .catch(() => {})
      .finally(() => setAccountLoading(false));
  }, [authToken, authUser]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login'
          ? { email, password }
          : { name, email, phone, password, referralCode };
      const res = await apiFetch<{ token: string; user: AuthUser }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      onAuthSuccess(res.token, res.user);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!authUser || authUser.role !== 'CUSTOMER') {
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-12 gap-10 items-start">
        <div className="md:col-span-6 space-y-5">
          <div className="text-xs font-medium text-caramel">Brownings Rewards & Customer Wallet</div>
          <h1 className="font-display text-4xl font-semibold text-espresso">
            Earn Sweetness on Every Order
          </h1>
          <p className="text-sm text-cocoa leading-relaxed">
            Join Brownings Rewards to earn 100 welcome points, track Kolkata orders, save your favourite cakes, and redeem referral bonuses.
          </p>
          <div className="space-y-3 pt-2 text-xs text-cocoa border-t border-sand">
            <div><span className="font-semibold text-espresso">Bronze Whisk (0–499 pts):</span> Welcome bonus + daily mini-game points</div>
            <div><span className="font-semibold text-espresso">Caramel Reserve (500–1499 pts):</span> Priority celebration slot & birthday treat</div>
            <div><span className="font-semibold text-espresso">Golden Ganache (1500+ pts):</span> Complimentary chilled delivery across Kolkata</div>
          </div>
        </div>

        <div className="md:col-span-6 rounded-2xl border border-sand bg-cream p-6 sm:p-8 space-y-5">
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-beige">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMsg('');
              }}
              className={`py-2 text-xs font-medium rounded-lg cursor-pointer ${
                mode === 'login' ? 'bg-cream text-espresso shadow-xs' : 'text-cocoa'
              }`}
            >
              Customer Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMsg('');
              }}
              className={`py-2 text-xs font-medium rounded-lg cursor-pointer ${
                mode === 'register' ? 'bg-cream text-espresso shadow-xs' : 'text-cocoa'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <>
                <input
                  type="text"
                  required
                  placeholder="Full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-sand bg-cream text-espresso"
                />
                <input
                  type="tel"
                  placeholder="Phone number (optional)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-sand bg-cream text-espresso"
                />
              </>
            )}

            <input
              type="email"
              required
              placeholder="Email address"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-sand bg-cream text-espresso"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="Password (min 8 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-sand bg-cream text-espresso"
            />

            {mode === 'register' && (
              <input
                type="text"
                placeholder="Referral code (optional, +150 bonus pts)"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-sand bg-cream text-espresso"
              />
            )}

            {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-lg bg-caramel text-cream text-sm font-medium hover:bg-caramel-dark disabled:opacity-60 cursor-pointer space-y-1.5"
            >
              <span>{submitting ? 'Authenticating...' : mode === 'login' ? 'Sign In' : 'Join Brownings Rewards'}</span>
              {submitting && <InlineShimmerBar className="max-w-[140px] mx-auto" />}
            </button>
          </form>
        </div>
      </main>
    );
  }

  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-sand pb-6">
        <div>
          <div className="text-xs font-medium text-caramel">{authUser.loyaltyTier || 'Bronze Whisk'}</div>
          <h1 className="font-display text-4xl font-semibold text-espresso">Welcome, {authUser.name}</h1>
          <p className="text-xs text-muted-cocoa mt-1">{authUser.email}</p>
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
        isLoading={accountLoading && orders.length === 0 && rewardHistory.length === 0}
        isSyncing={accountLoading}
        skeleton={<AccountDashboardSkeleton />}
      >
        <div className="space-y-10">
          {/* Points & Referral */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="rounded-xl border border-sand bg-beige/50 p-6 space-y-1">
          <div className="text-xs text-muted-cocoa">Available Reward Points</div>
          <div className="font-mono text-3xl font-semibold text-espresso tabular-nums">
            {authUser.rewardPoints ?? 0} pts
          </div>
          <div className="text-xs text-cocoa">Validated by Brownings backend</div>
        </div>

        <div className="rounded-xl border border-sand bg-beige/50 p-6 space-y-2 md:col-span-2">
          <div className="flex items-center justify-between">
            <div className="text-xs font-semibold text-espresso flex items-center gap-1.5">
              <Award className="w-4 h-4 text-caramel" />
              <span>Your Referral Code (+150 pts each)</span>
            </div>
            <button
              type="button"
              onClick={() => {
                if (authUser.referralCode) {
                  navigator.clipboard?.writeText(authUser.referralCode);
                  setCopiedRef(true);
                  setTimeout(() => setCopiedRef(false), 1800);
                }
              }}
              className="inline-flex items-center gap-1 text-xs text-caramel font-medium cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>{copiedRef ? 'Copied' : 'Copy Code'}</span>
            </button>
          </div>
          <div className="font-mono text-xl font-semibold text-espresso">{authUser.referralCode}</div>
          <p className="text-xs text-muted-cocoa">
            Share with friends in Kolkata—both accounts earn 150 bonus points upon registration.
          </p>
        </div>
      </div>

      {/* Orders & Ledger */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-espresso flex items-center gap-2">
            <Package className="w-5 h-5 text-caramel" />
            <span>Your Orders</span>
          </h2>
          {orders.length === 0 ? (
            <div className="rounded-xl border border-sand bg-beige/30 p-6 text-xs text-cocoa">
              No orders placed yet. Explore the storefront to place your first Kolkata bake order.
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div key={ord.id} className="rounded-xl border border-sand bg-cream p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between font-semibold text-espresso">
                    <span>{ord.orderNumber}</span>
                    <span className="font-mono tabular-nums">₹{ord.totalInr}</span>
                  </div>
                  <div className="text-muted-cocoa">
                    {ord.status.replace(/_/g, ' ')} · {ord.fulfillmentType}
                  </div>
                  <div className="text-cocoa">
                    {ord.items.map((i) => `${i.quantity}× ${i.title}`).join(', ')}
                  </div>
                </div>
              ))}
            </div>
          )}

          <h2 className="font-display text-2xl font-semibold text-espresso pt-4 flex items-center gap-2">
            <Heart className="w-5 h-5 text-caramel" />
            <span>Saved Wishlist ({savedProducts.length})</span>
          </h2>
          {savedProducts.length === 0 ? (
            <div className="rounded-xl border border-sand bg-beige/30 p-6 text-xs text-cocoa">
              Your wishlist is empty. Click the heart icon on any pastry in the store to save it here.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {savedProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectProduct(p)}
                  className="p-3 rounded-xl border border-sand bg-cream text-left hover:border-caramel cursor-pointer"
                >
                  <div className="text-sm font-semibold text-espresso">{p.name}</div>
                  <div className="font-mono text-xs text-caramel mt-1 tabular-nums">From ₹{p.minPriceInr}</div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-2xl font-semibold text-espresso">Reward Ledger</h2>
          <div className="rounded-xl border border-sand bg-cream divide-y divide-sand/70">
            {rewardHistory.length === 0 ? (
              <div className="p-5 text-xs text-cocoa">No reward transactions recorded yet.</div>
            ) : (
              rewardHistory.map((tx) => (
                <div key={tx.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-medium text-espresso">{tx.description}</div>
                    <div className="text-[11px] text-muted-cocoa">{tx.createdAt.slice(0, 10)}</div>
                  </div>
                  <span className="font-mono font-semibold text-emerald-800 tabular-nums">
                    +{tx.pointsDelta}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
        </div>
      </LoadingWrapper>
    </main>
  );
}
