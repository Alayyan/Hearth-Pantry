import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck2,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { useKitchenData } from '../context/KitchenDataContext';
import {
  extractFavoriteSignals,
  requestAiWeeklyPlan,
  type GeneratedMealItem,
  type GeneratedWeeklyPlan,
} from '../data/aiMealPlan';
import type { MealSlotType, Recipe } from '../types';

interface AiMealPlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectRecipe: (recipe: Recipe) => void;
}

type FocusMode = 'balanced' | 'pantry' | 'quick' | 'high_protein';

const WEEK_DAYS: Array<{ key: GeneratedMealItem['day']; label: string; short: string }> = [
  { key: 'mon', label: 'Monday', short: 'Mon' },
  { key: 'tue', label: 'Tuesday', short: 'Tue' },
  { key: 'wed', label: 'Wednesday', short: 'Wed' },
  { key: 'thu', label: 'Thursday', short: 'Thu' },
  { key: 'fri', label: 'Friday', short: 'Fri' },
  { key: 'sat', label: 'Saturday', short: 'Sat' },
  { key: 'sun', label: 'Sunday', short: 'Sun' },
];

const MEAL_SLOTS: MealSlotType[] = ['Breakfast', 'Lunch', 'Dinner'];

const FOCUS_OPTIONS: Array<{ id: FocusMode; label: string }> = [
  { id: 'balanced', label: 'Balanced Week' },
  { id: 'pantry', label: 'Maximize Pantry' },
  { id: 'quick', label: 'Quick Weeknights' },
  { id: 'high_protein', label: 'High Protein' },
];

