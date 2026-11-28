import { useMemo, useState } from 'react';
import { Check, Copy, Plus, RotateCcw, Scale, Trash2 } from 'lucide-react';

export interface LabRecipeSummary {
  id: string;
  title: string;
  currentVersion: string;
  validatedShelfLifeHours: number;
  storageTempNote: string;
}

export interface LabRecipeVersion {
  id: string;
  recipeId: string;
  versionNumber: string;
  changelog: string;
  yieldUnits: number;
  yieldWeightGrams: number;
  bakeTempCelsius: number;
  bakeMinutes: number;
  ingredientLines: { ingredientId: string; quantity: number }[];
}

export interface LabIngredient {
  id: string;
  name: string;
  unit: 'g' | 'ml' | 'pcs';
  costPerUnitInr: number;
}

type IngredientUnit = 'g' | 'kg' | 'ml' | 'L' | 'pcs';

interface ScalerLine {
  id: string;
  name: string;
  baseQty: number;
  unit: IngredientUnit;
  costPerUnitInr: number;
}

interface RecipeBatchScalerProps {
  recipes: LabRecipeSummary[];
  recipeVersions: LabRecipeVersion[];
  ingredients: LabIngredient[];
}

const MULTIPLIER_PRESETS = [2, 5, 10, 20];

function formatScaledAmount(amount: number, unit: IngredientUnit): string {
  const rounded = Math.round(amount * 100) / 100;
  if (unit === 'g' && rounded >= 1000) {
    return `${rounded.toLocaleString('en-IN')} g (${(rounded / 1000).toFixed(2)} kg)`;
  }
  if (unit === 'ml' && rounded >= 1000) {
    return `${rounded.toLocaleString('en-IN')} ml (${(rounded / 1000).toFixed(2)} L)`;
  }
  return `${rounded.toLocaleString('en-IN')} ${unit}`;
}

function toGramsOrMlEquivalent(qty: number, unit: IngredientUnit): number | null {
  if (unit === 'g' || unit === 'ml') return qty;
  if (unit === 'kg' || unit === 'L') return qty * 1000;
  return null;
}

