import { AdminProductTableSkeleton, InlineShimmerBar } from './Skeletons';
import { LoadingWrapper } from './LoadingWrapper';

export interface AdminVariantRow {
  id: string;
  productId: string;
  label: string;
  priceInr: number;
  stockQty: number;
  sku: string;
}

interface AdminProductTableProps {
  variants: AdminVariantRow[];
  loading: boolean;
  isSyncing?: boolean;
  savingVariantId: string | null;
  stockDrafts: Record<string, number>;
  onStockDraftChange: (variantId: string, stockQty: number) => void;
  onSaveStock: (variantId: string) => void;
}

export function AdminProductTable({
  variants,
  loading,
  isSyncing = false,
  savingVariantId,
  stockDrafts,
  onStockDraftChange,
  onSaveStock,
}: AdminProductTableProps) {
  return (
    <LoadingWrapper
      isLoading={loading}
      isSyncing={isSyncing}
      skeleton={<AdminProductTableSkeleton />}
    >
      <div className="rounded-xl border border-sand bg-cream overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-beige/60 border-b border-sand text-muted-cocoa">
            <tr>
              <th className="p-3">SKU / Variant</th>
              <th className="p-3">Price</th>
              <th className="p-3">Stock</th>
              <th className="p-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand/70">
            {variants.map((v) => {
              const isSaving = savingVariantId === v.id;
              return (
                <tr key={v.id}>
                  <td className="p-3">
                    <div className="font-medium text-espresso">{v.label}</div>
                    <div className="font-mono text-[11px] text-muted-cocoa">{v.sku}</div>
                  </td>
                  <td className="p-3 font-mono tabular-nums">₹{v.priceInr}</td>
                  <td className="p-3">
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      value={stockDrafts[v.id] ?? v.stockQty}
                      onChange={(e) => onStockDraftChange(v.id, Number(e.target.value))}
                      aria-label={`Stock quantity for ${v.label}`}
                      className="w-20 px-2 py-1 rounded border border-sand bg-cream font-mono tabular-nums"
                    />
                  </td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => onSaveStock(v.id)}
                      className="px-3 py-1.5 rounded-lg bg-caramel text-cream font-medium cursor-pointer disabled:opacity-60 inline-flex flex-col items-center gap-1 min-w-[60px]"
                    >
                      <span>{isSaving ? 'Saving' : 'Save'}</span>
                      {isSaving && <InlineShimmerBar />}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </LoadingWrapper>
  );
}
