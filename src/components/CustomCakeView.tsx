import { useState } from 'react';
import { Check, Sparkles } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { BagItem, CakeOptions } from '../types';
import { CustomCakeSkeleton, InlineShimmerBar } from './Skeletons';
import { LoadingWrapper } from './LoadingWrapper';

interface CustomCakeViewProps {
  options: CakeOptions;
  loading?: boolean;
  onAddCustomToBag: (item: BagItem) => void;
}

const OCCASIONS = ['Birthday', 'Anniversary', 'Durga Puja / Festive', 'Wedding / Engagement', 'Just Because'];

export function CustomCakeView({ options, loading = false, onAddCustomToBag }: CustomCakeViewProps) {
  const sizeKeys = Object.keys(options.sizes) as Array<'0.5' | '1.0' | '1.5' | '2.0'>;
  const flavourKeys = Object.keys(options.flavours);
  const frostingKeys = Object.keys(options.frostings);
  const toppingKeys = Object.keys(options.toppings);

  const [sizeKg, setSizeKg] = useState<'0.5' | '1.0' | '1.5' | '2.0'>('1.0');
  const [flavour, setFlavour] = useState(flavourKeys[0] || 'Belgian 54% Dark Truffle');
  const [frosting, setFrosting] = useState(frostingKeys[0] || 'Silky Dark Couverture Ganache');
  const [selectedToppings, setSelectedToppings] = useState<string[]>(['Belgian Chocolate Shards']);
  const [occasion, setOccasion] = useState(OCCASIONS[0]);
  const [messageOnCake, setMessageOnCake] = useState('');
  const [isEggless, setIsEggless] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [addedMsg, setAddedMsg] = useState('');

  const previewPrice =
    (options.sizes[sizeKg] ?? 1400) +
    (options.flavours[flavour] ?? 150) +
    (options.frostings[frosting] ?? 120) +
    selectedToppings.reduce((sum, t) => sum + (options.toppings[t] ?? 90), 0) +
    (isEggless ? 40 : 0);

  function toggleTopping(topping: string) {
    setSelectedToppings((prev) =>
      prev.includes(topping) ? prev.filter((t) => t !== topping) : prev.length < 5 ? [...prev, topping] : prev
    );
  }

  async function handleConfirmCustomCake(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg('');
    setAddedMsg('');
    try {
      const res = await apiFetch<{
        customCake: {
          id: string;
          sizeKg: string;
          flavour: string;
          frosting: string;
          isEggless: boolean;
          calculatedPriceInr: number;
        };
      }>('/api/custom-cakes/quote', {
        method: 'POST',
        body: JSON.stringify({
          sizeKg,
          flavour,
          frosting,
          toppings: selectedToppings,
          occasion,
          messageOnCake,
          isEggless,
        }),
      });

      const c = res.customCake;
      onAddCustomToBag({
        id: `bag_custom_${c.id}`,
        customCakeId: c.id,
        title: `Custom ${c.sizeKg}kg ${c.flavour}`,
        variantLabel: `${c.frosting} · ${c.isEggless ? 'Eggless' : 'Classic'}`,
        unitPriceInr: c.calculatedPriceInr,
        quantity: 1,
        imageUrl: '/src/assets/images/product_belgian_truffle_cake_1795845042085.jpg',
      });
      setAddedMsg(`Added server-validated custom cake (₹${c.calculatedPriceInr}) to your bag.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not validate custom cake quote.');
    } finally {
      setSubmitting(false);
    }
  }

  // Visual palette mapping for interactive preview
  const frostingFill = frosting.includes('Ganache')
    ? '#3B231A'
    : frosting.includes('Caramel')
      ? '#C07A38'
      : frosting.includes('Mascarpone')
        ? '#F6EFE3'
        : '#EFE5D6';
  const spongeFill = flavour.includes('Red Velvet')
    ? '#8B2635'
    : flavour.includes('Vanilla')
      ? '#E9D3A8'
      : flavour.includes('Nolen Gur')
        ? '#B67A3C'
        : '#4B2E22';

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
      <div className="mb-10 space-y-2">
        <div className="text-xs font-medium text-caramel">Bespoke Celebration Studio</div>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-espresso">
          Design Your Custom Cake
        </h1>
        <p className="text-sm text-cocoa max-w-2xl">
          Crafted to order in our Ariadaha kitchen. All custom quotes are validated on our server before entering your bag.
        </p>
      </div>

      <LoadingWrapper isLoading={loading} skeleton={<CustomCakeSkeleton />}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Live Visual Preview Card */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 rounded-2xl border border-sand bg-beige/50 p-6 space-y-6">
          <div className="aspect-[4/3] rounded-xl bg-cream border border-sand flex flex-col items-center justify-center p-6 relative overflow-hidden">
            <svg viewBox="0 0 260 180" className="w-60 h-44" role="img" aria-label="Custom cake preview">
              {/* Ceramic pedestal */}
              <ellipse cx="130" cy="154" rx="88" ry="12" fill="#E6DDD0" />
              <rect x="112" y="154" width="36" height="14" rx="4" fill="#D8CCBA" />
              <ellipse cx="130" cy="170" rx="52" ry="7" fill="#CEC0AB" />

              {/* Bottom sponge tier */}
              <rect x="58" y="92" width="144" height="54" rx="10" fill={spongeFill} />
              {/* Frosting coat */}
              <rect x="54" y="76" width="152" height="24" rx="10" fill={frostingFill} />
              {/* Decorative drip */}
              <path
                d="M58 92 Q72 114 84 95 Q98 118 112 94 Q130 116 148 94 Q166 115 180 95 Q194 110 202 92 Z"
                fill={frostingFill}
              />
              {/* Toppings accents */}
              {selectedToppings.includes('Edible 24K Gold Leaf') && (
                <>
                  <polygon points="95,72 104,67 108,76" fill="#D4AF37" />
                  <polygon points="155,71 163,68 166,75" fill="#D4AF37" />
                </>
              )}
              {selectedToppings.includes('Fresh Seasonal Berries') && (
                <>
                  <circle cx="115" cy="72" r="6" fill="#9E2A2B" />
                  <circle cx="130" cy="70" r="6.5" fill="#3D2B56" />
                  <circle cx="145" cy="72" r="6" fill="#9E2A2B" />
                </>
              )}
              {(selectedToppings.includes('Roasted Turkish Hazelnuts') ||
                selectedToppings.includes('Almond Praline Crunch')) && (
                <>
                  <circle cx="84" cy="74" r="4.5" fill="#A66B38" />
                  <circle cx="176" cy="74" r="4.5" fill="#A66B38" />
                </>
              )}
            </svg>

            {messageOnCake && (
              <div className="mt-2 px-3 py-1 rounded-md bg-cream/90 border border-sand font-display italic text-sm text-espresso text-center max-w-full truncate">
                “{messageOnCake}”
              </div>
            )}
          </div>

          <div className="space-y-2 text-xs text-cocoa">
            <div className="flex justify-between">
              <span>Size & Dietary</span>
              <span className="font-medium text-espresso">
                {sizeKg} kg · {isEggless ? '100% Eggless' : 'Classic Sponge'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Sponge Flavour</span>
              <span className="font-medium text-espresso">{flavour}</span>
            </div>
            <div className="flex justify-between">
              <span>Frosting Finish</span>
              <span className="font-medium text-espresso">{frosting}</span>
            </div>
            <div className="flex justify-between">
              <span>Toppings ({selectedToppings.length})</span>
              <span className="font-medium text-espresso text-right max-w-[190px] truncate">
                {selectedToppings.length > 0 ? selectedToppings.join(', ') : 'None'}
              </span>
            </div>
            <div className="pt-3 border-t border-sand flex items-baseline justify-between">
              <span className="text-sm font-semibold text-espresso">Estimated Quote</span>
              <span className="font-mono text-2xl font-semibold text-espresso tabular-nums">₹{previewPrice}</span>
            </div>
          </div>
        </div>

        {/* Customization Controls */}
        <form onSubmit={handleConfirmCustomCake} className="lg:col-span-7 space-y-7">
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-espresso">1. Select Weight</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {sizeKeys.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSizeKg(sz)}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    sizeKg === sz ? 'border-caramel bg-beige' : 'border-sand bg-cream hover:border-caramel/60'
                  }`}
                >
                  <div className="text-sm font-semibold text-espresso">{sz} kg</div>
                  <div className="font-mono text-xs text-muted-cocoa tabular-nums">Base ₹{options.sizes[sz]}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold text-espresso">2. Sponge Flavour</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {flavourKeys.map((flv) => (
                <button
                  key={flv}
                  type="button"
                  onClick={() => setFlavour(flv)}
                  className={`p-3 rounded-xl border flex items-center justify-between text-xs cursor-pointer ${
                    flavour === flv ? 'border-caramel bg-beige' : 'border-sand bg-cream hover:border-caramel/60'
                  }`}
                >
                  <span className="font-medium text-espresso">{flv}</span>
                  <span className="font-mono text-muted-cocoa tabular-nums">+₹{options.flavours[flv]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold text-espresso">3. Signature Frosting</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {frostingKeys.map((frs) => (
                <button
                  key={frs}
                  type="button"
                  onClick={() => setFrosting(frs)}
                  className={`p-3 rounded-xl border flex items-center justify-between text-xs cursor-pointer ${
                    frosting === frs ? 'border-caramel bg-beige' : 'border-sand bg-cream hover:border-caramel/60'
                  }`}
                >
                  <span className="font-medium text-espresso">{frs}</span>
                  <span className="font-mono text-muted-cocoa tabular-nums">+₹{options.frostings[frs]}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold text-espresso">4. Artisanal Toppings (up to 5)</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {toppingKeys.map((top) => {
                const active = selectedToppings.includes(top);
                return (
                  <button
                    key={top}
                    type="button"
                    onClick={() => toggleTopping(top)}
                    className={`p-3 rounded-xl border flex items-center justify-between text-xs cursor-pointer ${
                      active ? 'border-espresso bg-beige' : 'border-sand bg-cream hover:border-caramel/60'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 font-medium text-espresso">
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center border ${
                          active ? 'bg-espresso border-espresso text-cream' : 'border-sand'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                      </span>
                      {top}
                    </span>
                    <span className="font-mono text-muted-cocoa tabular-nums">+₹{options.toppings[top]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="cake-occasion" className="block text-xs font-semibold text-espresso">
                5. Occasion
              </label>
              <select
                id="cake-occasion"
                value={occasion}
                onChange={(e) => setOccasion(e.target.value)}
                className="w-full px-3 py-2.5 text-sm rounded-xl border border-sand bg-cream text-espresso"
              >
                {OCCASIONS.map((occ) => (
                  <option key={occ} value={occ}>
                    {occ}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-espresso">6. Dietary Preference</label>
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-beige border border-sand">
                <button
                  type="button"
                  onClick={() => setIsEggless(true)}
                  className={`py-2 text-xs font-medium rounded-lg cursor-pointer ${
                    isEggless ? 'bg-cream text-espresso shadow-xs' : 'text-cocoa'
                  }`}
                >
                  Eggless (+₹40)
                </button>
                <button
                  type="button"
                  onClick={() => setIsEggless(false)}
                  className={`py-2 text-xs font-medium rounded-lg cursor-pointer ${
                    !isEggless ? 'bg-cream text-espresso shadow-xs' : 'text-cocoa'
                  }`}
                >
                  Classic
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="cake-message" className="block text-xs font-semibold text-espresso">
              7. Chocolate Plaque Inscription (max 48 characters)
            </label>
            <input
              id="cake-message"
              type="text"
              maxLength={48}
              placeholder="e.g., Happy Birthday Maa"
              value={messageOnCake}
              onChange={(e) => setMessageOnCake(e.target.value)}
              className="w-full px-4 py-2.5 text-sm rounded-xl border border-sand bg-cream text-espresso"
            />
          </div>

          {errorMsg && <p className="text-xs text-red-700">{errorMsg}</p>}
          {addedMsg && (
            <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3">{addedMsg}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto inline-flex flex-col items-center justify-center gap-1 px-7 py-3.5 rounded-xl bg-caramel text-cream text-sm font-medium hover:bg-caramel-dark disabled:opacity-60 transition-colors cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <span>{submitting ? 'Validating Quote...' : `Validate & Add to Bag · ₹${previewPrice}`}</span>
            </span>
            {submitting && <InlineShimmerBar className="max-w-[140px]" />}
          </button>
        </form>
        </div>
      </LoadingWrapper>
    </main>
  );
}
