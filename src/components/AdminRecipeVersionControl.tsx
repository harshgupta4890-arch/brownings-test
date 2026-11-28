import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  CheckCircle2,
  Clock,
  Eye,
  Flame,
  GitBranch,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Scale,
  Trash2,
  X,
} from 'lucide-react';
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

export interface RecipeSnapshot extends LabRecipeVersion {
  approvedBy?: string;
  createdAt?: string;
}

interface AdminRecipeVersionControlProps {
  authToken: string;
  recipes: VersionedRecipe[];
  recipeVersions: RecipeSnapshot[];
  ingredients: LabIngredient[];
  onVersionsUpdated: (updatedRecipe: VersionedRecipe, updatedVersionsForRecipe: RecipeSnapshot[]) => void;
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

export function AdminRecipeVersionControl({
  authToken,
  recipes,
  recipeVersions,
  ingredients,
  onVersionsUpdated,
}: AdminRecipeVersionControlProps) {
  const shouldReduceMotion = useReducedMotion();

  const [selectedRecipeId, setSelectedRecipeId] = useState<string>(recipes[0]?.id || '');
  const activeRecipe = recipes.find((r) => r.id === selectedRecipeId) || recipes[0];

  const [dbVersions, setDbVersions] = useState<RecipeSnapshot[]>(() =>
    recipeVersions.filter((v) => v.recipeId === (recipes[0]?.id || ''))
  );
  const [loadingSnapshots, setLoadingSnapshots] = useState(false);

  // Modal state for Version History & Snapshot Inspector
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [inspectedVersionId, setInspectedVersionId] = useState<string>('');
  const [showCreateForm, setShowCreateForm] = useState(false);

  // Create-snapshot form state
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

  const fetchRecipeSnapshots = useCallback(
    async (recipeId: string) => {
      if (!authToken || !recipeId) return;
      setLoadingSnapshots(true);
      setErrorMsg('');
      try {
        const res = await apiFetch<{
          recipe: VersionedRecipe;
          recipeVersions: RecipeSnapshot[];
        }>(`/api/admin/rd/recipes/${encodeURIComponent(recipeId)}/versions`, {}, authToken);
        setDbVersions(res.recipeVersions);
        onVersionsUpdated(res.recipe, res.recipeVersions);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch recipe snapshots from database.');
      } finally {
        setLoadingSnapshots(false);
      }
    },
    [authToken]
  );

  useEffect(() => {
    if (!activeRecipe) return;
    const initial = recipeVersions.filter((v) => v.recipeId === activeRecipe.id);
    setDbVersions(initial);
    fetchRecipeSnapshots(activeRecipe.id);
  }, [activeRecipe?.id, fetchRecipeSnapshots]);

  // Close modal with Escape key
  useEffect(() => {
    if (!isHistoryModalOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setIsHistoryModalOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isHistoryModalOpen]);

  const currentActiveSnapshot =
    dbVersions.find((v) => v.versionNumber === activeRecipe?.currentVersion) || dbVersions[0];

  const inspectedSnapshot =
    dbVersions.find((v) => v.id === inspectedVersionId) || currentActiveSnapshot || dbVersions[0];

  useEffect(() => {
    if (dbVersions.length === 0) {
      setInspectedVersionId('');
      return;
    }
    if (!dbVersions.some((v) => v.id === inspectedVersionId)) {
      const target =
        dbVersions.find((v) => v.versionNumber === activeRecipe?.currentVersion) || dbVersions[0];
      setInspectedVersionId(target.id);
    }
  }, [dbVersions, activeRecipe?.currentVersion, inspectedVersionId]);

  useEffect(() => {
    if (!activeRecipe) return;
    setVersionNumber(suggestNextVersion(activeRecipe.currentVersion));
    setStatus(activeRecipe.status);
    if (currentActiveSnapshot) {
      setYieldUnits(currentActiveSnapshot.yieldUnits);
      setYieldWeightGrams(currentActiveSnapshot.yieldWeightGrams);
      setBakeTempCelsius(currentActiveSnapshot.bakeTempCelsius);
      setBakeMinutes(currentActiveSnapshot.bakeMinutes);
      setIngredientLines(currentActiveSnapshot.ingredientLines.map((l) => ({ ...l })));
    }
  }, [activeRecipe?.id, activeRecipe?.currentVersion, currentActiveSnapshot?.id]);

  if (!activeRecipe) {
    return (
      <div className="rounded-xl border border-sand bg-cream p-6 text-xs text-cocoa">
        No Product Lab recipes available in the database yet.
      </div>
    );
  }

  function openHistoryModalForSnapshot(snapshotId?: string) {
    if (snapshotId) {
      setInspectedVersionId(snapshotId);
    }
    setIsHistoryModalOpen(true);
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
      setErrorMsg('Please enter snapshot notes describing this version (at least 3 characters).');
      return;
    }

    setSavingSnapshot(true);
    setErrorMsg('');
    setFeedbackMsg('');

    try {
      const res = await apiFetch<{
        snapshot: RecipeSnapshot;
        recipe: VersionedRecipe;
        recipeVersions: RecipeSnapshot[];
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

      setDbVersions(res.recipeVersions);
      setInspectedVersionId(res.snapshot.id);
      onVersionsUpdated(res.recipe, res.recipeVersions);
      setChangelog('');
      setShowCreateForm(false);
      setFeedbackMsg(`Saved snapshot ${res.snapshot.versionNumber} to the database.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save recipe snapshot.');
    } finally {
      setSavingSnapshot(false);
    }
  }

  async function handleRestoreSnapshot(snapshot: RecipeSnapshot) {
    setRestoringVersionId(snapshot.id);
    setErrorMsg('');
    setFeedbackMsg('');

    try {
      const res = await apiFetch<{
        recipe: VersionedRecipe;
        restoredVersion: RecipeSnapshot;
      }>(
        `/api/admin/rd/recipes/${encodeURIComponent(activeRecipe.id)}/restore`,
        {
          method: 'POST',
          body: JSON.stringify({
            versionId: snapshot.id,
            restoreNote: restoreNoteInput.trim(),
          }),
        },
        authToken
      );

      onVersionsUpdated(res.recipe, dbVersions);
      setRestoreNoteInput('');
      setInspectedVersionId(snapshot.id);
      setFeedbackMsg(
        `Restored snapshot ${res.restoredVersion.versionNumber} as the active formulation for ${res.recipe.title}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to restore selected snapshot.');
    } finally {
      setRestoringVersionId(null);
    }
  }

  const totalInspectedIngredientQty = inspectedSnapshot
    ? inspectedSnapshot.ingredientLines.reduce((sum, line) => sum + line.quantity, 0)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header & Primary Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-semibold text-espresso flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-caramel" aria-hidden="true" />
            <span>Recipe Snapshot & Version Control</span>
          </h2>
          <p className="text-xs text-cocoa">
            Capture formulation snapshots before modifications, browse version history with timestamps and notes in a modal, and restore any prior state.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="admin-rvc-recipe-select" className="sr-only">
            Select recipe
          </label>
          <select
            id="admin-rvc-recipe-select"
            value={activeRecipe.id}
            onChange={(e) => {
              setSelectedRecipeId(e.target.value);
              setFeedbackMsg('');
              setErrorMsg('');
            }}
            className="min-w-[230px] px-3 py-2 text-xs rounded-lg border border-sand bg-cream text-espresso focus:outline-none focus:border-caramel"
          >
            {recipes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.title} ({r.currentVersion})
              </option>
            ))}
          </select>

