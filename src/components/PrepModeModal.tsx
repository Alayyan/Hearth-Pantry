import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChefHat,
  Clock,
  Minus,
  Plus,
  RotateCcw,
  Search,
  ShoppingBasket,
  Timer,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { useKitchenData } from '../context/KitchenDataContext';
import {
  buildBatchPrepPlan,
  getTodayDayKey,
  PREP_WEEK_DAYS,
  type BatchedPrepItem,
  type PrepRecipeSelection,
} from '../data/prepMode';
import { speakText } from '../hooks/useKitchenVoice';
import type { MealSlotType, Recipe } from '../types';

interface PrepModeModalProps {
  isOpen: boolean;
  initialDayKey?: string;
  onClose: () => void;
  onStartTimer: (seconds: number, label: string) => void;
  onGoToGroceries: () => void;
}

const MEAL_SLOTS: MealSlotType[] = ['Breakfast', 'Lunch', 'Dinner'];
const PREP_CHECKS_STORAGE_KEY = 'hearth_pantry_prep_checks_v1';

function getTodayDateStamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function loadCheckedIdsForToday(): Record<string, boolean> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(PREP_CHECKS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as { date?: string; checks?: Record<string, boolean> };
    if (parsed.date === getTodayDateStamp() && parsed.checks && typeof parsed.checks === 'object') {
      return parsed.checks;
    }
    return {};
  } catch {
    return {};
  }
}