export function RecipeBatchScaler({
  recipes,
  recipeVersions,
  ingredients,
}: RecipeBatchScalerProps) {
  const initialVersion = recipeVersions[0];

  function buildLinesForVersion(version?: LabRecipeVersion): ScalerLine[] {
    if (!version) {
      return [
        { id: 'line-1', name: '54% Belgian Dark Couverture', baseQty: 320, unit: 'g', costPerUnitInr: 1.45 },
        { id: 'line-2', name: 'Fresh Dairy Whipping Cream', baseQty: 280, unit: 'ml', costPerUnitInr: 0.34 },
        { id: 'line-3', name: 'Cultured Unsalted Butter (82% Fat)', baseQty: 140, unit: 'g', costPerUnitInr: 0.78 },
      ];
    }
    return version.ingredientLines.map((line, idx) => {
      const ing = ingredients.find((i) => i.id === line.ingredientId);
      return {
        id: `${version.id}_${idx}_${line.ingredientId}`,
        name: ing?.name || line.ingredientId,
        baseQty: line.quantity,
        unit: ing?.unit || 'g',
        costPerUnitInr: ing?.costPerUnitInr ?? 0,
      };
    });
  }

  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(
    initialVersion?.recipeId || recipes[0]?.id || 'custom'
  );
  const [recipeLabel, setRecipeLabel] = useState<string>(
    recipes.find((r) => r.id === initialVersion?.recipeId)?.title || 'Custom Bakery Formulation'
  );
  const [baseYieldUnits, setBaseYieldUnits] = useState<number>(initialVersion?.yieldUnits || 2);
  const [targetYieldUnits, setTargetYieldUnits] = useState<number>(
    (initialVersion?.yieldUnits || 2) * 5
  );
  const [wasteAllowancePct, setWasteAllowancePct] = useState<number>(4);
  const [lines, setLines] = useState<ScalerLine[]>(() => buildLinesForVersion(initialVersion));
  const [copiedPrep, setCopiedPrep] = useState(false);

  function loadRecipePreset(recipeId: string) {
    setSelectedRecipeId(recipeId);
    if (recipeId === 'custom') {
      setRecipeLabel('Custom Bakery Formulation');
      setBaseYieldUnits(1);
      setTargetYieldUnits(10);
      setLines([
        { id: `custom_${Date.now()}`, name: 'Base Flour / Mix', baseQty: 500, unit: 'g', costPerUnitInr: 0.12 },
      ]);
      return;
    }

    const rec = recipes.find((r) => r.id === recipeId);
    const ver = recipeVersions.find((v) => v.recipeId === recipeId) || recipeVersions[0];
    setRecipeLabel(rec?.title || 'Standardized Recipe');
    const baseUnits = ver?.yieldUnits || 2;
    setBaseYieldUnits(baseUnits);
    setTargetYieldUnits(baseUnits * 5);
    setLines(buildLinesForVersion(ver));
  }

  const safeBaseYield = Math.max(0.1, Number.isFinite(baseYieldUnits) ? baseYieldUnits : 1);
  const safeTargetYield = Math.max(0.1, Number.isFinite(targetYieldUnits) ? targetYieldUnits : 1);
  const safeWaste = Math.max(0, Math.min(30, Number.isFinite(wasteAllowancePct) ? wasteAllowancePct : 0));

  const yieldMultiplier = safeTargetYield / safeBaseYield;
  const scaleFactor = yieldMultiplier * (1 + safeWaste / 100);

  function handleMultiplierChange(nextMultiplier: number) {
    const clamped = Math.max(0.25, Number.isFinite(nextMultiplier) ? nextMultiplier : 1);
    setTargetYieldUnits(Math.round(safeBaseYield * clamped * 100) / 100);
  }

  const scaledRows = useMemo(() => {
    const totalBaseWeight = lines.reduce((sum, l) => {
      const equiv = toGramsOrMlEquivalent(Math.max(0, l.baseQty), l.unit);
      return equiv === null ? sum : sum + equiv;
    }, 0);
    return lines.map((line) => {
      const safeQty = Math.max(0, Number.isFinite(line.baseQty) ? line.baseQty : 0);
      const safeCost = Math.max(0, Number.isFinite(line.costPerUnitInr) ? line.costPerUnitInr : 0);
      const scaledQty = safeQty * scaleFactor;
      const scaledCostInr = scaledQty * safeCost;
      const baseEquiv = toGramsOrMlEquivalent(safeQty, line.unit);
      const pctOfBatch =
        baseEquiv !== null && totalBaseWeight > 0 ? (baseEquiv / totalBaseWeight) * 100 : null;
      return {
        ...line,
        scaledQty,
        scaledCostInr,
        pctOfBatch,
      };
    });
  }, [lines, scaleFactor]);

  const totals = useMemo(() => {
    const totalMassGramsOrMl = scaledRows.reduce((sum, row) => {
      const equiv = toGramsOrMlEquivalent(row.scaledQty, row.unit);
      return equiv === null ? sum : sum + equiv;
    }, 0);
    const totalCostInr = scaledRows.reduce((sum, row) => sum + row.scaledCostInr, 0);
    const costPerUnit = safeTargetYield > 0 ? totalCostInr / safeTargetYield : 0;
    return {
      totalMassGramsOrMl,
      totalCostInr,
      costPerUnit,
    };
  }, [scaledRows, safeTargetYield]);

  function addIngredientRow() {
    setLines((prev) => [
      ...prev,
      {
        id: `line_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: 'New Ingredient',
        baseQty: 100,
        unit: 'g',
        costPerUnitInr: 0.5,
      },
    ]);
  }

  function updateLine(id: string, patch: Partial<ScalerLine>) {
    setLines((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function removeLine(id: string) {
    setLines((prev) => (prev.length > 1 ? prev.filter((item) => item.id !== id) : prev));
  }

  async function handleCopyPrepSheet() {
    const header = [
      `BROWNINGS PRODUCTION PREP SHEET — ${recipeLabel}`,
      `Base Yield: ${safeBaseYield} units -> Target Batch: ${safeTargetYield} units (Scale: ${scaleFactor.toFixed(2)}x, incl. ${safeWaste}% prep buffer)`,
      '',
      ...scaledRows.map(
        (r) =>
          `- ${r.name}: ${formatScaledAmount(r.scaledQty, r.unit)} (Base: ${r.baseQty} ${r.unit})`
      ),
      '',
      `Total Ingredient Cost: ₹${Math.round(totals.totalCostInr)} (₹${Math.round(totals.costPerUnit)}/unit)`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(header);
      setCopiedPrep(true);
      window.setTimeout(() => setCopiedPrep(false), 2000);
    } catch {
      // Ignore clipboard failure in restricted contexts
    }
  }

  const activeVersion = recipeVersions.find((v) => v.recipeId === selectedRecipeId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-espresso flex items-center gap-2">
            <Scale className="w-5 h-5 text-caramel" aria-hidden="true" />
            <span>Recipe Batch Scaler</span>
          </h2>
          <p className="text-xs text-cocoa">
            Load a standardized Product Lab formulation or enter custom base recipe quantities to scale ingredients for larger production runs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => loadRecipePreset(selectedRecipeId)}
            className="h-9 px-3 rounded-lg border border-sand bg-cream text-xs font-medium text-cocoa hover:text-espresso hover:border-caramel inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Reset Base</span>
          </button>
          <button
            type="button"
            onClick={handleCopyPrepSheet}
            className="h-9 px-3.5 rounded-lg bg-espresso text-cream text-xs font-medium hover:bg-caramel transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedPrep ? (
              <>
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Prep Sheet Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Copy Prep Sheet</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Controls & Target Scaling Bar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 rounded-xl border border-sand bg-beige/40 p-5 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="scaler-recipe-preset" className="block text-xs font-semibold text-espresso">
              Formulation Source
            </label>
            <select
              id="scaler-recipe-preset"
              value={selectedRecipeId}
              onChange={(e) => loadRecipePreset(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-sand bg-cream text-espresso focus:outline-none focus:border-caramel"
            >
              {recipes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} ({r.currentVersion})
                </option>
              ))}
              <option value="custom">+ Custom Base Recipe</option>
            </select>
            {activeVersion && (
              <p className="text-[11px] text-muted-cocoa leading-relaxed">
                Bake spec: {activeVersion.bakeTempCelsius}°C · {activeVersion.bakeMinutes} mins · {activeVersion.changelog}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="text-muted-cocoa block">Base Yield (units)</span>
              <input
                type="number"
                min={0.5}
                step="0.5"
                value={baseYieldUnits}
                onChange={(e) => setBaseYieldUnits(Math.max(0.5, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-lg border border-sand bg-cream text-espresso font-mono tabular-nums"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-muted-cocoa block">Target Batch (units)</span>
              <input
                type="number"
                min={1}
                step="1"
                value={targetYieldUnits}
                onChange={(e) => setTargetYieldUnits(Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 rounded-lg border border-sand bg-cream text-espresso font-mono tabular-nums"
              />
            </label>
          </div>

          <div className="space-y-2">
            <label htmlFor="target-yield-multiplier" className="flex items-center justify-between text-xs">
              <span className="text-muted-cocoa">Target Yield Multiplier (×)</span>
              <span className="font-mono font-semibold text-caramel tabular-nums">
                Effective {scaleFactor.toFixed(2)}x
              </span>
            </label>
            <input
              id="target-yield-multiplier"
              type="number"
              min={0.25}
              step="0.25"
              value={Math.round(yieldMultiplier * 100) / 100}
              onChange={(e) => handleMultiplierChange(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-sand bg-cream text-espresso font-mono tabular-nums text-xs"
            />
            <div className="grid grid-cols-4 gap-2">
              {MULTIPLIER_PRESETS.map((mult) => {
                const isSelected = Math.abs(yieldMultiplier - mult) < 0.01;
                return (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => handleMultiplierChange(mult)}
                    className={`h-9 rounded-lg border font-mono text-xs font-medium tabular-nums cursor-pointer transition-colors ${
                      isSelected
                        ? 'border-espresso bg-espresso text-cream'
                        : 'border-sand bg-cream text-espresso hover:border-caramel'
                    }`}
                  >
                    {mult}x
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="text-muted-cocoa block">Handling & Bowl Loss Buffer (%)</span>
            <input
              type="number"
              min={0}
              max={30}
              value={wasteAllowancePct}
              onChange={(e) => setWasteAllowancePct(Math.max(0, Math.min(30, Number(e.target.value))))}
              className="w-full px-3 py-2 rounded-lg border border-sand bg-cream text-espresso font-mono tabular-nums"
            />
          </label>

          <div className="pt-3 border-t border-sand grid grid-cols-2 gap-3 text-center">
            <div className="p-3 rounded-lg bg-cream border border-sand/80">
              <div className="font-mono text-base font-semibold text-espresso tabular-nums">
                {totals.totalMassGramsOrMl >= 1000
                  ? `${(totals.totalMassGramsOrMl / 1000).toFixed(2)} kg`
                  : `${Math.round(totals.totalMassGramsOrMl)} g`}
              </div>
              <div className="text-[11px] text-muted-cocoa">Total Batch Mass</div>
            </div>
            <div className="p-3 rounded-lg bg-cream border border-sand/80">
              <div className="font-mono text-base font-semibold text-caramel tabular-nums">
                ₹{Math.round(totals.totalCostInr).toLocaleString('en-IN')}
              </div>
              <div className="text-[11px] text-muted-cocoa">
                ₹{Math.round(totals.costPerUnit)} / unit ing. cost
              </div>
            </div>
          </div>
        </div>

        {/* Editable Base Ingredients & Scaled Output Table */}
        <div className="lg:col-span-8 rounded-xl border border-sand bg-cream overflow-hidden">
          <div className="px-4 py-3 border-b border-sand bg-beige/40 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-espresso">{recipeLabel}</span>
              <span className="text-xs text-muted-cocoa ml-2 font-mono tabular-nums">
                · Scaling {safeBaseYield} → {safeTargetYield} units
              </span>
            </div>
            <button
              type="button"
              onClick={addIngredientRow}
              className="h-8 px-3 rounded-lg border border-sand bg-cream text-xs font-medium text-espresso hover:border-caramel inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-caramel" aria-hidden="true" />
              <span>Add Ingredient</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-beige/30 border-b border-sand text-muted-cocoa">
                <tr>
                  <th className="p-3">Ingredient</th>
                  <th className="p-3">Base Qty</th>
                  <th className="p-3">Unit</th>
                  <th className="p-3">₹ / Unit</th>
                  <th className="p-3">Scaled Amount</th>
                  <th className="p-3 text-right">Scaled Cost</th>
                  <th className="p-3 text-right">
                    <span className="sr-only">Remove</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand/70">
                {scaledRows.map((row) => (
                  <tr key={row.id}>
                    <td className="p-3 min-w-[160px]">
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) => updateLine(row.id, { name: e.target.value })}
                        aria-label="Ingredient name"
                        className="w-full px-2.5 py-1.5 rounded-md border border-sand bg-cream text-espresso text-xs focus:outline-none focus:border-caramel"
                      />
                    </td>
                    <td className="p-3 w-24">
                      <input
                        type="number"
                        min={0}
                        step="any"
                        value={row.baseQty}
                        onChange={(e) => updateLine(row.id, { baseQty: Math.max(0, Number(e.target.value)) })}
                        aria-label={`Base quantity for ${row.name}`}
                        className="w-20 px-2 py-1.5 rounded-md border border-sand bg-cream text-espresso font-mono tabular-nums focus:outline-none focus:border-caramel"
                      />
                    </td>
                    <td className="p-3 w-20">
                      <select
                        value={row.unit}
                        onChange={(e) =>
                          updateLine(row.id, { unit: e.target.value as IngredientUnit })
                        }
                        aria-label={`Unit for ${row.name}`}
                        className="px-2 py-1.5 rounded-md border border-sand bg-cream text-espresso text-xs focus:outline-none focus:border-caramel"
                      >
                        <option value="g">g</option>
                        <option value="kg">kg</option>
                        <option value="ml">ml</option>
                        <option value="L">L</option>
                        <option value="pcs">pcs</option>
                      </select>
                    </td>
                    <td className="p-3 w-24">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={row.costPerUnitInr}
                        onChange={(e) =>
                          updateLine(row.id, { costPerUnitInr: Math.max(0, Number(e.target.value)) })
                        }
                        aria-label={`Cost per unit for ${row.name}`}
                        className="w-20 px-2 py-1.5 rounded-md border border-sand bg-cream text-espresso font-mono tabular-nums focus:outline-none focus:border-caramel"
                      />
                    </td>
                    <td className="p-3 font-mono font-semibold text-espresso tabular-nums whitespace-nowrap">
                      <div>{formatScaledAmount(row.scaledQty, row.unit)}</div>
                      {row.pctOfBatch !== null && (
                        <div className="text-[10px] font-normal text-muted-cocoa">
                          {row.pctOfBatch.toFixed(1)}% of mass
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-right font-mono text-caramel-dark tabular-nums whitespace-nowrap">
                      ₹{Math.round(row.scaledCostInr).toLocaleString('en-IN')}
                    </td>
                    <td className="p-3 text-right">
                      <button
                        type="button"
                        disabled={lines.length <= 1}
                        onClick={() => removeLine(row.id)}
                        aria-label={`Remove ${row.name}`}
                        className="w-8 h-8 inline-flex items-center justify-center rounded-md text-muted-cocoa hover:text-red-700 hover:bg-beige/60 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
