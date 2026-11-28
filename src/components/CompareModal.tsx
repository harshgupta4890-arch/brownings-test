import { X } from 'lucide-react';
import { ProductWithDetails } from '../types';
import { ProductImage } from './ProductImage';

interface CompareModalProps {
  open: boolean;
  products: ProductWithDetails[];
  onClose: () => void;
  onRemove: (productId: string) => void;
}

export function CompareModal({ open, products, onClose, onRemove }: CompareModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Compare bakery products"
    >
      <div className="w-full max-w-5xl bg-cream rounded-2xl border border-sand shadow-xl overflow-hidden max-h-[88vh] flex flex-col">
        <div className="px-6 py-4 border-b border-sand bg-beige/50 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-espresso">Compare Bakery Creations</h2>
            <p className="text-xs text-muted-cocoa">Side-by-side comparison across up to 3 items</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg border border-sand bg-cream text-espresso cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-auto p-6">
          {products.length === 0 ? (
            <p className="text-sm text-cocoa text-center py-8">Select up to 3 items from the store to compare.</p>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-sand">
                  <th className="py-3 pr-4 font-semibold text-muted-cocoa w-36">Attribute</th>
                  {products.map((p) => (
                    <th key={p.id} className="py-3 px-4 min-w-[200px] align-top">
                      <div className="space-y-2">
                        <div className="aspect-[4/3] w-full rounded-lg overflow-hidden border border-sand bg-beige">
                          <ProductImage src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                        </div>
                        <div className="font-sans text-sm font-semibold text-espresso">{p.name}</div>
                        <button
                          type="button"
                          onClick={() => onRemove(p.id)}
                          className="text-[11px] text-caramel hover:underline cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-sand/70 text-cocoa">
                <tr>
                  <td className="py-3 pr-4 font-medium text-espresso">Starting Price</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-4 font-mono font-semibold text-espresso tabular-nums">
                      ₹{p.minPriceInr}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-espresso">Base Weight</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-4 font-mono tabular-nums">
                      {p.variants[0]?.weightGrams ?? '-'}g
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-espresso">Serving Size</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-4">
                      {p.servingSize}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-espresso">Calories / Serving</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-4 font-mono tabular-nums">
                      {p.nutrition?.caloriesKcal !== null && p.nutrition?.caloriesKcal !== undefined
                        ? `${p.nutrition.caloriesKcal} kcal`
                        : 'Pending lab validation'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-espresso">Prep Time</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-4 font-mono tabular-nums">
                      {p.prepTimeMinutes} min
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-espresso">Allergens</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-4">
                      {p.allergens.join(', ')}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3 pr-4 font-medium text-espresso">Key Ingredients</td>
                  {products.map((p) => (
                    <td key={p.id} className="py-3 px-4 leading-relaxed">
                      {p.ingredientNames.slice(0, 4).join(', ')}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