          <button
            type="button"
            disabled={loadingSnapshots}
            onClick={() => fetchRecipeSnapshots(activeRecipe.id)}
            className="h-9 px-3 rounded-lg border border-sand bg-cream text-xs font-medium text-espresso hover:border-caramel hover:bg-beige/50 disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-caramel ${loadingSnapshots ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Sync DB</span>
          </button>

          <button
            type="button"
            onClick={() => openHistoryModalForSnapshot()}
            className="h-9 px-3.5 rounded-lg border border-espresso bg-cream text-xs font-medium text-espresso hover:bg-beige/60 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-caramel" aria-hidden="true" />
            <span>Version History ({dbVersions.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCreateForm((prev) => !prev)}
            className="h-9 px-3.5 rounded-lg bg-espresso text-cream text-xs font-medium hover:bg-caramel transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showCreateForm ? 'Close Form' : 'Save Snapshot'}</span>
          </button>
        </div>
      </div>

      {/* Active Formulation Summary Card */}
      <div className="rounded-xl border border-sand bg-beige/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-espresso font-semibold">
            <span>{activeRecipe.title}</span>
            <span className="text-muted-cocoa font-normal">·</span>
            <span className="font-mono text-caramel-dark">Active: {activeRecipe.currentVersion}</span>
            <span className="text-muted-cocoa font-normal">·</span>
            <span>Stage: {activeRecipe.status}</span>
          </div>
          <div className="text-muted-cocoa">
            {activeRecipe.fssaiCategoryCode} · Validated shelf life {activeRecipe.validatedShelfLifeHours}h · {activeRecipe.storageTempNote}
          </div>
          {activeRecipe.lastRestoreNote && (
            <div className="text-[11px] text-cocoa">
              Last restore: {activeRecipe.lastRestoreNote} ({formatTimestamp(activeRecipe.lastRestoredAt)})
            </div>
          )}
        </div>
        <div className="font-mono text-xs text-muted-cocoa tabular-nums shrink-0 flex flex-col sm:items-end gap-1">
          <span>
            {dbVersions.length} {dbVersions.length === 1 ? 'snapshot' : 'snapshots'} in DB
          </span>
          {loadingSnapshots && <InlineShimmerBar className="w-24" />}
        </div>
      </div>

      {/* Feedback & Error Notices */}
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

      {/* Collapsible Save Snapshot Form */}
      <AnimatePresence>
        {showCreateForm && (
          <motion.form
            onSubmit={handleSaveSnapshot}
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="rounded-xl border border-caramel/50 bg-cream p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-sand pb-3">
              <div>
                <h3 className="font-display text-xl font-semibold text-espresso">
                  Capture Formulation Snapshot
                </h3>
                <p className="text-[11px] text-muted-cocoa">
                  Record current or upcoming recipe parameters before modifying production batches.
                </p>
              </div>
              <span className="font-mono text-xs text-muted-cocoa">
                Base: {activeRecipe.currentVersion}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
              <label className="space-y-1 lg:col-span-1">
                <span className="text-muted-cocoa block">Version Tag</span>
                <input
                  type="text"
                  maxLength={24}
                  value={versionNumber}
                  onChange={(e) => setVersionNumber(e.target.value)}
                  placeholder="e.g., v2.5"
                  className="w-full px-3 py-2 rounded-lg border border-sand bg-cream text-espresso font-mono"
                />
              </label>
              <label className="space-y-1 lg:col-span-1">
                <span className="text-muted-cocoa block">Stage</span>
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

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-espresso">Ingredient Lines</span>
                <button
                  type="button"
                  onClick={addIngredientLine}
                  className="text-xs font-medium text-caramel hover:text-caramel-dark inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Ingredient</span>
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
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

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
              <label className="lg:col-span-9 block space-y-1 text-xs">
                <span className="text-muted-cocoa block">Snapshot Notes / Changelog *</span>
                <input
                  type="text"
                  required
                  maxLength={400}
                  value={changelog}
                  onChange={(e) => setChangelog(e.target.value)}
                  placeholder="e.g., Baseline snapshot prior to adjusting dark cocoa butter ratio"
                  className="w-full px-3 py-2 rounded-lg border border-sand bg-cream text-espresso placeholder:text-muted-cocoa focus:outline-none focus:border-caramel"
                />
              </label>

              <button
                type="submit"
                disabled={savingSnapshot}
                className="lg:col-span-3 h-9 px-4 rounded-lg bg-espresso text-cream text-xs font-medium hover:bg-caramel disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{savingSnapshot ? 'Saving...' : 'Save Snapshot'}</span>
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Compact Snapshot List Overview with Quick View Modal & Restore Triggers */}
      <div className="rounded-xl border border-sand bg-cream divide-y divide-sand/70">
        {dbVersions.length === 0 ? (
          <div className="p-6 text-xs text-cocoa">
            No snapshots stored for this recipe yet. Click Save Snapshot above to capture a baseline.
          </div>
        ) : (
          dbVersions.map((ver) => {
            const isCurrent = ver.versionNumber === activeRecipe.currentVersion;
            const isRestoring = restoringVersionId === ver.id;
            return (
              <div
                key={ver.id}
                className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-espresso">
                      {ver.versionNumber}
                    </span>
                    {isCurrent && (
                      <span className="text-[11px] font-semibold text-caramel-dark">
                        · Active Formulation
                      </span>
                    )}
                    <span className="text-muted-cocoa">·</span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-muted-cocoa">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      <span>{formatTimestamp(ver.createdAt)}</span>
                    </span>
                    {ver.approvedBy && (
                      <>
                        <span className="text-muted-cocoa">·</span>
                        <span className="text-[11px] text-muted-cocoa">By {ver.approvedBy}</span>
                      </>
                    )}
                  </div>
                  <p className="text-cocoa leading-relaxed">{ver.changelog}</p>
                  <div className="font-mono text-[11px] text-muted-cocoa tabular-nums">
                    Yield: {ver.yieldUnits} units ({ver.yieldWeightGrams}g) · Bake: {ver.bakeTempCelsius}°C / {ver.bakeMinutes}m
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openHistoryModalForSnapshot(ver.id)}
                    className="h-8 px-3 rounded-lg border border-sand bg-cream text-xs font-medium text-espresso hover:border-caramel hover:bg-beige/50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5 text-caramel" aria-hidden="true" />
                    <span>View Details</span>
                  </button>
                  {!isCurrent && (
                    <button
                      type="button"
                      disabled={isRestoring}
                      onClick={() => handleRestoreSnapshot(ver)}
                      className="h-8 px-3 rounded-lg bg-espresso text-cream text-xs font-medium hover:bg-caramel disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{isRestoring ? 'Restoring...' : 'Restore'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modal-based Version History, Snapshot Inspector & Restore UI */}
      <AnimatePresence>
        {isHistoryModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-espresso/55 backdrop-blur-xs p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rvc-modal-title"
            onClick={(e) => {
              if (e.target === e.currentTarget) setIsHistoryModalOpen(false);
            }}
          >
            <motion.div
              initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.99 }}
              transition={{ duration: 0.18 }}
              className="relative w-full max-w-5xl bg-cream rounded-2xl border border-sand shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-sand bg-beige/45">
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-caramel-dark">
                    Product Lab · Recipe Version History
                  </div>
                  <h3
                    id="rvc-modal-title"
                    className="font-display text-2xl font-semibold text-espresso truncate"
                  >
                    {activeRecipe.title} — Active {activeRecipe.currentVersion}
                  </h3>
                </div>

                <button
                  type="button"
                  onClick={() => setIsHistoryModalOpen(false)}
                  aria-label="Close version history modal"
                  className="w-9 h-9 rounded-full border border-sand bg-cream text-espresso hover:border-caramel inline-flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Modal Feedback / Error Bar */}
              {(feedbackMsg || errorMsg) && (
                <div className="px-6 pt-3">
                  {feedbackMsg && (
                    <div
                      role="status"
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs text-emerald-900 flex items-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{feedbackMsg}</span>
                    </div>
                  )}
                  {errorMsg && (
                    <div
                      role="alert"
                      className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-800 mt-2"
                    >
                      {errorMsg}
                    </div>
                  )}
                </div>
              )}

              {/* Modal Body: Version History List + Detailed Snapshot Viewer */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Snapshot List */}
                  <div className="lg:col-span-5 space-y-2.5">
                    <div className="flex items-center justify-between text-xs pb-1">
                      <span className="font-semibold text-espresso">
                        All Saved Snapshots ({dbVersions.length})
                      </span>
                      <span className="font-mono text-[11px] text-muted-cocoa">Newest first</span>
                    </div>

                    <div className="space-y-2.5" role="listbox" aria-label="Recipe version history">
                      {dbVersions.map((ver) => {
                        const isCurrent = ver.versionNumber === activeRecipe.currentVersion;
                        const isSelected = inspectedSnapshot?.id === ver.id;
                        const isRestoring = restoringVersionId === ver.id;

                        return (
                          <div
                            key={ver.id}
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => setInspectedVersionId(ver.id)}
                            className={`rounded-xl border p-4 space-y-2 text-xs transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-espresso bg-beige/65'
                                : isCurrent
                                ? 'border-caramel/60 bg-beige/30 hover:border-caramel'
                                : 'border-sand bg-cream hover:border-caramel/60'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-semibold text-sm text-espresso">
                                  {ver.versionNumber}
                                </span>
                                {isCurrent && (
                                  <span className="text-[11px] font-semibold text-caramel-dark">
                                    · Active
                                  </span>
                                )}
                              </div>
                              <span className="inline-flex items-center gap-1 text-[11px] text-muted-cocoa">
                                <Clock className="w-3 h-3" aria-hidden="true" />
                                <span>{formatTimestamp(ver.createdAt)}</span>
                              </span>
                            </div>

                            <p className="text-cocoa leading-relaxed">{ver.changelog}</p>

                            <div className="flex items-center justify-between gap-2 pt-1 border-t border-sand/60">
                              <span className="font-mono text-[11px] text-muted-cocoa tabular-nums">
                                {ver.yieldUnits} units · {ver.yieldWeightGrams}g
                              </span>
                              {!isCurrent ? (
                                <button
                                  type="button"
                                  disabled={isRestoring}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleRestoreSnapshot(ver);
                                  }}
                                  className="h-7 px-2.5 rounded-md bg-espresso text-cream text-[11px] font-medium hover:bg-caramel disabled:opacity-50 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                  <span>{isRestoring ? 'Restoring...' : 'Restore'}</span>
                                </button>
                              ) : (
                                <span className="text-[11px] text-emerald-800 font-medium">
                                  Current State
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Selected Snapshot Inspector */}
                  <div className="lg:col-span-7">
                    {inspectedSnapshot ? (
                      <div className="rounded-xl border border-sand bg-beige/20 p-5 space-y-5">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-sand pb-4">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-2xl font-semibold text-espresso">
                                {inspectedSnapshot.versionNumber}
                              </span>
                              {inspectedSnapshot.versionNumber === activeRecipe.currentVersion ? (
                                <span className="text-xs font-medium text-emerald-800">
                                  · Currently Active
                                </span>
                              ) : (
                                <span className="text-xs text-muted-cocoa">
                                  · Saved Snapshot
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-muted-cocoa">
                              {formatTimestamp(inspectedSnapshot.createdAt)}
                              {inspectedSnapshot.approvedBy
                                ? ` · Recorded by ${inspectedSnapshot.approvedBy}`
                                : ''}
                            </div>
                          </div>

                          {inspectedSnapshot.versionNumber !== activeRecipe.currentVersion && (
                            <button
                              type="button"
                              disabled={restoringVersionId === inspectedSnapshot.id}
                              onClick={() => handleRestoreSnapshot(inspectedSnapshot)}
                              className="h-9 px-4 rounded-lg bg-espresso text-cream text-xs font-medium hover:bg-caramel disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {restoringVersionId === inspectedSnapshot.id
                                  ? 'Restoring...'
                                  : 'Restore'}
                              </span>
                            </button>
                          )}
                        </div>

                        <div className="space-y-1">
                          <div className="text-[11px] font-medium text-muted-cocoa">
                            Snapshot Notes
                          </div>
                          <p className="text-xs text-espresso leading-relaxed bg-cream rounded-lg border border-sand/80 p-3.5">
                            {inspectedSnapshot.changelog}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                          <div className="rounded-lg border border-sand/80 bg-cream p-3">
                            <div className="text-[11px] text-muted-cocoa flex items-center gap-1">
                              <Scale className="w-3 h-3 text-caramel" aria-hidden="true" />
                              <span>Batch Yield</span>
                            </div>
                            <div className="font-mono text-base font-semibold text-espresso tabular-nums mt-1">
                              {inspectedSnapshot.yieldUnits} units
                            </div>
                          </div>
                          <div className="rounded-lg border border-sand/80 bg-cream p-3">
                            <div className="text-[11px] text-muted-cocoa">Batch Weight</div>
                            <div className="font-mono text-base font-semibold text-espresso tabular-nums mt-1">
                              {inspectedSnapshot.yieldWeightGrams}g
                            </div>
                          </div>
                          <div className="rounded-lg border border-sand/80 bg-cream p-3">
                            <div className="text-[11px] text-muted-cocoa flex items-center gap-1">
                              <Flame className="w-3 h-3 text-caramel" aria-hidden="true" />
                              <span>Oven Temp</span>
                            </div>
                            <div className="font-mono text-base font-semibold text-espresso tabular-nums mt-1">
                              {inspectedSnapshot.bakeTempCelsius}°C
                            </div>
                          </div>
                          <div className="rounded-lg border border-sand/80 bg-cream p-3">
                            <div className="text-[11px] text-muted-cocoa">Bake Time</div>
                            <div className="font-mono text-base font-semibold text-espresso tabular-nums mt-1">
                              {inspectedSnapshot.bakeMinutes} min
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-espresso">
                              Formulation Ingredients
                            </span>
                            <span className="font-mono text-[11px] text-muted-cocoa tabular-nums">
                              {inspectedSnapshot.ingredientLines.length} items
                            </span>
                          </div>
                          <div className="rounded-lg border border-sand bg-cream overflow-hidden">
                            <table className="w-full text-xs">
                              <thead className="bg-beige/50 text-left text-[11px] text-muted-cocoa border-b border-sand">
                                <tr>
                                  <th className="py-2 px-3 font-medium">Ingredient</th>
                                  <th className="py-2 px-3 font-medium text-right">Quantity</th>
                                  <th className="py-2 px-3 font-medium text-right">Share</th>
                                  {currentActiveSnapshot &&
                                    currentActiveSnapshot.id !== inspectedSnapshot.id && (
                                      <th className="py-2 px-3 font-medium text-right">vs Active</th>
                                    )}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-sand/60">
                                {inspectedSnapshot.ingredientLines.map((line) => {
                                  const ing = ingredients.find((i) => i.id === line.ingredientId);
                                  const sharePct =
                                    totalInspectedIngredientQty > 0
                                      ? ((line.quantity / totalInspectedIngredientQty) * 100).toFixed(1)
                                      : '0.0';
                                  const activeLine = currentActiveSnapshot?.ingredientLines.find(
                                    (al) => al.ingredientId === line.ingredientId
                                  );
                                  const delta =
                                    activeLine !== undefined
                                      ? Math.round((line.quantity - activeLine.quantity) * 100) / 100
                                      : null;

                                  return (
                                    <tr key={line.ingredientId}>
                                      <td className="py-2.5 px-3 text-espresso font-medium">
                                        {ing?.name || line.ingredientId}
                                      </td>
                                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-espresso">
                                        {line.quantity} {ing?.unit || 'g'}
                                      </td>
                                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-muted-cocoa">
                                        {sharePct}%
                                      </td>
                                      {currentActiveSnapshot &&
                                        currentActiveSnapshot.id !== inspectedSnapshot.id && (
                                          <td className="py-2.5 px-3 text-right font-mono tabular-nums text-cocoa">
                                            {delta === null
                                              ? 'New'
                                              : delta === 0
                                              ? 'Same'
                                              : `${delta > 0 ? '+' : ''}${delta}${ing?.unit || 'g'}`}
                                          </td>
                                        )}
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {inspectedSnapshot.versionNumber !== activeRecipe.currentVersion && (
                          <div className="pt-2 border-t border-sand/80 flex flex-col sm:flex-row sm:items-center gap-3">
                            <input
                              type="text"
                              maxLength={160}
                              value={restoreNoteInput}
                              onChange={(e) => setRestoreNoteInput(e.target.value)}
                              placeholder={`Optional restore note for ${inspectedSnapshot.versionNumber}...`}
                              aria-label="Restore reason note"
                              className="flex-1 px-3 py-2 text-xs rounded-lg border border-sand bg-cream text-espresso placeholder:text-muted-cocoa focus:outline-none focus:border-caramel"
                            />
                            <button
                              type="button"
                              disabled={restoringVersionId === inspectedSnapshot.id}
                              onClick={() => handleRestoreSnapshot(inspectedSnapshot)}
                              className="h-9 px-4 rounded-lg border border-espresso bg-cream text-xs font-medium text-espresso hover:bg-espresso hover:text-cream disabled:opacity-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {restoringVersionId === inspectedSnapshot.id
                                  ? 'Restoring...'
                                  : `Restore ${inspectedSnapshot.versionNumber}`}
                              </span>
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-sand bg-cream p-6 text-xs text-cocoa">
                        Select any snapshot on the left to view its ingredients, bake temperatures, and restore controls.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
