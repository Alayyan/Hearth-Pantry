import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeftRight,
  CalendarPlus,
  Check,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  Clock,
  FolderCheck,
  FolderPlus,
  Heart,
  Minus,
  Plus,
  Printer,
  Share2,
  ShoppingBasket,
  Star,
  Timer,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { FamilyMemberRating, MealSlotType, NutritionMealType, Recipe } from '../types';
import { BLUEPRINT_LIMITS } from '../types';
import { formatQuantity, matchRecipeToPantry } from '../data/recipes';
import { getRecipeSubstitutions } from '../data/substitutions';
import { getTodayDateString, useKitchenData } from '../context/KitchenDataContext';
import { useRecipeThumbnails } from '../context/RecipeThumbnailContext';
import { speakText, stopSpeaking } from '../hooks/useKitchenVoice';
import { CollectionPickerModal } from './CollectionPickerModal';
import { RecipeVisual } from './RecipeVisual';

interface RecipeDetailModalProps {
  recipe: Recipe;
  cookingStepIndex: number;
  setCookingStepIndex: React.Dispatch<React.SetStateAction<number>>;
  cookingMode: boolean;
  setCookingMode: React.Dispatch<React.SetStateAction<boolean>>;
  onStartTimer: (seconds: number, label: string) => void;
  onClose: () => void;
}

const DAYS = [
  { key: 'mon', label: 'Monday' },
  { key: 'tue', label: 'Tuesday' },
  { key: 'wed', label: 'Wednesday' },
  { key: 'thu', label: 'Thursday' },
  { key: 'fri', label: 'Friday' },
  { key: 'sat', label: 'Saturday' },
  { key: 'sun', label: 'Sunday' },
];

const SLOTS: MealSlotType[] = ['Breakfast', 'Lunch', 'Dinner'];

