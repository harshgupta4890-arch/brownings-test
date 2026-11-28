import { useState } from 'react';
import { CheckCircle2, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { AuthUser, BagItem, ViewRoute } from '../types';
import { ProductImage } from './ProductImage';
import { InlineShimmerBar } from './Skeletons';

interface BagDrawerProps {
  open: boolean;
  items: BagItem[];
  authUser: AuthUser | null;
  authToken: string | null;
  onClose: () => void;
  onUpdateQty: (id: string, delta: number) => void;
  onRemoveItem: (id: string) => void;
  onClearBag: () => void;
  onNavigate: (route: ViewRoute) => void;
}

export function BagDrawer({
  open,
  items,
  authUser,
  authToken,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearBag,
  onNavigate,
}: BagDrawerProps) {
  const [fulfillmentType, setFulfillmentType] = useState<'DELIVERY' | 'PICKUP'>('DELIVERY');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountInr: number } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderConfirmation, setOrderConfirmation] = useState<{
    orderNumber: string;
    totalInr: number;
    razorpayOrderId: string;
    razorpayConfigured: boolean;
  } | null>(null);

  if (!open) return null;

  const subtotalInr = items.reduce((sum, item) => sum + item.unitPriceInr * item.quantity, 0);
  const discountInr = appliedCoupon ? appliedCoupon.discountInr : 0;
  const deliveryFeeInr = fulfillmentType === 'PICKUP' || subtotalInr >= 1000 || subtotalInr === 0 ? 0 : 60;
  const totalInr = Math.max(0, subtotalInr - discountInr + deliveryFeeInr);

  async function handleApplyCoupon() {
    setCouponError('');
    try {
      const res = await apiFetch<{ coupon: { code: string }; discountInr: number }>('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({ code: couponInput, subtotalInr }),
      });
      setAppliedCoupon({ code: res.coupon.code, discountInr: res.discountInr });
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : 'Invalid coupon');
    }
  }

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (!authToken) {
      onClose();
      onNavigate('rewards');
      return;
    }

    setSubmitting(true);
    setCheckoutError('');
    try {
      const res = await apiFetch<{
        order: { orderNumber: string; totalInr: number };
        payment: { razorpayOrderId: string };
        razorpayConfigured: boolean;
      }>(
        '/api/orders/checkout',
        {
          method: 'POST',
          body: JSON.stringify({
            items: items.map((i) => ({
              variantId: i.variantId,
              customCakeId: i.customCakeId,
              quantity: i.quantity,
            })),
            fulfillmentType,
            addressSnapshot: address,
            customerPhone: phone,
            orderNotes: notes,
            couponCode: appliedCoupon?.code || '',
          }),
        },
        authToken
      );

      setOrderConfirmation({
        orderNumber: res.order.orderNumber,
        totalInr: res.order.totalInr,
        razorpayOrderId: res.payment.razorpayOrderId,
        razorpayConfigured: res.razorpayConfigured,
      });
      onClearBag();
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-espresso/45 backdrop-blur-xs" role="dialog" aria-modal="true" aria-label="Shopping bag">
      <div className="w-full max-w-md bg-cream h-full border-l border-sand flex flex-col justify-between shadow-2xl">
        <div className="px-6 py-4 border-b border-sand flex items-center justify-between bg-beige/40">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-caramel" />
            <h2 className="font-display text-2xl font-semibold text-espresso">Your Pastry Bag</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-sand bg-cream text-espresso cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {orderConfirmation ? (
            <div className="rounded-xl border border-sand bg-beige/50 p-6 space-y-3">
              <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                <span>Order Created · {orderConfirmation.orderNumber}</span>
              </div>
              <p className="text-xs text-cocoa leading-relaxed">
                Server-validated total: <span className="font-mono font-semibold">₹{orderConfirmation.totalInr}</span> (Razorpay Reference:{' '}
                <span className="font-mono">{orderConfirmation.razorpayOrderId}</span>).
              </p>
              {!orderConfirmation.razorpayConfigured && (
                <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-3 leading-relaxed">
                  Live Razorpay capture requires configuring <span className="font-mono">RAZORPAY_KEY_ID</span> and{' '}
                  <span className="font-mono">RAZORPAY_KEY_SECRET</span> on the server. Your order has been recorded as{' '}
                  <span className="font-semibold">Pending Payment</span> without faking card settlement.
                </p>
              )}
              <button
                type="button"
                onClick={() => {
                  setOrderConfirmation(null);
                  onClose();
                }}
                className="w-full py-2.5 rounded-lg bg-espresso text-cream text-xs font-medium cursor-pointer"
              >
                Continue Exploring Brownings
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-16 space-y-4">
              <ShoppingBag className="w-10 h-10 text-muted-cocoa mx-auto opacity-60" strokeWidth={1.3} />
              <div className="font-display text-2xl text-espresso">Your bag is empty</div>
              <p className="text-xs text-cocoa max-w-xs mx-auto">
                Add Belgian truffle cakes, warm caramel brownies, or design your own custom cake.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                {items.map((item) => (
                  <div key={item.id} className="flex gap-3.5 pb-4 border-b border-sand/70">
                    <div className="w-16 h-16 rounded-lg overflow-hidden border border-sand bg-beige shrink-0">
                      <ProductImage src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="text-sm font-semibold text-espresso truncate">{item.title}</div>
                      <div className="text-xs text-muted-cocoa">{item.variantLabel}</div>
                      <div className="flex items-center justify-between pt-1">
                        <div className="inline-flex items-center gap-2 border border-sand rounded-lg px-2 py-0.5 bg-cream">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.id, -1)}
                            aria-label="Decrease quantity"
                            className="text-cocoa hover:text-espresso cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="font-mono text-xs tabular-nums">{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.id, 1)}
                            aria-label="Increase quantity"
                            className="text-cocoa hover:text-espresso cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-espresso tabular-nums">
                            ₹{item.unitPriceInr * item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onRemoveItem(item.id)}
                            aria-label="Remove item"
                            className="text-muted-cocoa hover:text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Coupon */}
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Coupon (try SWEET10 or ARIADAHA100)"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    className="flex-1 px-3 py-2 text-xs rounded-lg border border-sand bg-cream text-espresso"
                  />
                  <button
                    type="button"
                    onClick={handleApplyCoupon}
                    className="px-3.5 py-2 rounded-lg border border-sand bg-beige text-xs font-medium text-espresso hover:border-caramel cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {couponError && <p className="text-xs text-red-700">{couponError}</p>}
                {appliedCoupon && (
                  <p className="text-xs text-emerald-800">
                    Applied {appliedCoupon.code}: −₹{appliedCoupon.discountInr}
                  </p>
                )}
              </div>

              {/* Fulfillment & Checkout Form */}
              <form id="bag-checkout-form" onSubmit={handleCheckout} className="space-y-3 pt-2 border-t border-sand">
                <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-beige">
                  <button
                    type="button"
                    onClick={() => setFulfillmentType('DELIVERY')}
                    className={`py-2 text-xs font-medium rounded-md cursor-pointer ${
                      fulfillmentType === 'DELIVERY' ? 'bg-cream text-espresso shadow-xs' : 'text-cocoa'
                    }`}
                  >
                    Kolkata Delivery
                  </button>
                  <button
                    type="button"
                    onClick={() => setFulfillmentType('PICKUP')}
                    className={`py-2 text-xs font-medium rounded-md cursor-pointer ${
                      fulfillmentType === 'PICKUP' ? 'bg-cream text-espresso shadow-xs' : 'text-cocoa'
                    }`}
                  >
                    Ariadaha Pickup
                  </button>
                </div>

                {fulfillmentType === 'DELIVERY' ? (
                  <textarea
                    required
                    rows={2}
                    placeholder="Full Kolkata delivery address & landmark"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-sand bg-cream text-espresso"
                  />
                ) : (
                  <div className="p-3 rounded-lg bg-beige/60 text-xs text-cocoa">
                    Pickup at Kumud Ghoshal Road, Ariadaha, Kolkata (Free packaging & zero delivery fee).
                  </div>
                )}

                <input
                  type="tel"
                  required
                  placeholder="Contact phone number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-sand bg-cream text-espresso"
                />
                <input
                  type="text"
                  placeholder="Order notes (e.g., candle count or timing)"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-sand bg-cream text-espresso"
                />

                {checkoutError && <p className="text-xs text-red-700">{checkoutError}</p>}
              </form>
            </>
          )}
        </div>

        {items.length > 0 && !orderConfirmation && (
          <div className="p-6 border-t border-sand bg-beige/40 space-y-3">
            <div className="space-y-1 text-xs text-cocoa">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">₹{subtotalInr}</span>
              </div>
              {discountInr > 0 && (
                <div className="flex justify-between text-emerald-800">
                  <span>Coupon Discount</span>
                  <span className="font-mono tabular-nums">−₹{discountInr}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>{fulfillmentType === 'PICKUP' ? 'Store Pickup' : 'Chilled Delivery'}</span>
                <span className="font-mono tabular-nums">{deliveryFeeInr === 0 ? 'Free' : `₹${deliveryFeeInr}`}</span>
              </div>
              <div className="flex justify-between text-sm font-semibold text-espresso pt-2 border-t border-sand">
                <span>Total (INR)</span>
                <span className="font-mono tabular-nums">₹{totalInr}</span>
              </div>
            </div>

            <button
              type="submit"
              form="bag-checkout-form"
              disabled={submitting}
              className="w-full py-3 rounded-lg bg-caramel text-cream text-sm font-medium hover:bg-caramel-dark disabled:opacity-60 transition-colors cursor-pointer space-y-1.5"
            >
              <span>
                {!authUser
                  ? 'Sign In to Place Order'
                  : submitting
                    ? 'Validating Order...'
                    : `Confirm Order · ₹${totalInr}`}
              </span>
              {submitting && <InlineShimmerBar className="max-w-[140px] mx-auto" />}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