export const PrepModeModal: React.FC<PrepModeModalProps> = ({
  isOpen,
  initialDayKey,
  onClose,
  onStartTimer,
  onGoToGroceries,
}) => {
  const { allRecipes, activeSlots, profile, generateGroceriesFromRecipes, showToast } =
    useKitchenData();

  const todayKey = useMemo(() => getTodayDayKey(), []);

  const recipeMap = useMemo(() => {
    const map = new Map<string, Recipe>();
    for (const r of allRecipes) map.set(r.id, r);
    return map;
  }, [allRecipes]);

  // Count how many planned meals exist per weekday
  const dayPlannedCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const day of PREP_WEEK_DAYS) {
      counts[day.key] = MEAL_SLOTS.filter((meal) => Boolean(activeSlots[`${day.key}_${meal}`])).length;
    }
    return counts;
  }, [activeSlots]);

  const buildSelectionsForDay = (dayKey: string): PrepRecipeSelection[] => {
    const list: PrepRecipeSelection[] = [];
    for (const meal of MEAL_SLOTS) {
      const slotKey = `${dayKey}_${meal}`;
      const entry = activeSlots[slotKey];
      if (!entry) continue;
      const recipe = recipeMap.get(entry.recipeId);
      if (recipe) {
        list.push({
          key: slotKey,
          recipe,
          servings: Math.max(1, entry.servings || recipe.servings),
          mealLabel: meal,
        });
      }
    }
    return list;
  };

  // Pick initial day: explicit prop > today (if planned) > first planned day > today
  const resolveInitialDay = (): string => {
    if (initialDayKey) return initialDayKey;
    if ((dayPlannedCounts[todayKey] || 0) > 0) return todayKey;
    const firstPlanned = PREP_WEEK_DAYS.find((d) => (dayPlannedCounts[d.key] || 0) > 0);
    return firstPlanned ? firstPlanned.key : todayKey;
  };

  const [selectedDayKey, setSelectedDayKey] = useState<string>(resolveInitialDay);
  const [selections, setSelections] = useState<PrepRecipeSelection[]>(() =>
    buildSelectionsForDay(resolveInitialDay())
  );
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(loadCheckedIdsForToday);
  const [statusFilter, setStatusFilter] = useState<'all' | 'remaining' | 'done'>('all');
  const [onlyShared, setOnlyShared] = useState(false);
  const [showAddPicker, setShowAddPicker] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');

  // Sync whenever modal opens with a specific day
  useEffect(() => {
    if (!isOpen) return;
    const nextDay = resolveInitialDay();
    setSelectedDayKey(nextDay);
    const loaded = buildSelectionsForDay(nextDay);
    setSelections(loaded);
    setShowAddPicker(loaded.length === 0);
    setPickerQuery('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialDayKey]);

  // Persist checked prep tasks for today
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(
        PREP_CHECKS_STORAGE_KEY,
        JSON.stringify({ date: getTodayDateStamp(), checks: checkedMap })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [checkedMap]);

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const plan = useMemo(
    () => buildBatchPrepPlan(selections, profile.pantryIngredients),
    [selections, profile.pantryIngredients]
  );

  const completedCount = useMemo(
    () => plan.allItems.filter((item) => Boolean(checkedMap[item.id])).length,
    [plan.allItems, checkedMap]
  );

  const progressPercent =
    plan.totalItems > 0 ? Math.round((completedCount / plan.totalItems) * 100) : 0;

  const filteredStations = useMemo(() => {
    return plan.stations
      .map((station) => {
        const items = station.items.filter((item) => {
          const isDone = Boolean(checkedMap[item.id]);
          if (statusFilter === 'remaining' && isDone) return false;
          if (statusFilter === 'done' && !isDone) return false;
          if (onlyShared && item.recipeCount < 2) return false;
          return true;
        });
        return { ...station, items };
      })
      .filter((station) => station.items.length > 0);
  }, [plan.stations, checkedMap, statusFilter, onlyShared]);

  const pickerMatches = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    if (!q) return allRecipes.slice(0, 40);
    const out: Recipe[] = [];
    for (const r of allRecipes) {
      if (
        r.title.toLowerCase().includes(q) ||
        r.cuisine.toLowerCase().includes(q) ||
        r.course.toLowerCase().includes(q) ||
        r.dietaryTags.some((t) => t.toLowerCase().includes(q))
      ) {
        out.push(r);
        if (out.length >= 40) break;
      }
    }
    return out;
  }, [allRecipes, pickerQuery]);

  if (!isOpen) return null;

  const handleSelectDay = (dayKey: string) => {
    setSelectedDayKey(dayKey);
    const nextSelections = buildSelectionsForDay(dayKey);
    setSelections(nextSelections);
    if (nextSelections.length === 0) {
      setShowAddPicker(true);
    }
  };

  const handleAdjustServings = (selectionKey: string, delta: number) => {
    setSelections((prev) =>
      prev.map((sel) =>
        sel.key === selectionKey
          ? { ...sel, servings: Math.max(1, Math.min(24, sel.servings + delta)) }
          : sel
      )
    );
  };

  const handleRemoveSelection = (selectionKey: string) => {
    setSelections((prev) => prev.filter((sel) => sel.key !== selectionKey));
  };

  const handleAddRecipeToBatch = (recipe: Recipe) => {
    const alreadyExists = selections.find((sel) => sel.recipe.id === recipe.id);
    if (alreadyExists) {
      handleAdjustServings(alreadyExists.key, recipe.servings);
      showToast(`Increased servings for ${recipe.title} in Prep Mode.`);
      return;
    }
    setSelections((prev) => [
      ...prev,
      {
        key: `custom_${recipe.id}_${Date.now()}`,
        recipe,
        servings: recipe.servings,
        mealLabel: recipe.course,
      },
    ]);
    showToast(`Added ${recipe.title} to your prep batch.`);
  };

  const handleToggleItem = (itemId: string) => {
    setCheckedMap((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }));
  };

  const handleResetChecks = () => {
    setCheckedMap({});
    showToast('Prep checklist reset.');
  };

  const handleReadNextTask = () => {
    const nextItem: BatchedPrepItem | undefined = plan.allItems.find(
      (item) => !checkedMap[item.id]
    );
    if (!nextItem) {
      speakText('All prep tasks are complete. You are ready to cook.');
      showToast('All prep tasks are complete.');
      return;
    }
    const splitText =
      nextItem.recipeCount > 1
        ? ` Split across ${nextItem.recipeBreakdown
            .map((b) => `${b.quantityText} for ${b.mealLabel}`)
            .join(', and ')}.`
        : '';
    const spoken = `Next prep task: ${nextItem.prepAction}, ${nextItem.displayQuantity} ${nextItem.name}.${splitText}`;
    speakText(spoken);
    showToast(`Reading: ${nextItem.displayQuantity} ${nextItem.name}`);
  };

  const handleStartPrepTimer = () => {
    const minutes = Math.min(30, Math.max(5, plan.estimatedMinutes || 10));
    onStartTimer(minutes * 60, `Batch Prep (${minutes} min)`);
    showToast(`Started ${minutes}-minute batch prep timer.`);
  };

  const handleAddMissingToGroceries = async () => {
    if (selections.length === 0) return;
    const entries = selections.map((sel) => ({
      recipe: sel.recipe,
      servingsMultiplier: sel.recipe.servings > 0 ? sel.servings / sel.recipe.servings : 1,
    }));
    const added = await generateGroceriesFromRecipes(entries, true);
    if (added > 0) {
      onGoToGroceries();
    }
  };

  const activeDayMeta = PREP_WEEK_DAYS.find((d) => d.key === selectedDayKey);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/60 flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prep-mode-title"
    >
      <div className="w-full max-w-5xl max-h-[94vh] bg-[#F6F7FB] border border-[#CBD5E1] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="bg-white border-b border-[#CBD5E1] px-5 sm:px-6 py-4 flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#047857]">
              <ChefHat className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold uppercase tracking-wider">
                Mise en Place · Batch Prep Studio
              </span>
            </div>
            <h2
              id="prep-mode-title"
              className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]"
            >
              Prep Mode{activeDayMeta ? ` — ${activeDayMeta.label}` : ''}
            </h2>
            <p className="text-sm text-[#334155] font-mono tabular-nums">
              {selections.length === 0
                ? 'Choose a planned day or add recipes below to group ingredients.'
                : `${selections.length} ${selections.length === 1 ? 'recipe' : 'recipes'} · ${plan.totalItems} grouped tasks${
                    plan.sharedItemCount > 0 ? ` · ${plan.sharedItemCount} shared` : ''
                  } · ~${plan.estimatedMinutes} min est.`}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Prep Mode"
            className="min-w-[44px] min-h-[44px] rounded-lg border border-[#CBD5E1] bg-white text-[#334155] hover:text-[#0F172A] hover:border-[#0F172A] flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Workspace */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
          {/* Day Picker & Selected Recipes Section */}
          <section className="bg-white border border-[#CBD5E1] rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Load planned day">
                {PREP_WEEK_DAYS.map((day) => {
                  const count = dayPlannedCounts[day.key] || 0;
                  const active = selectedDayKey === day.key;
                  const isToday = day.key === todayKey;
                  return (
                    <button
                      key={day.key}
                      type="button"
                      onClick={() => handleSelectDay(day.key)}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#0F172A] border-[#0F172A] text-white'
                          : count > 0
                            ? 'bg-[#ECFDF5] border-[#047857]/30 text-[#0F172A] hover:border-[#047857]'
                            : 'bg-[#F6F7FB] border-[#CBD5E1] text-[#334155] hover:border-[#0F172A]'
                      }`}
                    >
                      <span>{day.short}</span>
                      {isToday && !active && (
                        <span className="ml-1 text-[11px] text-[#047857] font-semibold">Today</span>
                      )}
                      {count > 0 && (
                        <span
                          className={`ml-1.5 font-mono tabular-nums text-xs ${
                            active ? 'text-[#A7F3D0]' : 'text-[#047857]'
                          }`}
                        >
                          ({count})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowAddPicker((prev) => !prev)}
                className={`inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
                  showAddPicker
                    ? 'bg-[#047857] border-[#047857] text-white'
                    : 'bg-white border-[#047857] text-[#047857] hover:bg-[#ECFDF5]'
                }`}
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{showAddPicker ? 'Hide Recipe Picker' : 'Add Recipe to Batch'}</span>
              </button>
            </div>

            {/* Selected Recipes Strip */}
            {selections.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {selections.map((sel) => (
                  <div
                    key={sel.key}
                    className="rounded-lg border border-[#CBD5E1] bg-[#F6F7FB] p-3 flex flex-col justify-between gap-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#047857] uppercase tracking-wide">
                          {sel.mealLabel}
                        </p>
                        <p className="text-sm font-semibold text-[#0F172A] leading-snug line-clamp-2">
                          {sel.recipe.title}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveSelection(sel.key)}
                        aria-label={`Remove ${sel.recipe.title} from prep batch`}
                        className="p-1.5 rounded-md text-[#334155] hover:text-[#BE123C] hover:bg-white shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#CBD5E1]">
                      <span className="text-xs text-[#334155] font-mono tabular-nums">
                        {sel.recipe.ingredients.length} ingredients
                      </span>
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleAdjustServings(sel.key, -1)}
                          aria-label={`Decrease servings for ${sel.recipe.title}`}
                          className="w-8 h-8 rounded-md border border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#047857] flex items-center justify-center"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="text-xs font-mono tabular-nums font-semibold text-[#0F172A] min-w-[54px] text-center">
                          {sel.servings} serv
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAdjustServings(sel.key, 1)}
                          aria-label={`Increase servings for ${sel.recipe.title}`}
                          className="w-8 h-8 rounded-md border border-[#CBD5E1] bg-white text-[#0F172A] hover:border-[#047857] flex items-center justify-center"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-[#CBD5E1] bg-[#F6F7FB] p-5 text-center space-y-2">
                <p className="text-sm font-medium text-[#0F172A]">
                  No meals scheduled for {activeDayMeta?.label || 'this day'} yet.
                </p>
                <p className="text-sm text-[#334155]">
                  Pick any recipes below to combine their chopping, rinsing, and measuring into one streamlined prep checklist.
                </p>
              </div>
            )}

            {/* Inline Recipe Search Picker (capped at 40 matches for instant responsiveness) */}
            {showAddPicker && (
              <div className="border-t border-[#CBD5E1] pt-4 space-y-3">
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[#334155] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={pickerQuery}
                    onChange={(e) => setPickerQuery(e.target.value)}
                    placeholder="Search 10,000+ recipes to add to today's batch prep (e.g., lentil, curry, tofu, Sri Lankan)..."
                    aria-label="Search recipes to add to batch prep"
                    className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] bg-[#F6F7FB] pl-10 pr-4 text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:border-[#047857]"
                  />
                </div>

                <div className="max-h-56 overflow-y-auto rounded-lg border border-[#CBD5E1] divide-y divide-[#CBD5E1] bg-white">
                  {pickerMatches.length === 0 ? (
                    <p className="px-4 py-5 text-sm text-[#334155] text-center">
                      No matching recipes found for "{pickerQuery}".
                    </p>
                  ) : (
                    pickerMatches.map((r) => {
                      const alreadyInBatch = selections.some((s) => s.recipe.id === r.id);
                      return (
                        <div
                          key={r.id}
                          className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F6F7FB]"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0F172A] truncate">
                              {r.title}
                            </p>
                            <p className="text-xs text-[#334155]">
                              {r.cuisine} · {r.course} · {r.ingredients.length} ingredients ·{' '}
                              {r.prepMinutes}m prep
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleAddRecipeToBatch(r)}
                            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 transition-colors ${
                              alreadyInBatch
                                ? 'bg-[#ECFDF5] border-[#047857] text-[#047857]'
                                : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:border-[#047857] hover:text-[#047857]'
                            }`}
                          >
                            {alreadyInBatch ? '+ Add More' : '+ Add to Prep'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Progress, Filters & Kitchen Counter Actions */}
          {plan.totalItems > 0 && (
            <>
              <section className="bg-white border border-[#CBD5E1] rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-baseline gap-3">
                      <span className="font-serif text-lg font-semibold text-[#0F172A]">
                        Prep Progress
                      </span>
                      <span className="font-mono tabular-nums text-sm font-semibold text-[#047857]">
                        {completedCount} / {plan.totalItems} done ({progressPercent}%)
                      </span>
                    </div>
                    <p className="text-xs text-[#334155]">
                      {plan.mergedSavingsCount > 0
                        ? `Combined ${plan.rawIngredientCount} recipe ingredients into ${plan.totalItems} batched steps (${plan.sharedItemCount} shared across multiple meals).`
                        : `${plan.totalItems} organized mise-en-place tasks · ${plan.pantryReadyCount} in your pantry, ${plan.missingCount} to pick up.`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleReadNextTask}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white text-sm font-medium text-[#0F172A] hover:border-[#047857] transition-colors whitespace-nowrap"
                    >
                      <Volume2 className="w-4 h-4 text-[#047857]" aria-hidden="true" />
                      <span>Read Next</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleStartPrepTimer}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white text-sm font-medium text-[#0F172A] hover:border-[#047857] transition-colors whitespace-nowrap"
                    >
                      <Timer className="w-4 h-4 text-[#047857]" aria-hidden="true" />
                      <span>Start {Math.min(30, Math.max(5, plan.estimatedMinutes))}m Timer</span>
                    </button>

                    {plan.missingCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleAddMissingToGroceries()}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] transition-colors whitespace-nowrap"
                      >
                        <ShoppingBasket className="w-4 h-4" aria-hidden="true" />
                        <span>Add {plan.missingCount} Missing to Groceries</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Clean Progress Track */}
                <div className="w-full h-2.5 rounded-full bg-[#EAEFF7] overflow-hidden">
                  <div
                    className="h-full bg-[#047857] transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                {/* Filter Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {(['all', 'remaining', 'done'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setStatusFilter(tab)}
                        className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors capitalize ${
                          statusFilter === tab
                            ? 'bg-[#0F172A] border-[#0F172A] text-white'
                            : 'bg-[#F6F7FB] border-[#CBD5E1] text-[#0F172A] hover:border-[#0F172A]'
                        }`}
                      >
                        {tab === 'all'
                          ? `All (${plan.totalItems})`
                          : tab === 'remaining'
                            ? `Remaining (${plan.totalItems - completedCount})`
                            : `Done (${completedCount})`}
                      </button>
                    ))}

                    {plan.sharedItemCount > 0 && (
                      <label className="inline-flex items-center gap-2 ml-1 text-xs font-medium text-[#0F172A] cursor-pointer min-h-[36px]">
                        <input
                          type="checkbox"
                          checked={onlyShared}
                          onChange={(e) => setOnlyShared(e.target.checked)}
                          className="w-4 h-4 accent-[#047857] rounded"
                        />
                        <span>Shared across meals only ({plan.sharedItemCount})</span>
                      </label>
                    )}
                  </div>

                  {completedCount > 0 && (
                    <button
                      type="button"
                      onClick={handleResetChecks}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#334155] hover:text-[#0F172A] min-h-[36px]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Reset checks</span>
                    </button>
                  )}
                </div>
              </section>

              {/* Station-by-Station Mise en Place Checklists */}
              {filteredStations.length === 0 ? (
                <div className="bg-white border border-[#CBD5E1] rounded-xl p-8 text-center space-y-2">
                  <p className="font-serif text-lg font-semibold text-[#0F172A]">
                    {statusFilter === 'remaining'
                      ? 'Every prep task is checked off.'
                      : 'No prep tasks match this filter.'}
                  </p>
                  <p className="text-sm text-[#334155]">
                    {statusFilter === 'remaining'
                      ? 'Your ingredients are prepped and portioned for cooking.'
                      : 'Try switching back to All tasks.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {filteredStations.map((station) => {
                    const stationDone = station.items.filter((i) => Boolean(checkedMap[i.id])).length;
                    return (
                      <section
                        key={station.id}
                        className="bg-white border border-[#CBD5E1] rounded-xl overflow-hidden"
                      >
                        <div className="px-5 py-3.5 border-b border-[#CBD5E1] bg-[#F6F7FB] flex flex-wrap items-baseline justify-between gap-2">
                          <div>
                            <h3 className="font-serif text-lg font-semibold text-[#0F172A]">
                              {station.title}
                            </h3>
                            <p className="text-xs text-[#334155]">{station.subtitle}</p>
                          </div>
                          <span className="font-mono tabular-nums text-xs font-medium text-[#334155]">
                            {stationDone} / {station.items.length} done
                          </span>
                        </div>

                        <ul className="divide-y divide-[#CBD5E1]">
                          {station.items.map((item) => {
                            const isDone = Boolean(checkedMap[item.id]);
                            const isShared = item.recipeCount > 1;
                            return (
                              <li key={item.id}>
                                <button
                                  type="button"
                                  onClick={() => handleToggleItem(item.id)}
                                  aria-pressed={isDone}
                                  className={`w-full text-left px-5 py-3.5 min-h-[60px] flex items-start gap-4 transition-colors ${
                                    isDone
                                      ? 'bg-[#F6F7FB]/70 opacity-65'
                                      : isShared
                                        ? 'bg-[#ECFDF5]/55 hover:bg-[#ECFDF5]'
                                        : 'bg-white hover:bg-[#F6F7FB]'
                                  }`}
                                >
                                  <span
                                    className={`mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                                      isDone
                                        ? 'bg-[#047857] border-[#047857] text-white'
                                        : 'bg-white border-[#94A3B8]'
                                    }`}
                                    aria-hidden="true"
                                  >
                                    {isDone && <Check className="w-4 h-4 stroke-[2.5]" />}
                                  </span>

                                  <div className="flex-1 min-w-0 space-y-1">
                                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                                      <p
                                        className={`text-base leading-snug ${
                                          isDone
                                            ? 'line-through text-[#334155]'
                                            : 'text-[#0F172A]'
                                        }`}
                                      >
                                        <span className="font-mono tabular-nums font-semibold text-[#047857] mr-2">
                                          {item.displayQuantity}
                                        </span>
                                        <span className="font-semibold">{item.name}</span>
                                      </p>

                                      <div className="flex items-center gap-3 text-xs shrink-0">
                                        {isShared && (
                                          <span className="font-semibold text-[#047857]">
                                            Shared across {item.recipeCount} meals
                                          </span>
                                        )}
                                        <span
                                          className={
                                            item.inPantry
                                              ? 'text-[#047857] font-medium'
                                              : 'text-[#334155]'
                                          }
                                        >
                                          {item.inPantry ? 'In pantry' : 'Need to buy'}
                                        </span>
                                      </div>
                                    </div>

                                    <p className="text-sm text-[#334155]">
                                      <span className="font-medium text-[#0F172A]">
                                        {item.prepAction}
                                      </span>
                                    </p>

                                    {/* Per-Meal Portioning Breakdown */}
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs text-[#334155]">
                                      {item.recipeBreakdown.map((part) => (
                                        <span
                                          key={part.selectionKey}
                                          className="inline-flex items-baseline gap-1"
                                        >
                                          <span className="font-medium text-[#0F172A]">
                                            {part.mealLabel}:
                                          </span>
                                          <span className="font-mono tabular-nums">
                                            {part.quantityText}
                                          </span>
                                          <span className="truncate max-w-[200px]">
                                            ({part.recipeTitle})
                                          </span>
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>

        {/* Quiet Bottom Footer */}
        <div className="bg-white border-t border-[#CBD5E1] px-5 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#334155] shrink-0">
          <div className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#047857]" aria-hidden="true" />
            <span>
              Tip: Tap any ingredient to check it off. Progress saves automatically for today.
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0F172A] text-white text-sm font-medium hover:bg-[#047857] transition-colors"
          >
            Done Prepping
          </button>
        </div>
      </div>
    </div>
  );
};