export const RecipeDetailModal: React.FC<RecipeDetailModalProps> = ({
  recipe,
  cookingStepIndex,
  setCookingStepIndex,
  cookingMode,
  setCookingMode,
  onStartTimer,
  onClose,
}) => {
  const {
    user,
    profile,
    nutritionLogs,
    recipeCollections,
    recipeRatings,
    circles,
    toggleFavorite,
    generateGroceriesFromRecipes,
    logNutritionEntry,
    assignMealSlot,
    activeCircle,
    rateRecipe,
    removeRecipeRating,
    subscribeToCircleRecipeRatings,
    showToast,
  } = useKitchenData();

  const { getThumbnail } = useRecipeThumbnails();
  const [servings, setServings] = useState(recipe.servings);
  const [showPlanPicker, setShowPlanPicker] = useState(false);
  const [showCollectionPicker, setShowCollectionPicker] = useState(false);
  const [selectedDay, setSelectedDay] = useState('mon');
  const [selectedMeal, setSelectedMeal] = useState<MealSlotType>('Dinner');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
  const [appliedSwaps, setAppliedSwaps] = useState<
    Record<number, { pantryItem: string; ratioNote: string }>
  >({});
  const [printPhotoFailed, setPrintPhotoFailed] = useState(false);

  // 5-Star Rating & Family Circle Ratings State
  const cleanRecipeKey = useMemo(
    () => recipe.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128) || 'recipe',
    [recipe.id]
  );
  const personalRating = recipeRatings[cleanRecipeKey] || recipeRatings[recipe.id] || null;
  const hasLoggedCooking = useMemo(
    () => nutritionLogs.some((log) => log.recipeId === recipe.id),
    [nutritionLogs, recipe.id]
  );

  const [hoverStars, setHoverStars] = useState<number>(0);
  const [cookedFlag, setCookedFlag] = useState<boolean>(
    () => personalRating?.cooked ?? (hasLoggedCooking || true)
  );
  const [ratingNote, setRatingNote] = useState<string>(() => personalRating?.note ?? '');
  const [savingRating, setSavingRating] = useState(false);
  const [selectedRatingCircleId, setSelectedRatingCircleId] = useState<string | null>(
    () => activeCircle?.id ?? circles[0]?.id ?? null
  );
  const [familyRatings, setFamilyRatings] = useState<FamilyMemberRating[]>([]);

  const effectiveRatingCircle = useMemo(() => {
    if (circles.length === 0) return null;
    if (selectedRatingCircleId) {
      const match = circles.find((c) => c.id === selectedRatingCircleId);
      if (match) return match;
    }
    return activeCircle || circles[0] || null;
  }, [circles, selectedRatingCircleId, activeCircle]);

  useEffect(() => {
    setCookedFlag(personalRating?.cooked ?? true);
    setRatingNote(personalRating?.note ?? '');
  }, [personalRating?.cooked, personalRating?.note, recipe.id]);

  useEffect(() => {
    if (!effectiveRatingCircle) {
      setFamilyRatings([]);
      return;
    }
    return subscribeToCircleRecipeRatings(
      effectiveRatingCircle.id,
      recipe.id,
      setFamilyRatings
    );
  }, [effectiveRatingCircle, recipe.id, subscribeToCircleRecipeRatings]);

  const familyRatingStats = useMemo(() => {
    const totalCount = familyRatings.length;
    const totalSum = familyRatings.reduce((acc, r) => acc + r.rating, 0);
    const overallAverage = totalCount > 0 ? totalSum / totalCount : null;

    const otherMembers = user
      ? familyRatings.filter((r) => r.userId !== user.uid)
      : familyRatings;
    const otherCount = otherMembers.length;
    const otherAverage =
      otherCount > 0
        ? otherMembers.reduce((acc, r) => acc + r.rating, 0) / otherCount
        : null;

    const distribution = [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: familyRatings.filter((r) => r.rating === stars).length,
    }));

    return {
      totalCount,
      overallAverage,
      otherCount,
      otherAverage,
      distribution,
    };
  }, [familyRatings, user]);

  const STAR_LABELS: Record<number, string> = {
    1: 'Skip next time',
    2: 'Needs tweaking',
    3: 'Solid everyday meal',
    4: 'Really good',
    5: 'Family favorite',
  };

  const handleSelectStarRating = async (stars: number) => {
    setSavingRating(true);
    try {
      await rateRecipe(recipe.id, stars, { cooked: cookedFlag, note: ratingNote });
    } finally {
      setSavingRating(false);
    }
  };

  const handleSaveRatingDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!personalRating) return;
    setSavingRating(true);
    try {
      await rateRecipe(recipe.id, personalRating.rating, {
        cooked: cookedFlag,
        note: ratingNote,
      });
    } finally {
      setSavingRating(false);
    }
  };

  const handleClearRating = async () => {
    setSavingRating(true);
    try {
      await removeRecipeRating(recipe.id);
      setRatingNote('');
    } finally {
      setSavingRating(false);
    }
  };

  const printableImageUrl = recipe.imageUrl || getThumbnail(recipe.id);

  useEffect(() => {
    setPrintPhotoFailed(false);
  }, [printableImageUrl]);

  // Activate printer-friendly recipe sheet mode whenever this modal is open
  // so both the Print button and Ctrl/Cmd+P output a clean cookbook card.
  useEffect(() => {
    document.body.classList.add('recipe-print-active');
    return () => {
      document.body.classList.remove('recipe-print-active');
    };
  }, []);

  const isFavorite = profile.favoriteRecipeIds.includes(recipe.id);
  const memberCollections = useMemo(
    () => recipeCollections.filter((c) => c.recipeIds.includes(recipe.id)),
    [recipeCollections, recipe.id]
  );
  const multiplier = servings / recipe.servings;
  const pantryMatch = useMemo(
    () => matchRecipeToPantry(recipe, profile.pantryIngredients),
    [recipe, profile.pantryIngredients]
  );

  const substitutionSummary = useMemo(
    () => getRecipeSubstitutions(recipe, profile.pantryIngredients, profile.dietaryPreferences),
    [recipe, profile.pantryIngredients, profile.dietaryPreferences]
  );

  const swapsByIndex = useMemo(() => {
    const map = new Map<number, (typeof substitutionSummary.swaps)[number]>();
    for (const s of substitutionSummary.swaps) {
      map.set(s.ingredientIndex, s);
    }
    return map;
  }, [substitutionSummary.swaps]);

  const appliedSwapCount = Object.keys(appliedSwaps).length;
  const effectiveHaveCount = pantryMatch.matchedCount + appliedSwapCount;

  const toggleSwap = (index: number, pantryItem: string, ratioNote: string) => {
    setAppliedSwaps((prev) => {
      if (prev[index]?.pantryItem === pantryItem) {
        const next = { ...prev };
        delete next[index];
        return next;
      }
      return { ...prev, [index]: { pantryItem, ratioNote } };
    });
  };

  const applyAllSwaps = () => {
    const next: Record<number, { pantryItem: string; ratioNote: string }> = {};
    for (const s of substitutionSummary.swaps) {
      next[s.ingredientIndex] = {
        pantryItem: s.pantrySubstitute,
        ratioNote: s.ratioNote,
      };
    }
    setAppliedSwaps(next);
    showToast(`Applied ${substitutionSummary.swaps.length} pantry ingredient substitutions.`);
  };

  // Macro percentages for nutritional breakdown
  const macroStats = useMemo(() => {
    const pCal = recipe.nutrition.protein * 4;
    const cCal = recipe.nutrition.carbs * 4;
    const fCal = recipe.nutrition.fat * 9;
    const total = Math.max(1, pCal + cCal + fCal);
    return {
      proteinPct: Math.round((pCal / total) * 100),
      carbsPct: Math.round((cCal / total) * 100),
      fatPct: Math.max(0, 100 - Math.round((pCal / total) * 100) - Math.round((cCal / total) * 100)),
    };
  }, [recipe.nutrition]);

  const handleShareRecipe = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}?recipe=${encodeURIComponent(recipe.id)}`;
    const shareText = `${recipe.title} (${recipe.prepMinutes + recipe.cookMinutes} min · ${recipe.nutrition.calories} kcal) on Hearth & Pantry`;

    if (navigator.share) {
      try {
        await navigator.share({ title: recipe.title, text: shareText, url: shareUrl });
        showToast('Shared recipe with friends & family.');
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }

    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Shareable recipe link copied to clipboard.');
    } catch {
      showToast(`Share link ready: ?recipe=${recipe.id}`);
    }
  };

  const handlePrintRecipe = () => {
    stopSpeaking();
    setIsSpeaking(false);

    const previousTitle = document.title;
    document.title = `${recipe.title} — Hearth & Pantry`;

    let restored = false;
    const restoreTitle = () => {
      if (restored) return;
      restored = true;
      document.title = previousTitle;
      window.removeEventListener('afterprint', restoreTitle);
      window.removeEventListener('focus', restoreTitle);
    };

    window.addEventListener('afterprint', restoreTitle);
    window.print();
    // Fallback for browsers that return focus without firing afterprint
    window.addEventListener('focus', restoreTitle, { once: true });
  };

  const handleLogMeal = async () => {
    const mealType: NutritionMealType =
      recipe.course === 'Breakfast'
        ? 'Breakfast'
        : recipe.course === 'Lunch'
        ? 'Lunch'
        : recipe.course === 'Snack'
        ? 'Snack'
        : 'Dinner';

    await logNutritionEntry({
      date: getTodayDateString(),
      mealType,
      recipeId: recipe.id,
      title: recipe.title,
      servings: 1,
      calories: recipe.nutrition.calories,
      protein: recipe.nutrition.protein,
      carbs: recipe.nutrition.carbs,
      fat: recipe.nutrition.fat,
      fiber: recipe.nutrition.fiber,
      sodium: recipe.nutrition.sodium,
    });
  };

  const handleReadStep = (idx: number) => {
    const step = recipe.steps[idx];
    if (!step) return;
    setIsSpeaking(true);
    speakText(`Step ${idx + 1} of ${recipe.steps.length}. ${step.instruction}`);
  };

  const handleReadAllIngredients = () => {
    const text = recipe.ingredients
      .map((ing, idx) => {
        const swap = appliedSwaps[idx];
        const label = swap ? `${swap.pantryItem} instead of ${ing.name}` : ing.name;
        return `${formatQuantity(ing.quantity * multiplier)} ${ing.unit} ${label}`;
      })
      .join('. ');
    setIsSpeaking(true);
    speakText(`Ingredients for ${servings} servings of ${recipe.title}: ${text}`);
  };

  const handleAddRecipeToGroceries = () => {
    const remainingIngredients = recipe.ingredients.filter((_, idx) => !appliedSwaps[idx]);
    const adjustedRecipe: Recipe = {
      ...recipe,
      ingredients: remainingIngredients,
    };
    void generateGroceriesFromRecipes(
      [{ recipe: adjustedRecipe, servingsMultiplier: multiplier }],
      true
    );
  };

  const handleStopVoice = () => {
    stopSpeaking();
    setIsSpeaking(false);
  };

  const activeStep = recipe.steps[cookingStepIndex] || recipe.steps[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F172A]/55 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="recipe-modal-title"
    >
      <div className="w-full max-w-4xl bg-white border border-[#CBD5E1] rounded-2xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#CBD5E1] bg-[#F6F7FB]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setCookingMode((prev) => !prev)}
              className={`inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                cookingMode
                  ? 'bg-[#047857] text-white'
                  : 'bg-white border border-[#CBD5E1] text-[#0F172A] hover:border-[#047857]'
              }`}
            >
              <ChefHat className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{cookingMode ? 'Exit Guided Cooking' : 'Start Guided Cooking'}</span>
            </button>
            <button
              type="button"
              onClick={handleShareRecipe}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#0F172A] text-sm font-medium hover:border-[#047857] transition-colors whitespace-nowrap shrink-0"
            >
              <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Share Recipe</span>
            </button>
            <button
              type="button"
              onClick={handlePrintRecipe}
              aria-label={`Print ${recipe.title}`}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#0F172A] text-sm font-medium hover:border-[#047857] transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Print Recipe</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onClose();
            }}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#334155] hover:bg-[#EAEFF7] hover:text-[#0F172A]"
            aria-label="Close recipe details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto flex-1 p-6 sm:p-8 space-y-8">
          {cookingMode ? (
            /* HANDS-FREE GUIDED COOKING MODE (All-Age High Legibility) */
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#CBD5E1] pb-4">
                <div>
                  <p className="text-sm font-medium text-[#334155]">
                    Guided Kitchen Mode · Step{' '}
                    <span className="font-mono tabular-nums text-[#0F172A]">
                      {cookingStepIndex + 1} / {recipe.steps.length}
                    </span>
                  </p>
                  <h2 id="recipe-modal-title" className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A] mt-1">
                    {recipe.title}
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleReadStep(cookingStepIndex)}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] transition-colors whitespace-nowrap"
                  >
                    <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Read Step Aloud</span>
                  </button>
                  {isSpeaking && (
                    <button
                      type="button"
                      onClick={handleStopVoice}
                      className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-lg border border-[#CBD5E1] text-[#0F172A] text-sm font-medium hover:bg-[#EAEFF7]"
                    >
                      <VolumeX className="w-4 h-4" aria-hidden="true" />
                      <span>Mute</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Large readable step panel */}
              <div className="bg-[#F6F7FB] border border-[#CBD5E1] rounded-xl p-6 sm:p-10 space-y-6">
                <p className="text-xl sm:text-2xl leading-relaxed text-[#0F172A] font-medium">
                  {activeStep.instruction}
                </p>

                {appliedSwapCount > 0 && (
                  <div className="border-t border-[#CBD5E1] pt-4 space-y-1.5">
                    <p className="text-xs font-semibold text-[#047857]">
                      Active Pantry Substitutions
                    </p>
                    {Object.entries(appliedSwaps).map(([idxStr, swap]) => {
                      const orig = recipe.ingredients[Number(idxStr)];
                      if (!orig) return null;
                      return (
                        <p key={idxStr} className="text-sm text-[#334155]">
                          Using <strong className="text-[#0F172A]">{swap.pantryItem}</strong> for{' '}
                          {orig.name} — {swap.ratioNote}
                        </p>
                      );
                    })}
                  </div>
                )}

                {activeStep.timerMinutes && (
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        onStartTimer(
                          activeStep.timerMinutes! * 60,
                          activeStep.timerLabel || `${recipe.title} — Step ${cookingStepIndex + 1}`
                        );
                        showToast(`Started ${activeStep.timerMinutes}-minute timer.`);
                      }}
                      className="inline-flex items-center gap-2.5 min-h-[48px] px-5 py-3 rounded-lg bg-[#047857] text-white text-base font-medium hover:bg-[#065F46] transition-colors"
                    >
                      <Timer className="w-5 h-5 shrink-0" aria-hidden="true" />
                      <span>
                        Start {activeStep.timerMinutes} min Timer ({activeStep.timerLabel || 'This Step'})
                      </span>
                    </button>
                  </div>
                )}
              </div>

              {/* Step navigation */}
              <div className="flex flex-wrap items-center justify-between gap-4">
                <button
                  type="button"
                  disabled={cookingStepIndex === 0}
                  onClick={() => {
                    const nextIdx = Math.max(0, cookingStepIndex - 1);
                    setCookingStepIndex(nextIdx);
                    handleReadStep(nextIdx);
                  }}
                  className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-lg border border-[#CBD5E1] text-[#0F172A] font-medium hover:bg-[#EAEFF7] disabled:opacity-40"
                >
                  <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                  <span>Previous Step</span>
                </button>

                <button
                  type="button"
                  onClick={handleReadAllIngredients}
                  className="inline-flex items-center gap-2 min-h-[48px] px-4 py-2.5 rounded-lg border border-[#CBD5E1] text-[#0F172A] text-sm font-medium hover:bg-[#EAEFF7]"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  <span>Read Ingredients</span>
                </button>

                <button
                  type="button"
                  disabled={cookingStepIndex >= recipe.steps.length - 1}
                  onClick={() => {
                    const nextIdx = Math.min(recipe.steps.length - 1, cookingStepIndex + 1);
                    setCookingStepIndex(nextIdx);
                    handleReadStep(nextIdx);
                  }}
                  className="inline-flex items-center gap-2 min-h-[48px] px-5 py-2.5 rounded-lg bg-[#047857] text-white font-medium hover:bg-[#065F46] disabled:opacity-40"
                >
                  <span>Next Step</span>
                  <ChevronRight className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <p className="text-sm text-[#334155] text-center">
                Hands-free voice tip: enable Voice Control in the toolbar and say &ldquo;Next step&rdquo;, &ldquo;Repeat step&rdquo;, &ldquo;Read ingredients&rdquo;, or &ldquo;Start timer for 5 minutes&rdquo;.
              </p>
            </div>
          ) : (
            /* FULL RECIPE EDITORIAL DETAIL */
            <>
              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-stretch">
                <div className="md:col-span-5">
                  <RecipeVisual
                    recipe={recipe}
                    allowGenerate
                    allowRegenerate
                    className="w-full aspect-[4/3] md:h-full rounded-xl"
                  />
                </div>

                <div className="md:col-span-7 flex flex-col justify-between space-y-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-sm text-[#334155]">
                      <span>{recipe.cuisine}</span>
                      <span aria-hidden="true">·</span>
                      <span>{recipe.course}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {recipe.prepMinutes + recipe.cookMinutes} min total
                      </span>
                      {recipe.authorName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Shared by {recipe.authorName}</span>
                        </>
                      )}
                      {recipe.commonsSource && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{recipe.commonsSource}</span>
                        </>
                      )}
                    </div>

                    <h2 id="recipe-modal-title" className="font-serif text-2xl sm:text-3xl font-semibold text-[#0F172A] mt-2 leading-tight">
                      {recipe.title}
                    </h2>

                    <p className="mt-3 text-base text-[#334155] leading-relaxed">
                      {recipe.summary}
                    </p>

                    {recipe.dietaryTags.length > 0 && (
                      <p className="mt-3 text-sm text-[#047857] font-medium">
                        {recipe.dietaryTags.join(' · ')}
                      </p>
                    )}

                    {memberCollections.length > 0 && (
                      <p className="mt-1.5 text-xs text-[#334155]">
                        In collections: {memberCollections.map((c) => c.name).join(' · ')}
                      </p>
                    )}

                    {(familyRatingStats.overallAverage !== null || personalRating) && (
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#334155]">
                        <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                          {[1, 2, 3, 4, 5].map((star) => {
                            const displayAvg =
                              familyRatingStats.overallAverage ?? personalRating?.rating ?? 0;
                            const filled = star <= Math.round(displayAvg);
                            return (
                              <Star
                                key={star}
                                className={`w-4 h-4 ${
                                  filled
                                    ? 'fill-[#D97706] text-[#D97706]'
                                    : 'text-[#94A3B8]'
                                }`}
                              />
                            );
                          })}
                        </span>
                        {familyRatingStats.overallAverage !== null ? (
                          <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                            {familyRatingStats.overallAverage.toFixed(1)}
                          </span>
                        ) : (
                          <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                            {personalRating?.rating}.0
                          </span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>
                          {familyRatingStats.totalCount > 0
                            ? `${familyRatingStats.totalCount} family ${
                                familyRatingStats.totalCount === 1 ? 'rating' : 'ratings'
                              }`
                            : 'Your personal rating'}
                        </span>
                        {personalRating?.cooked && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[#047857] font-medium">Cooked</span>
                          </>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Primary Action Row */}
                  <div className="flex flex-wrap items-center gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => void toggleFavorite(recipe.id)}
                      className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
                        isFavorite
                          ? 'bg-[#BE123C] border-[#BE123C] text-white hover:bg-[#9F1239]'
                          : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:border-[#BE123C] hover:text-[#BE123C]'
                      }`}
                    >
                      <Heart className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} aria-hidden="true" />
                      <span>{isFavorite ? 'Saved' : 'Save Favorite'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowCollectionPicker(true)}
                      className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
                        memberCollections.length > 0
                          ? 'bg-[#ECFDF5] border-[#047857] text-[#047857]'
                          : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:border-[#047857]'
                      }`}
                    >
                      {memberCollections.length > 0 ? (
                        <>
                          <FolderCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Collections ({memberCollections.length})</span>
                        </>
                      ) : (
                        <>
                          <FolderPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Save to Collection</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowPlanPicker((prev) => !prev)}
                      className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium bg-white border border-[#CBD5E1] text-[#0F172A] hover:border-[#047857] transition-colors whitespace-nowrap"
                    >
                      <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                      <span>Add to Meal Plan</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleAddRecipeToGroceries}
                      className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium bg-white border border-[#CBD5E1] text-[#0F172A] hover:border-[#047857] transition-colors whitespace-nowrap"
                    >
                      <ShoppingBasket className="w-4 h-4" aria-hidden="true" />
                      <span>Add to Groceries</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleLogMeal()}
                      className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium bg-white border border-[#CBD5E1] text-[#0F172A] hover:border-[#047857] transition-colors whitespace-nowrap"
                    >
                      <Utensils className="w-4 h-4" aria-hidden="true" />
                      <span>Log to Today&apos;s Nutrition</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Inline Meal Plan Slot Picker */}
              {showPlanPicker && (
                <div className="bg-[#F6F7FB] border border-[#CBD5E1] rounded-xl p-5 flex flex-wrap items-end gap-4">
                  <div className="min-w-[160px] flex-1">
                    <label htmlFor="plan-day-select" className="block text-xs font-medium text-[#334155] mb-1.5">
                      Day ({activeCircle ? activeCircle.name : 'Personal Week'})
                    </label>
                    <select
                      id="plan-day-select"
                      value={selectedDay}
                      onChange={(e) => setSelectedDay(e.target.value)}
                      className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                    >
                      {DAYS.map((d) => (
                        <option key={d.key} value={d.key}>
                          {d.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="min-w-[140px] flex-1">
                    <label htmlFor="plan-meal-select" className="block text-xs font-medium text-[#334155] mb-1.5">
                      Meal Slot
                    </label>
                    <select
                      id="plan-meal-select"
                      value={selectedMeal}
                      onChange={(e) => setSelectedMeal(e.target.value as MealSlotType)}
                      className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                    >
                      {SLOTS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await assignMealSlot(`${selectedDay}_${selectedMeal}`, recipe, servings);
                      setShowPlanPicker(false);
                    }}
                    className="min-h-[44px] px-5 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] transition-colors whitespace-nowrap"
                  >
                    Confirm Slot
                  </button>
                </div>
              )}

              {/* 5-Star Recipe Rating & Family Circle Average */}
              <section
                aria-labelledby="recipe-ratings-heading"
                className="border-t border-[#CBD5E1] pt-6"
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
                  {/* Left: Personal 5-Star Rating */}
                  <div className="md:col-span-6 space-y-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3
                        id="recipe-ratings-heading"
                        className="font-serif text-xl font-semibold text-[#0F172A]"
                      >
                        Rate This Recipe
                      </h3>
                      {personalRating ? (
                        <button
                          type="button"
                          disabled={savingRating}
                          onClick={() => void handleClearRating()}
                          className="text-xs font-medium text-[#334155] hover:text-[#BE123C] hover:underline disabled:opacity-50"
                        >
                          Remove rating
                        </button>
                      ) : hasLoggedCooking ? (
                        <span className="text-xs font-medium text-[#047857]">
                          You cooked this meal
                        </span>
                      ) : null}
                    </div>

                    <p className="text-sm text-[#334155]">
                      {personalRating
                        ? 'Update your star rating or leave a short tasting note for next time.'
                        : 'Made this dish? Tap a star to record your rating and share it with your family circle.'}
                    </p>

                    <div className="space-y-2">
                      <div
                        role="radiogroup"
                        aria-label={`Rate ${recipe.title} from 1 to 5 stars`}
                        onMouseLeave={() => setHoverStars(0)}
                        className="inline-flex items-center gap-1"
                      >
                        {[1, 2, 3, 4, 5].map((star) => {
                          const activeValue = hoverStars || personalRating?.rating || 0;
                          const isFilled = star <= activeValue;
                          const isSelected = personalRating?.rating === star;
                          return (
                            <button
                              key={star}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              aria-label={`${star} ${star === 1 ? 'star' : 'stars'} — ${STAR_LABELS[star]}`}
                              disabled={savingRating}
                              onMouseEnter={() => setHoverStars(star)}
                              onFocus={() => setHoverStars(star)}
                              onBlur={() => setHoverStars(0)}
                              onClick={() => void handleSelectStarRating(star)}
                              className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-lg hover:bg-[#F6F7FB] transition-transform active:scale-95 disabled:opacity-50"
                            >
                              <Star
                                className={`w-7 h-7 transition-colors ${
                                  isFilled
                                    ? 'fill-[#D97706] text-[#D97706]'
                                    : 'text-[#94A3B8] hover:text-[#D97706]/70'
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>

                      <p className="text-xs text-[#334155] min-h-[18px]">
                        {hoverStars > 0 ? (
                          <span className="font-medium text-[#0F172A]">
                            <span className="font-mono tabular-nums">{hoverStars}/5</span> ·{' '}
                            {STAR_LABELS[hoverStars]}
                          </span>
                        ) : personalRating ? (
                          <span className="font-medium text-[#0F172A]">
                            Your rating:{' '}
                            <span className="font-mono tabular-nums">
                              {personalRating.rating}/5
                            </span>{' '}
                            · {STAR_LABELS[personalRating.rating]}
                          </span>
                        ) : (
                          'Select 1 to 5 stars'
                        )}
                      </p>
                    </div>

                    <form onSubmit={handleSaveRatingDetails} className="space-y-3 pt-1">
                      <label className="inline-flex items-center gap-2 text-sm text-[#0F172A] cursor-pointer min-h-[36px]">
                        <input
                          type="checkbox"
                          checked={cookedFlag}
                          onChange={(e) => {
                            const nextCooked = e.target.checked;
                            setCookedFlag(nextCooked);
                            if (personalRating) {
                              void rateRecipe(recipe.id, personalRating.rating, {
                                cooked: nextCooked,
                                note: ratingNote,
                              });
                            }
                          }}
                          className="w-4 h-4 accent-[#047857] rounded"
                        />
                        <span>I&apos;ve cooked this recipe</span>
                      </label>

                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={ratingNote}
                          maxLength={BLUEPRINT_LIMITS.RATING_NOTE_MAX}
                          onChange={(e) => setRatingNote(e.target.value)}
                          placeholder="Optional kitchen note (e.g., extra lemon zest, kids loved it)"
                          aria-label="Optional recipe tasting note"
                          className="flex-1 min-h-[42px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A] focus:outline-none focus:border-[#047857]"
                        />
                        {personalRating &&
                          ratingNote.trim() !== (personalRating.note || '').trim() && (
                            <button
                              type="submit"
                              disabled={savingRating}
                              className="min-h-[42px] px-4 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                            >
                              Save Note
                            </button>
                          )}
                      </div>
                    </form>
                  </div>

                  {/* Right: Family Circle Average & Member Ratings */}
                  <div className="md:col-span-6 md:border-l md:border-[#CBD5E1] md:pl-8 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-[#047857] shrink-0" aria-hidden="true" />
                        <h3 className="font-serif text-xl font-semibold text-[#0F172A]">
                          Family Ratings
                        </h3>
                      </div>

                      {circles.length > 1 && effectiveRatingCircle ? (
                        <select
                          aria-label="Select family circle for ratings"
                          value={effectiveRatingCircle.id}
                          onChange={(e) => setSelectedRatingCircleId(e.target.value)}
                          className="min-h-[36px] rounded-lg border border-[#CBD5E1] bg-[#F6F7FB] px-2.5 text-xs font-medium text-[#0F172A]"
                        >
                          {circles.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      ) : effectiveRatingCircle ? (
                        <span className="text-xs text-[#334155]">
                          {effectiveRatingCircle.name}
                        </span>
                      ) : null}
                    </div>

                    {!user ? (
                      <div className="rounded-xl border border-[#CBD5E1] bg-[#F6F7FB] p-4 space-y-1.5">
                        <p className="text-sm font-medium text-[#0F172A]">
                          Family circle averages sync when signed in
                        </p>
                        <p className="text-xs text-[#334155] leading-relaxed">
                          Your personal ratings are saved offline on this device. Sign in and join a Family Circle in the Family tab to see average ratings from other family members.
                        </p>
                      </div>
                    ) : !effectiveRatingCircle ? (
                      <div className="rounded-xl border border-[#CBD5E1] bg-[#F6F7FB] p-4 space-y-1.5">
                        <p className="text-sm font-medium text-[#0F172A]">
                          No family circle joined yet
                        </p>
                        <p className="text-xs text-[#334155] leading-relaxed">
                          Create or join a Family Circle in the Family tab to share your star ratings and see what relatives thought after cooking this recipe.
                        </p>
                      </div>
                    ) : familyRatingStats.totalCount === 0 ? (
                      <div className="rounded-xl border border-[#CBD5E1] bg-[#F6F7FB] p-4 space-y-1.5">
                        <p className="text-sm font-medium text-[#0F172A]">
                          No family ratings yet
                        </p>
                        <p className="text-xs text-[#334155] leading-relaxed">
                          Be the first in {effectiveRatingCircle.name} to rate this dish once you&apos;ve cooked it.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {/* Aggregate Family Score & Distribution */}
                        <div className="flex items-center gap-6">
                          <div className="shrink-0">
                            <p className="font-mono tabular-nums text-3xl font-semibold text-[#0F172A] leading-none">
                              {familyRatingStats.overallAverage!.toFixed(1)}
                            </p>
                            <div className="flex items-center gap-0.5 mt-1.5" aria-hidden="true">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <Star
                                  key={star}
                                  className={`w-3.5 h-3.5 ${
                                    star <= Math.round(familyRatingStats.overallAverage!)
                                      ? 'fill-[#D97706] text-[#D97706]'
                                      : 'text-[#94A3B8]'
                                  }`}
                                />
                              ))}
                            </div>
                            <p className="text-xs text-[#334155] mt-1 font-mono tabular-nums">
                              {familyRatingStats.totalCount}{' '}
                              {familyRatingStats.totalCount === 1 ? 'rating' : 'ratings'}
                            </p>
                          </div>

                          <div className="flex-1 space-y-1">
                            {familyRatingStats.distribution.map((row) => {
                              const pct =
                                familyRatingStats.totalCount > 0
                                  ? Math.round((row.count / familyRatingStats.totalCount) * 100)
                                  : 0;
                              return (
                                <div
                                  key={row.stars}
                                  className="flex items-center gap-2 text-xs font-mono tabular-nums text-[#334155]"
                                >
                                  <span className="w-4 text-right">{row.stars}</span>
                                  <div className="flex-1 h-1.5 rounded-full bg-[#EAEFF7] overflow-hidden">
                                    <div
                                      style={{ width: `${pct}%` }}
                                      className="h-full bg-[#D97706] rounded-full"
                                    />
                                  </div>
                                  <span className="w-4 text-right">{row.count}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {familyRatingStats.otherAverage !== null && (
                          <p className="text-xs text-[#334155]">
                            Other family members average:{' '}
                            <strong className="font-mono tabular-nums text-[#0F172A]">
                              {familyRatingStats.otherAverage.toFixed(1)} / 5
                            </strong>{' '}
                            ({familyRatingStats.otherCount}{' '}
                            {familyRatingStats.otherCount === 1 ? 'member' : 'members'})
                          </p>
                        )}

                        {/* Individual Family Member Ratings */}
                        <ul className="divide-y divide-[#CBD5E1] border-t border-[#CBD5E1]">
                          {familyRatings.map((member) => {
                            const isMe = member.userId === user.uid;
                            return (
                              <li key={member.userId} className="py-2.5 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-sm font-medium text-[#0F172A] truncate">
                                    {member.displayName}
                                    {isMe ? ' (You)' : ''}
                                    {member.cooked && (
                                      <span className="ml-2 text-xs font-normal text-[#047857]">
                                        · Cooked
                                      </span>
                                    )}
                                  </span>
                                  <span
                                    className="inline-flex items-center gap-0.5 shrink-0"
                                    aria-label={`${member.rating} out of 5 stars`}
                                  >
                                    {[1, 2, 3, 4, 5].map((star) => (
                                      <Star
                                        key={star}
                                        className={`w-3.5 h-3.5 ${
                                          star <= member.rating
                                            ? 'fill-[#D97706] text-[#D97706]'
                                            : 'text-[#94A3B8]'
                                        }`}
                                      />
                                    ))}
                                  </span>
                                </div>
                                {member.note && (
                                  <p className="text-xs text-[#334155] leading-relaxed">
                                    &ldquo;{member.note}&rdquo;
                                  </p>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Nutritional Breakdown Strip */}
              <section aria-labelledby="nutrition-breakdown-heading" className="border-t border-[#CBD5E1] pt-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                  <h3 id="nutrition-breakdown-heading" className="font-serif text-xl font-semibold text-[#0F172A]">
                    Nutritional Breakdown
                  </h3>
                  <span className="text-sm text-[#334155]">Per single serving</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4 border-y border-[#CBD5E1] py-4">
                  <div>
                    <p className="text-xs text-[#334155]">Calories</p>
                    <p className="font-mono tabular-nums text-xl font-semibold text-[#0F172A] mt-0.5">
                      {recipe.nutrition.calories}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#334155]">Protein</p>
                    <p className="font-mono tabular-nums text-xl font-semibold text-[#0F172A] mt-0.5">
                      {recipe.nutrition.protein}g
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#334155]">Carbs</p>
                    <p className="font-mono tabular-nums text-xl font-semibold text-[#0F172A] mt-0.5">
                      {recipe.nutrition.carbs}g
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#334155]">Fat</p>
                    <p className="font-mono tabular-nums text-xl font-semibold text-[#0F172A] mt-0.5">
                      {recipe.nutrition.fat}g
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#334155]">Fiber</p>
                    <p className="font-mono tabular-nums text-xl font-semibold text-[#0F172A] mt-0.5">
                      {recipe.nutrition.fiber}g
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#334155]">Sodium</p>
                    <p className="font-mono tabular-nums text-xl font-semibold text-[#0F172A] mt-0.5">
                      {recipe.nutrition.sodium}mg
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#334155]">Sugar</p>
                    <p className="font-mono tabular-nums text-xl font-semibold text-[#0F172A] mt-0.5">
                      {recipe.nutrition.sugar}g
                    </p>
                  </div>
                </div>

                {/* Macro Distribution Visual Bar */}
                <div className="mt-4">
                  <div className="h-2.5 w-full rounded-full bg-[#EAEFF7] overflow-hidden flex">
                    <div
                      style={{ width: `${macroStats.proteinPct}%` }}
                      className="bg-[#2563EB] h-full"
                      title={`Protein ${macroStats.proteinPct}%`}
                    />
                    <div
                      style={{ width: `${macroStats.carbsPct}%` }}
                      className="bg-[#D97706] h-full"
                      title={`Carbohydrates ${macroStats.carbsPct}%`}
                    />
                    <div
                      style={{ width: `${macroStats.fatPct}%` }}
                      className="bg-[#BE123C] h-full"
                      title={`Fat ${macroStats.fatPct}%`}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-[#334155] font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#2563EB] inline-block" aria-hidden="true" />
                      Protein {macroStats.proteinPct}%
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#D97706] inline-block" aria-hidden="true" />
                      Carbs {macroStats.carbsPct}%
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-[#BE123C] inline-block" aria-hidden="true" />
                      Fat {macroStats.fatPct}%
                    </span>
                  </div>
                </div>
              </section>

              {/* Ingredients + Method 2-Column Split */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 border-t border-[#CBD5E1] pt-6">
                {/* Ingredients Column */}
                <div className="md:col-span-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-xl font-semibold text-[#0F172A]">Ingredients</h3>
                    <div className="inline-flex items-center border border-[#CBD5E1] rounded-lg bg-[#F6F7FB]">
                      <button
                        type="button"
                        onClick={() => setServings((s) => Math.max(1, s - 1))}
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center text-[#0F172A] hover:bg-[#EAEFF7] rounded-l-lg"
                        aria-label="Decrease servings"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="px-3 text-sm font-mono tabular-nums text-[#0F172A]">
                        {servings} serv
                      </span>
                      <button
                        type="button"
                        onClick={() => setServings((s) => Math.min(12, s + 1))}
                        className="min-w-[38px] min-h-[38px] flex items-center justify-center text-[#0F172A] hover:bg-[#EAEFF7] rounded-r-lg"
                        aria-label="Increase servings"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {profile.pantryIngredients.length > 0 && (
                    <div className="space-y-2.5">
                      <p className="text-sm text-[#334155]">
                        Pantry coverage:{' '}
                        <strong className="text-[#047857] font-mono tabular-nums">
                          {effectiveHaveCount} of {pantryMatch.totalCount}
                        </strong>{' '}
                        ingredients
                        {appliedSwapCount > 0 && (
                          <span>
                            {' '}
                            (includes {appliedSwapCount}{' '}
                            {appliedSwapCount === 1 ? 'pantry swap' : 'pantry swaps'})
                          </span>
                        )}
                      </p>

                      {substitutionSummary.swaps.length > 0 && (
                        <div className="rounded-xl bg-[#ECFDF5] border border-[#047857]/25 p-3.5 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-[#047857] flex items-center gap-1.5">
                              <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>
                                {substitutionSummary.completableWithSwaps
                                  ? 'Complete this recipe with your pantry'
                                  : `${substitutionSummary.swaps.length} pantry ${
                                      substitutionSummary.swaps.length === 1
                                        ? 'substitution'
                                        : 'substitutions'
                                    } available`}
                              </span>
                            </p>
                            {appliedSwapCount < substitutionSummary.swaps.length ? (
                              <button
                                type="button"
                                onClick={applyAllSwaps}
                                className="text-xs font-semibold text-[#047857] hover:underline whitespace-nowrap shrink-0"
                              >
                                Apply all swaps
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setAppliedSwaps({})}
                                className="text-xs font-medium text-[#334155] hover:text-[#0F172A] hover:underline whitespace-nowrap shrink-0"
                              >
                                Reset swaps
                              </button>
                            )}
                          </div>
                          <p className="text-xs text-[#334155] leading-relaxed">
                            Tap a suggestion below to swap in an ingredient you already stock. Swapped items are automatically skipped when adding to your grocery list.
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  <ul className="divide-y divide-[#CBD5E1]">
                    {recipe.ingredients.map((ing, idx) => {
                      const inPantry = pantryMatch.matchedIngredients.includes(ing.name);
                      const isDone = Boolean(checkedIngredients[idx]);
                      const swapSuggestion = swapsByIndex.get(idx);
                      const activeSwap = appliedSwaps[idx];

                      return (
                        <li key={`${ing.name}-${idx}`} className="py-3 space-y-2">
                          <label className="flex items-start gap-3 cursor-pointer min-h-[36px]">
                            <input
                              type="checkbox"
                              checked={isDone}
                              onChange={() =>
                                setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }))
                              }
                              className="mt-1 w-4 h-4 accent-[#047857] rounded shrink-0"
                            />
                            <span
                              className={`text-base leading-snug flex-1 ${
                                isDone ? 'line-through text-[#334155]/70' : 'text-[#0F172A]'
                              }`}
                            >
                              <strong className="font-mono tabular-nums font-medium">
                                {formatQuantity(ing.quantity * multiplier)} {ing.unit}
                              </strong>{' '}
                              {activeSwap ? (
                                <>
                                  <span className="font-semibold text-[#047857]">
                                    {activeSwap.pantryItem}
                                  </span>{' '}
                                  <span className="text-xs text-[#334155] line-through">
                                    {ing.name}
                                  </span>
                                </>
                              ) : (
                                ing.name
                              )}
                              {inPantry && (
                                <span className="ml-2 inline-flex items-center gap-1 text-xs font-medium text-[#047857]">
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  In pantry
                                </span>
                              )}
                            </span>
                          </label>

                          {/* Inline Pantry Substitution Suggestions */}
                          {!inPantry && swapSuggestion && (
                            <div className="pl-7 space-y-1.5">
                              <div className="flex flex-wrap items-center gap-2">
                                {swapSuggestion.allAvailableOptions.map((opt) => {
                                  const isSelected = activeSwap?.pantryItem === opt.pantryItem;
                                  return (
                                    <button
                                      key={opt.pantryItem}
                                      type="button"
                                      aria-pressed={isSelected}
                                      onClick={() => toggleSwap(idx, opt.pantryItem, opt.ratioNote)}
                                      className={`inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors ${
                                        isSelected
                                          ? 'bg-[#047857] border-[#047857] text-white'
                                          : 'bg-[#F6F7FB] border-[#CBD5E1] text-[#0F172A] hover:border-[#047857]'
                                      }`}
                                    >
                                      <ArrowLeftRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                                      <span>
                                        {isSelected
                                          ? `Using ${opt.pantryItem} (Undo)`
                                          : `Swap with ${opt.pantryItem}`}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                              <p className="text-xs text-[#334155] leading-relaxed">
                                {activeSwap
                                  ? activeSwap.ratioNote
                                  : swapSuggestion.ratioNote}
                              </p>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Method Column */}
                <div className="md:col-span-7 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif text-xl font-semibold text-[#0F172A]">Preparation Steps</h3>
                    <span className="inline-flex items-center gap-1.5 text-sm text-[#334155] font-mono tabular-nums">
                      <Clock className="w-4 h-4" aria-hidden="true" />
                      Prep {recipe.prepMinutes}m · Cook {recipe.cookMinutes}m
                    </span>
                  </div>

                  <ol className="space-y-5">
                    {recipe.steps.map((step, idx) => (
                      <li key={idx} className="flex gap-4">
                        <span className="font-mono tabular-nums text-sm font-semibold text-[#047857] pt-0.5 shrink-0 w-6">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        <div className="space-y-2.5 flex-1">
                          <p className="text-base text-[#0F172A] leading-relaxed">{step.instruction}</p>
                          <div className="flex flex-wrap items-center gap-2">
                            {step.timerMinutes && (
                              <button
                                type="button"
                                onClick={() => {
                                  onStartTimer(
                                    step.timerMinutes! * 60,
                                    step.timerLabel || `${recipe.title} — Step ${idx + 1}`
                                  );
                                  showToast(`Timer started for ${step.timerMinutes} minutes.`);
                                }}
                                className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-[#047857]/40 text-[#047857] text-xs font-medium hover:bg-[#047857] hover:text-white transition-colors"
                              >
                                <Timer className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Start {step.timerMinutes} min timer</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleReadStep(idx)}
                              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-[#334155] text-xs font-medium hover:text-[#0F172A] hover:bg-[#EAEFF7] transition-colors"
                            >
                              <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Read aloud</span>
                            </button>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <CollectionPickerModal
        recipe={showCollectionPicker ? recipe : null}
        onClose={() => setShowCollectionPicker(false)}
      />

      {typeof document !== 'undefined' &&
        createPortal(
          <article className="recipe-print-sheet" aria-hidden="true">
            <div className="print-masthead">
              <span className="print-brand">Hearth &amp; Pantry</span>
              <span className="print-masthead-meta">
                Offline Kitchen Recipe Card · {getTodayDateString()}
              </span>
            </div>

            <div className="print-hero">
              <div className="print-hero-text">
                <p className="print-kicker">
                  {recipe.cuisine} · {recipe.course}
                  {recipe.authorName ? ` · Shared by ${recipe.authorName}` : ''}
                  {familyRatingStats.overallAverage !== null
                    ? ` · Family rating: ${familyRatingStats.overallAverage.toFixed(1)}/5 (${familyRatingStats.totalCount})`
                    : personalRating
                    ? ` · Your rating: ${personalRating.rating}/5`
                    : ''}
                </p>
                <h1 className="print-title">{recipe.title}</h1>
                <p className="print-summary">{recipe.summary}</p>
                {recipe.dietaryTags.length > 0 && (
                  <p className="print-dietary">{recipe.dietaryTags.join(' · ')}</p>
                )}
              </div>

              {printableImageUrl && !printPhotoFailed && (
                <div className="print-photo-wrap">
                  <img
                    src={printableImageUrl}
                    alt={`${recipe.title} — ${recipe.cuisine} dish`}
                    referrerPolicy="no-referrer"
                    onError={() => setPrintPhotoFailed(true)}
                    className="print-photo"
                  />
                </div>
              )}
            </div>

            <div className="print-facts">
              <div>
                <span className="print-fact-label">Prep Time</span>
                <span className="print-fact-value">{recipe.prepMinutes} min</span>
              </div>
              <div>
                <span className="print-fact-label">Cook Time</span>
                <span className="print-fact-value">{recipe.cookMinutes} min</span>
              </div>
              <div>
                <span className="print-fact-label">Total Time</span>
                <span className="print-fact-value">
                  {recipe.prepMinutes + recipe.cookMinutes} min
                </span>
              </div>
              <div>
                <span className="print-fact-label">Yield</span>
                <span className="print-fact-value">
                  {servings} {servings === 1 ? 'serving' : 'servings'}
                </span>
                {servings !== recipe.servings && (
                  <span className="print-fact-sub">Scaled from {recipe.servings}</span>
                )}
              </div>
            </div>

            <div className="print-body">
              <section className="print-ingredients-col">
                <h2 className="print-section-heading">Ingredients</h2>
                <ul className="print-ingredient-list">
                  {recipe.ingredients.map((ing, idx) => {
                    const activeSwap = appliedSwaps[idx];
                    return (
                      <li key={`print-ing-${ing.name}-${idx}`} className="print-ingredient-item">
                        <span className="print-checkbox" />
                        <span>
                          <span className="print-qty">
                            {formatQuantity(ing.quantity * multiplier)} {ing.unit}
                          </span>{' '}
                          {activeSwap ? activeSwap.pantryItem : ing.name}
                          {activeSwap && (
                            <span className="print-swap-note">
                              Swapped for {ing.name} ({activeSwap.ratioNote})
                            </span>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <div className="print-notes">
                  <h3 className="print-notes-title">Kitchen Notes</h3>
                  <div className="print-note-line" />
                  <div className="print-note-line" />
                  <div className="print-note-line" />
                </div>
              </section>

              <section>
                <h2 className="print-section-heading">Preparation Steps</h2>
                <ol className="print-steps-list">
                  {recipe.steps.map((step, idx) => (
                    <li key={`print-step-${idx}`} className="print-step-item">
                      <span className="print-step-num">{String(idx + 1).padStart(2, '0')}.</span>
                      <div className="print-step-content">
                        <p className="print-step-text">{step.instruction}</p>
                        {step.timerMinutes && (
                          <span className="print-step-timer">
                            Timer: {step.timerMinutes} min
                            {step.timerLabel ? ` · ${step.timerLabel}` : ''}
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            </div>

            <section className="print-nutrition">
              <div className="print-nutrition-header">
                <h2 className="print-nutrition-title">Nutrition per Serving</h2>
                <span className="print-nutrition-sub">
                  Protein {macroStats.proteinPct}% · Carbs {macroStats.carbsPct}% · Fat{' '}
                  {macroStats.fatPct}%
                </span>
              </div>
              <div className="print-nutrition-grid">
                <div>
                  <span className="print-nutrition-cell-label">Calories</span>
                  <span className="print-nutrition-cell-value">{recipe.nutrition.calories}</span>
                </div>
                <div>
                  <span className="print-nutrition-cell-label">Protein</span>
                  <span className="print-nutrition-cell-value">{recipe.nutrition.protein}g</span>
                </div>
                <div>
                  <span className="print-nutrition-cell-label">Carbs</span>
                  <span className="print-nutrition-cell-value">{recipe.nutrition.carbs}g</span>
                </div>
                <div>
                  <span className="print-nutrition-cell-label">Fat</span>
                  <span className="print-nutrition-cell-value">{recipe.nutrition.fat}g</span>
                </div>
                <div>
                  <span className="print-nutrition-cell-label">Fiber</span>
                  <span className="print-nutrition-cell-value">{recipe.nutrition.fiber}g</span>
                </div>
                <div>
                  <span className="print-nutrition-cell-label">Sodium</span>
                  <span className="print-nutrition-cell-value">{recipe.nutrition.sodium}mg</span>
                </div>
                <div>
                  <span className="print-nutrition-cell-label">Sugar</span>
                  <span className="print-nutrition-cell-value">{recipe.nutrition.sugar}g</span>
                </div>
              </div>
            </section>

            <div className="print-footer">
              <span>
                Hearth &amp; Pantry — Everyday Offline Kitchen Companion
                {recipe.commonsSource ? ` · Source: ${recipe.commonsSource}` : ''}
              </span>
              <span>
                {servings} {servings === 1 ? 'serving' : 'servings'} · {recipe.prepMinutes + recipe.cookMinutes}{' '}
                min total
              </span>
            </div>
          </article>,
          document.body
        )}
    </div>
  );
};