export const AiMealPlanModal: React.FC<AiMealPlanModalProps> = ({
  isOpen,
  onClose,
  onSelectRecipe,
}) => {
  const {
    profile,
    allRecipes,
    activeSlots,
    activeCircle,
    applyMealPlanSlots,
  } = useKitchenData();

  const [focusMode, setFocusMode] = useState<FocusMode>('balanced');
  const [customNote, setCustomNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [proposal, setProposal] = useState<GeneratedWeeklyPlan | null>(null);

  const recipeMap = useMemo(() => {
    const map = new Map<string, Recipe>();
    for (const r of allRecipes) map.set(r.id, r);
    return map;
  }, [allRecipes]);

  const signals = useMemo(
    () =>
      extractFavoriteSignals(
        allRecipes,
        profile.favoriteRecipeIds,
        profile.dietaryPreferences
      ),
    [allRecipes, profile.favoriteRecipeIds, profile.dietaryPreferences]
  );

  const existingPlannedCount = Object.keys(activeSlots).length;

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const handleGenerate = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const result = await requestAiWeeklyPlan({
        allRecipes,
        pantryIngredients: profile.pantryIngredients,
        dietaryPreferences: profile.dietaryPreferences,
        favoriteRecipeIds: profile.favoriteRecipeIds,
        calorieGoal: profile.calorieGoal,
        proteinGoal: profile.proteinGoal,
        focusMode,
        customNote,
      });
      setProposal(result);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Unable to generate a weekly meal plan right now. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Build lookup map of proposed slots -> meal + resolved Recipe
  const proposedBySlot = useMemo(() => {
    const map = new Map<string, { item: GeneratedMealItem; recipe: Recipe }>();
    if (!proposal) return map;
    for (const item of proposal.meals) {
      const recipe = recipeMap.get(item.recipeId);
      if (recipe) {
        map.set(`${item.day}_${item.meal}`, { item, recipe });
      }
    }
    return map;
  }, [proposal, recipeMap]);

  const weeklyNutritionStats = useMemo(() => {
    if (proposedBySlot.size === 0) return null;
    let totalCal = 0;
    let totalPro = 0;
    let totalFib = 0;
    const cuisines = new Set<string>();
    const daysCovered = new Set<string>();

    for (const { item, recipe } of proposedBySlot.values()) {
      totalCal += recipe.nutrition.calories;
      totalPro += recipe.nutrition.protein;
      totalFib += recipe.nutrition.fiber;
      cuisines.add(recipe.cuisine);
      daysCovered.add(item.day);
    }

    const div = Math.max(1, daysCovered.size);
    return {
      avgCalories: Math.round(totalCal / div),
      avgProtein: Math.round(totalPro / div),
      avgFiber: Math.round(totalFib / div),
      cuisineCount: cuisines.size,
      mealCount: proposedBySlot.size,
    };
  }, [proposedBySlot]);

  const handleApply = async (mode: 'replace' | 'fill_empty') => {
    if (proposedBySlot.size === 0 || applying) return;
    setApplying(true);
    try {
      const entries = Array.from(proposedBySlot.entries()).map(([slotKey, { item, recipe }]) => ({
        slotKey,
        recipe,
        servings: item.servings,
      }));
      await applyMealPlanSlots(entries, mode);
      onClose();
    } finally {
      setApplying(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/60 flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-weekly-plan-title"
    >
      <div className="w-full max-w-5xl max-h-[94vh] bg-[#F6F7FB] border border-[#CBD5E1] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-white border-b border-[#CBD5E1] px-5 sm:px-6 py-4 flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[#047857]">
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold tracking-wide">
                AI Weekly Menu Planner · {activeCircle ? activeCircle.name : 'Personal Week'}
              </span>
            </div>
            <h2
              id="ai-weekly-plan-title"
              className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A]"
            >
              Generate Weekly Plan
            </h2>
            <p className="text-sm text-[#334155]">
              Proposes a balanced 7-day menu from your recipe catalog using your stocked pantry staples and favorite recipe tags.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Generate Weekly Plan"
            className="min-w-[44px] min-h-[44px] rounded-lg border border-[#CBD5E1] bg-white text-[#334155] hover:text-[#0F172A] hover:border-[#0F172A] flex items-center justify-center transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
          {/* Context Summary + Controls */}
          <section className="bg-white border border-[#CBD5E1] rounded-xl p-5 space-y-5">
            {/* Transparent Kitchen Context Strip */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-b border-[#CBD5E1] pb-4 text-sm">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#334155]">Stocked Pantry</p>
                <p className="text-sm font-medium text-[#0F172A]">
                  {profile.pantryIngredients.length > 0 ? (
                    <>
                      <span className="font-mono tabular-nums text-[#047857]">
                        {profile.pantryIngredients.length}
                      </span>{' '}
                      items{' '}
                      <span className="font-normal text-[#334155]">
                        ({profile.pantryIngredients.slice(0, 4).join(', ')}
                        {profile.pantryIngredients.length > 4 ? '…' : ''})
                      </span>
                    </>
                  ) : (
                    <span className="font-normal text-[#334155]">
                      No pantry items yet — using versatile everyday staples
                    </span>
                  )}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-medium text-[#334155]">Favorite Recipe Tags</p>
                <p className="text-sm font-medium text-[#0F172A]">
                  {signals.favoriteTags.length > 0 ? (
                    signals.favoriteTags.slice(0, 4).join(' · ')
                  ) : (
                    <span className="font-normal text-[#334155]">
                      Balanced global variety
                    </span>
                  )}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-xs font-medium text-[#334155]">Daily Nutrition Targets</p>
                <p className="text-sm font-mono tabular-nums font-medium text-[#0F172A]">
                  {profile.calorieGoal} kcal · {profile.proteinGoal}g protein
                </p>
              </div>
            </div>

            {/* Focus Mode + Optional Note + Generate CTA */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  className="inline-flex flex-wrap p-1 bg-[#EAEFF7] rounded-lg gap-1"
                  role="group"
                  aria-label="Weekly menu planning focus"
                >
                  {FOCUS_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFocusMode(opt.id)}
                      className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        focusMode === opt.id
                          ? 'bg-white text-[#0F172A] shadow-sm'
                          : 'text-[#334155] hover:text-[#0F172A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleGenerate()}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] disabled:opacity-55 transition-colors whitespace-nowrap"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                      <span>Composing 7-Day Menu…</span>
                    </>
                  ) : proposal ? (
                    <>
                      <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Regenerate Plan</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Generate 7-Day Menu</span>
                    </>
                  )}
                </button>
              </div>

              <div>
                <label htmlFor="ai-plan-note" className="block text-xs font-medium text-[#334155] mb-1">
                  Optional preference for this week
                </label>
                <input
                  id="ai-plan-note"
                  type="text"
                  maxLength={140}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="e.g., Cozy soups on weeknights, light Mediterranean lunches, extra greens..."
                  className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] bg-[#F6F7FB] px-3.5 text-sm text-[#0F172A] focus:bg-white focus:border-[#047857] focus:outline-none"
                />
              </div>
            </div>
          </section>

          {/* Error Feedback */}
          {errorMessage && (
            <div
              role="alert"
              className="rounded-xl border border-[#BE123C]/30 bg-[#FFF1F2] p-4 flex items-start gap-3 text-sm text-[#9F1239]"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-semibold">Could not generate weekly plan</p>
                <p>{errorMessage}</p>
              </div>
            </div>
          )}

          {/* Loading Skeleton State */}
          {loading && !proposal && (
            <div className="bg-white border border-[#CBD5E1] rounded-xl p-8 text-center space-y-3">
              <Loader2 className="w-7 h-7 animate-spin text-[#047857] mx-auto" aria-hidden="true" />
              <p className="font-serif text-lg font-semibold text-[#0F172A]">
                Balancing your 7-day menu…
              </p>
              <p className="text-sm text-[#334155] max-w-md mx-auto">
                Matching recipes to your pantry inventory, favorite tags, and daily nutrition goals.
              </p>
            </div>
          )}

          {/* Generated 7-Day Proposal Preview */}
          {proposal && weeklyNutritionStats && (
            <section className="bg-white border border-[#CBD5E1] rounded-xl p-5 sm:p-6 space-y-5">
              <div className="space-y-2 border-b border-[#CBD5E1] pb-4">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#0F172A]">
                    {proposal.themeTitle}
                  </h3>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-[#334155]">
                    <span>
                      <strong className="text-[#0F172A]">{weeklyNutritionStats.avgCalories}</strong>{' '}
                      kcal/day avg
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong className="text-[#0F172A]">{weeklyNutritionStats.avgProtein}g</strong>{' '}
                      protein/day
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      <strong className="text-[#0F172A]">{weeklyNutritionStats.cuisineCount}</strong>{' '}
                      cuisines
                    </span>
                  </div>
                </div>

                <p className="text-sm text-[#334155] leading-relaxed">{proposal.rationale}</p>

                {proposal.pantryHighlights.length > 0 && (
                  <p className="text-xs text-[#047857] font-medium">
                    Pantry staples featured: {proposal.pantryHighlights.join(' · ')}
                  </p>
                )}
              </div>

              {/* 7-Day Proposed Schedule */}
              <div className="divide-y divide-[#CBD5E1]">
                {WEEK_DAYS.map((day) => {
                  const dayEntries = MEAL_SLOTS.map((meal) => ({
                    meal,
                    entry: proposedBySlot.get(`${day.key}_${meal}`),
                  }));
                  const dayCalories = dayEntries.reduce(
                    (sum, d) => sum + (d.entry ? d.entry.recipe.nutrition.calories : 0),
                    0
                  );
                  const dayProtein = dayEntries.reduce(
                    (sum, d) => sum + (d.entry ? d.entry.recipe.nutrition.protein : 0),
                    0
                  );

                  return (
                    <div key={day.key} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                      <div className="flex items-baseline justify-between gap-2">
                        <h4 className="font-serif text-base font-semibold text-[#0F172A]">
                          {day.label}
                        </h4>
                        <span className="font-mono tabular-nums text-xs text-[#334155]">
                          {dayCalories} kcal · {dayProtein}g protein
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {dayEntries.map(({ meal, entry }) => (
                          <div
                            key={`${day.key}_${meal}`}
                            className="rounded-lg bg-[#F6F7FB] border border-[#CBD5E1] p-3 space-y-1"
                          >
                            <div className="flex items-baseline justify-between gap-2 text-xs text-[#334155]">
                              <span className="font-medium text-[#047857]">{meal}</span>
                              {entry && (
                                <span className="font-mono tabular-nums">
                                  {entry.recipe.nutrition.calories} kcal · {entry.item.servings} serv
                                </span>
                              )}
                            </div>

                            {entry ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onSelectRecipe(entry.recipe)}
                                  className="text-left text-sm font-semibold text-[#0F172A] hover:text-[#047857] hover:underline leading-snug block"
                                >
                                  {entry.recipe.title}
                                </button>
                                <p className="text-xs text-[#334155] leading-snug">
                                  {entry.item.reason}
                                </p>
                              </>
                            ) : (
                              <p className="text-xs text-[#334155]">Open slot</p>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Bottom Action Footer */}
        <div className="bg-white border-t border-[#CBD5E1] px-5 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-[#334155]">
            {proposal
              ? 'Review any recipe by clicking its title before applying this menu to your week.'
              : 'Click "Generate 7-Day Menu" to preview a personalized plan before replacing your schedule.'}
          </p>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-lg border border-[#CBD5E1] bg-white text-sm font-medium text-[#0F172A] hover:border-[#0F172A] transition-colors whitespace-nowrap"
            >
              Close
            </button>

            {proposal && existingPlannedCount > 0 && (
              <button
                type="button"
                disabled={applying}
                onClick={() => void handleApply('fill_empty')}
                className="min-h-[42px] px-4 py-2 rounded-lg border border-[#047857] bg-white text-sm font-medium text-[#047857] hover:bg-[#ECFDF5] disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                Fill Empty Slots Only
              </button>
            )}

            {proposal && (
              <button
                type="button"
                disabled={applying}
                onClick={() => void handleApply('replace')}
                className="inline-flex items-center gap-2 min-h-[42px] px-5 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <CalendarCheck2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {applying
                    ? 'Applying…'
                    : existingPlannedCount > 0
                      ? 'Replace Week with Plan'
                      : 'Apply 7-Day Plan'}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
