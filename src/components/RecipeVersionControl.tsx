import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { CheckCircle2, Clock, GitBranch, History, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { InlineShimmerBar } from './Skeletons';
import { LabIngredient, LabRecipeVersion } from './RecipeBatchScaler';

export interface VersionedRecipe {
  id: string;
  title: string;
  currentVersion: string;
  fssaiCategoryCode: string;
  validatedShelfLifeHours: number;
  storageTempNote: string;
  status: 'DRAFT' | 'TESTING' | 'APPROVED';
  lastRestoredAt?: string;
  lastRestoreNote?: string;
}

interface RecipeVersionControlProps {
  authToken: string;
  recipes: VersionedRecipe[];
  recipeVersions: LabRecipeVersion[];
  ingredients: LabIngredient[];
  onVersionsUpdated: (updatedRecipe: VersionedRecipe, updatedVersionsForRecipe: LabRecipeVersion[]) => void;
}

interface ExtendedRecipeVersion extends LabRecipeVersion {
  approvedBy?: string;
  createdAt?: string;
}

function suggestNextVersion(current: string): string {
  const match = current.match(/^v?(\d+)\.(\d+)$/i);
  if (match) {
    return `v${match[1]}.${Number(match[2]) + 1}`;
  }
  return `${current}-next`;
}

function formatTimestamp(iso?: string): string {
  if (!iso) return 'Recorded';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return iso;
  }
}

export function RecipeVersionControl({
  authToken,
  recipes,
  recipeVersions,
  ingredients,
  onVersionsUpdated,
}: RecipeVersionControlProps) {
  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(recipes[0]?.id || '');
  const shouldReduceMotion = useReducedMotion();

  const activeRecipe = recipes.find((r) => r.id === selectedRecipeId) || recipes[0];
  const versionsForRecipe = (recipeVersions as ExtendedRecipeVersion[]).filter(
    (v) => v.recipeId === activeRecipe?.id
  );
  const currentVersionObj =
    versionsForRecipe.find((v) => v.versionNumber === activeRecipe?.currentVersion) ||
    versionsForRecipe[0];

  const [versionNumber, setVersionNumber] = useState('');
  const [changelog, setChangelog] = useState('');
  const [yieldUnits, setYieldUnits] = useState(2);
  const [yieldWeightGrams, setYieldWeightGrams] = useState(1000);
  const [bakeTempCelsius, setBakeTempCelsius] = useState(170);
  const [bakeMinutes, setBakeMinutes] = useState(30);
  const [status, setStatus] = useState<'DRAFT' | 'TESTING' | 'APPROVED'>('TESTING');
  const [ingredientLines, setIngredientLines] = useState<{ ingredientId: string; quantity: number }[]>([]);

  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [restoringVersionId, setRestoringVersionId] = useState<string | null>(null);
  const [restoreNoteInput, setRestoreNoteInput] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Sync draft editor whenever recipe or active version changes
  useEffect(() => {
    if (!activeRecipe) return;
    setVersionNumber(suggestNextVersion(activeRecipe.currentVersion));
    setStatus(activeRecipe.status);
    if (currentVersionObj) {
      setYieldUnits(currentVersionObj.yieldUnits);
      setYieldWeightGrams(currentVersionObj.yieldWeightGrams);
      setBakeTempCelsius(currentVersionObj.bakeTempCelsius);
      setBakeMinutes(currentVersionObj.bakeMinutes);
      setIngredientLines(currentVersionObj.ingredientLines.map((l) => ({ ...l })));
    }
  }, [activeRecipe?.id, activeRecipe?.currentVersion, currentVersionObj?.id]);

  if (!activeRecipe) {
    return (
      <div className="rounded-xl border border-sand bg-cream p-6 text-xs text-cocoa">
        No Product Lab recipes available yet.
      </div>
    );
  }

  function addIngredientLine() {
    const unused = ingredients.find(
      (ing) => !ingredientLines.some((line) => line.ingredientId === ing.id)
    );
    const fallbackId = unused?.id || ingredients[0]?.id || 'ing-choc-54';
    setIngredientLines((prev) => [...prev, { ingredientId: fallbackId, quantity: 100 }]);
  }

  async function handleSaveSnapshot(e: React.FormEvent) {
    e.preventDefault();
    if (changelog.trim().length < 3) {
      setErrorMsg('Please enter snapshot notes describing this version or upcoming change.');
      return;
    }

    setSavingSnapshot(true);
    setErrorMsg('');
    setFeedbackMsg('');

    try {
      const res = await apiFetch<{
        snapshot: ExtendedRecipeVersion;
        recipe: VersionedRecipe;
        recipeVersions: ExtendedRecipeVersion[];
      }>(
        `/api/admin/rd/recipes/${encodeURIComponent(activeRecipe.id)}/versions`,
        {
          method: 'POST',
          body: JSON.stringify({
            versionNumber: versionNumber.trim(),
            changelog: changelog.trim(),
            yieldUnits,
            yieldWeightGrams,
            bakeTempCelsius,
            bakeMinutes,
            status,
            ingredientLines,
          }),
        },
        authToken
      );

      onVersionsUpdated(res.recipe, res.recipeVersions);
      setChangelog('');
      setFeedbackMsg(`Saved snapshot ${res.snapshot.versionNumber} with timestamp and formulation notes.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save recipe snapshot.');
    } finally {
      setSavingSnapshot(false);
    }
  }

  async function handleRestoreVersion(ver: ExtendedRecipeVersion) {
    setRestoringVersionId(ver.id);
    setErrorMsg('');
    setFeedbackMsg('');

    try {
      const res = await apiFetch<{
        recipe: VersionedRecipe;
        restoredVersion: ExtendedRecipeVersion;
      }>(
        `/api/admin/rd/recipes/${encodeURIComponent(activeRecipe.id)}/restore`,
        {
          method: 'POST',
          body: JSON.stringify({
            versionId: ver.id,
            restoreNote: restoreNoteInput.trim(),
          }),
        },
        authToken
      );

      onVersionsUpdated(res.recipe, versionsForRecipe);
      setRestoreNoteInput('');
      setFeedbackMsg(
        `Restored ${res.restoredVersion.versionNumber} as the active formulation for ${res.recipe.title}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to restore version.');
    } finally {
      setRestoringVersionId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-espresso flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-caramel" aria-hidden="true" />
            <span>Recipe Version Control</span>
          </h2>
          <p className="text-xs text-cocoa">
            Save timestamped formulation snapshots before modifying recipes, review past iterations, and restore any prior version.
          </p>
        </div>

        <div className="w-full md:w-80">
          <label htmlFor="version-recipe-select" className="sr-only">
            Select recipe for version control
          </label>
          <select
            id="version-recipe-select"
            value={activeRecipe.id}
            onChange={(e) => {
              setSelectedRecipeId(e.target.value);
              setFeedbackMsg('');
              setErrorMsg('');
            }}
            className="w-full px-3 py-2 text-xs rounded-lg border border-sand bg-cream text-espresso focus:outline-none focus:border-caramel"
          >
            {recipes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title} ({r.currentVersion})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Active Recipe Banner */}
      <div className="rounded-xl border border-sand bg-beige/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-espresso font-semibold">
            <span>{activeRecipe.title}</span>
            <span className="text-muted-cocoa font-normal">·</span>
            <span className="font-mono text-caramel-dark">Active: {activeRecipe.currentVersion}</span>
            <span className="text-muted-cocoa font-normal">·</span>
            <span>{activeRecipe.status}</span>
          </div>
          <div className="text-muted-cocoa">
            {activeRecipe.fssaiCategoryCode} · Shelf life {activeRecipe.validatedShelfLifeHours}h · {activeRecipe.storageTempNote}
          </div>
          {activeRecipe.lastRestoreNote && (
            <div className="text-[11px] text-cocoa">
              Last restore: {activeRecipe.lastRestoreNote} ({formatTimestamp(activeRecipe.lastRestoredAt)})
            </div>
          )}
        </div>
        <div className="font-mono text-xs text-muted-cocoa tabular-nums shrink-0">
          {versionsForRecipe.length} {versionsForRecipe.length === 1 ? 'snapshot' : 'snapshots'} saved
        </div>
      </div>

      <AnimatePresence>
        {feedbackMsg && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            role="status"
            className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900 flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{feedbackMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {errorMsg && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs text-red-800">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Snapshot Capture Form */}
        <form
          onSubmit={handleSaveSnapshot}
          className="lg:col-span-6 rounded-xl border border-sand bg-cream p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-sand pb-3">
            <h3 className="font-display text-xl font-semibold text-espresso">
              Save Formulation Snapshot
            </h3>
            <span className="font-mono text-xs text-muted-cocoa">
              From {activeRecipe.currentVersion}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <label className="space-y-1">
              <span className="text-muted-cocoa block">New Version Label</span>
              <input
                type="text"
                maxLength={24}
                value={versionNumber}
                onChange={(e) => setVersionNumber(e.target.value)}
                placeholder="e.g., v2.5"
                className="w-full px-3 py-2 rounded-lg border border-sand bg-cream text-espresso font-mono"
              />
            </label>
            <label className="space-y-1">
              <span className="text-muted-cocoa block">Recipe Stage</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as typeof status)}
                className="w-full px-3 py-2 rounded-lg border border-sand bg-cream text-espresso"
              >
                <option value="DRAFT">DRAFT</option>
                <option value="TESTING">TESTING</option>
                <option value="APPROVED">APPROVED</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            <label className="space-y-1">
              <span className="text-muted-cocoa block">Yield (units)</span>
              <input
                type="number"
                min={1}
                step="0.5"
                value={yieldUnits}
                onChange={(e) => setYieldUnits(Math.max(1, Number(e.target.value)))}
                className="w-full px-2.5 py-2 rounded-lg border border-sand bg-cream text-espresso font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-muted-cocoa block">Weight (g)</span>
              <input
                type="number"
                min={50}
                value={yieldWeightGrams}
                onChange={(e) => setYieldWeightGrams(Math.max(10, Number(e.target.value)))}
                className="w-full px-2.5 py-2 rounded-lg border border-sand bg-cream text-espresso font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-muted-cocoa block">Temp (°C)</span>
              <input
                type="number"
                min={50}
                max={320}
                value={bakeTempCelsius}
                onChange={(e) => setBakeTempCelsius(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-lg border border-sand bg-cream text-espresso font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1">
              <span className="text-muted-cocoa block">Bake (min)</span>
              <input
                type="number"
                min={1}
                value={bakeMinutes}
                onChange={(e) => setBakeMinutes(Math.max(1, Number(e.target.value)))}
                className="w-full px-2.5 py-2 rounded-lg border border-sand bg-cream text-espresso font-mono tabular-nums"
              />
            </label>
          </div>

          {/* Ingredient Snapshot Lines */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-espresso">Ingredient Snapshot</span>
              <button
                type="button"
                onClick={addIngredientLine}
                className="text-xs font-medium text-caramel hover:text-caramel-dark inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add Ingredient</span>
              </button>
            </div>

            <div className="space-y-2">
              {ingredientLines.map((line, idx) => {
                const ing = ingredients.find((i) => i.id === line.ingredientId);
                return (
                  <div key={`${line.ingredientId}_${idx}`} className="flex items-center gap-2 text-xs">
                    <select
                      value={line.ingredientId}
                      onChange={(e) =>
                        setIngredientLines((prev) =>
                          prev.map((item, i) => (i === idx ? { ...item, ingredientId: e.target.value } : item))
                        )
                      }
                      aria-label="Snapshot ingredient"
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-sand bg-cream text-espresso"
                    >
                      {ingredients.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.name} ({opt.unit})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={line.quantity}
                      onChange={(e) =>
                        setIngredientLines((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, quantity: Math.max(0, Number(e.target.value)) } : item
                          )
                        )
                      }
                      aria-label="Ingredient quantity"
                      className="w-24 px-2.5 py-1.5 rounded-lg border border-sand bg-cream text-espresso font-mono tabular-nums"
                    />
                    <span className="text-[11px] text-muted-cocoa w-7">{ing?.unit || 'g'}</span>
                    <button
                      type="button"
                      disabled={ingredientLines.length <= 1}
                      onClick={() =>
                        setIngredientLines((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev))
                      }
                      aria-label="Remove ingredient line"
                      className="w-8 h-8 inline-flex items-center justify-center rounded-md text-muted-cocoa hover:text-red-700 disabled:opacity-30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1 text-xs">
            <span className="text-muted-cocoa block">Snapshot Notes / Changelog *</span>
            <textarea
              required
              rows={2}
              maxLength={400}
              value={changelog}
              onChange={(e) => setChangelog(e.target.value)}
              placeholder="e.g., Baseline snapshot before testing 4% reduction in sugar for humid monsoon bake"
              className="w-full px-3 py-2 rounded-lg border border-sand bg-cream text-espresso placeholder:text-muted-cocoa focus:outline-none focus:border-caramel"
            />
          </label>

          <button
            type="submit"
            disabled={savingSnapshot}
            className="w-full py-2.5 rounded-lg bg-espresso text-cream text-xs font-medium hover:bg-caramel disabled:opacity-60 transition-colors cursor-pointer inline-flex flex-col items-center justify-center gap-1"
          >
            <span className="inline-flex items-center gap-1.5">
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{savingSnapshot ? 'Saving Snapshot...' : 'Save Snapshot to Database'}</span>
            </span>
            {savingSnapshot && <InlineShimmerBar className="max-w-[120px]" />}
          </button>
        </form>

        {/* Right: Past Versions Timeline & Restore */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="font-display text-xl font-semibold text-espresso flex items-center gap-2">
              <History className="w-4 h-4 text-caramel" aria-hidden="true" />
              <span>Version History</span>
            </h3>
            <input
              type="text"
              maxLength={160}
              value={restoreNoteInput}
              onChange={(e) => setRestoreNoteInput(e.target.value)}
              placeholder="Optional restore reason note..."
              aria-label="Optional note when restoring a version"
              className="px-3 py-1.5 text-xs rounded-lg border border-sand bg-cream text-espresso placeholder:text-muted-cocoa sm:w-56"
            />
          </div>

          <div className="space-y-3">
            {versionsForRecipe.map((ver) => {
              const isCurrent = ver.versionNumber === activeRecipe.currentVersion;
              const isRestoring = restoringVersionId === ver.id;
              return (
                <div
                  key={ver.id}
                  className={`rounded-xl border p-4 space-y-2.5 text-xs ${
                    isCurrent ? 'border-caramel bg-beige/45' : 'border-sand bg-cream'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-sm text-espresso">
                        {ver.versionNumber}
                      </span>
                      {isCurrent && (
                        <span className="text-[11px] font-semibold text-caramel-dark">
                          · Active Version
                        </span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-cocoa">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      <span>{formatTimestamp(ver.createdAt)}</span>
                    </span>
                  </div>

                  <p className="text-cocoa leading-relaxed">{ver.changelog}</p>

                  <div className="font-mono text-[11px] text-muted-cocoa tabular-nums">
                    Yield: {ver.yieldUnits} units ({ver.yieldWeightGrams}g) · Bake: {ver.bakeTempCelsius}°C for {ver.bakeMinutes}m
                    {ver.approvedBy ? ` · By ${ver.approvedBy}` : ''}
                  </div>

                  <div className="pt-1 border-t border-sand/60 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-[11px] text-muted-cocoa truncate max-w-sm">
                      {ver.ingredientLines
                        .map((l) => {
                          const ing = ingredients.find((i) => i.id === l.ingredientId);
                          return `${ing?.name || l.ingredientId}: ${l.quantity}${ing?.unit || 'g'}`;
                        })
                        .join(' · ')}
                    </div>

                    {!isCurrent && (
                      <button
                        type="button"
                        disabled={isRestoring}
                        onClick={() => handleRestoreVersion(ver)}
                        className="h-8 px-3 rounded-lg border border-sand bg-cream text-xs font-medium text-espresso hover:border-caramel hover:bg-beige/60 disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3 text-caramel" aria-hidden="true" />
                        <span>{isRestoring ? 'Restoring...' : `Restore ${ver.versionNumber}`}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
