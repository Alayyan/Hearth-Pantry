import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  BookPlus,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Folder,
  FolderCheck,
  FolderPlus,
  Globe,
  Heart,
  Loader2,
  Package,
  Plus,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import {
  ALL_DIETARY_TAGS,
  COMMON_PANTRY_STAPLES,
  HERO_IMAGE_URL,
  matchRecipeToPantry,
} from '../data/recipes';
import { categorizeIngredientByAisle } from '../data/aisleCategorizer';
import {
  createRandomSeed,
  hashStringWithSeed,
  orderRecipesDiversely,
} from '../data/recipeDiversity';
import { getRecipeSubstitutions } from '../data/substitutions';
import { useKitchenData } from '../context/KitchenDataContext';
import { useRecipeThumbnails } from '../context/RecipeThumbnailContext';
import type { DietaryTag, MealCourse, Recipe } from '../types';
import { CollectionPickerModal } from './CollectionPickerModal';
import { RecipeVisual } from './RecipeVisual';

const RECIPES_PER_PAGE = 24;

interface RecipeBrowserProps {
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  onlyReadyToCook: boolean;
  setOnlyReadyToCook: React.Dispatch<React.SetStateAction<boolean>>;
  selectedCollectionId: string | null;
  setSelectedCollectionId: (id: string | null) => void;
  onOpenPantry: () => void;
  onOpenProfileCollections: () => void;
  onSelectRecipe: (recipe: Recipe, openCookingMode?: boolean) => void;
}

type SortOption = 'random' | 'pantry' | 'quickest' | 'calories' | 'protein' | 'sugar';

interface NutritionFilterState {
  maxCalories: string;
  minProtein: string;
  maxSugar: string;
  maxCarbs: string;
  minFiber: string;
}

const EMPTY_NUTRITION_FILTER: NutritionFilterState = {
  maxCalories: '',
  minProtein: '',
  maxSugar: '',
  maxCarbs: '',
  minFiber: '',
};

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

export const RecipeBrowser: React.FC<RecipeBrowserProps> = ({
  searchQuery,
  setSearchQuery,
  onlyReadyToCook,
  setOnlyReadyToCook,
  selectedCollectionId,
  setSelectedCollectionId,
  onOpenPantry,
  onOpenProfileCollections,
  onSelectRecipe,
}) => {
  const {
    user,
    profile,
    allRecipes,
    recipeCollections,
    toggleFavorite,
    togglePantryIngredient,
    addCustomPantryIngredient,
    clearPantryIngredients,
    toggleDietaryPreference,
    clearDietaryPreferences,
    createSharedRecipe,
  } = useKitchenData();

  const [collectionPickerRecipe, setCollectionPickerRecipe] = useState<Recipe | null>(null);

  const {
    getThumbnail,
    generatedCount,
    autoGenerateOnBrowse,
    setAutoGenerateOnBrowse,
    batchState,
    lastError,
    clearLastError,
    generateBatchThumbnails,
    cancelBatch,
    clearGeneratedThumbnails,
  } = useRecipeThumbnails();
  const lastAutoBatchKeyRef = useRef<string>('');

  const [courseFilter, setCourseFilter] = useState<'All' | MealCourse>('All');
  const [cuisineFilter, setCuisineFilter] = useState<string>('All');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('random');
  const [shuffleSeed, setShuffleSeed] = useState<number>(() => createRandomSeed());
  const [nutritionFilter, setNutritionFilter] = useState<NutritionFilterState>(
    EMPTY_NUTRITION_FILTER
  );
  const [currentPage, setCurrentPage] = useState(1);
  const [customPantryInput, setCustomPantryInput] = useState('');
  const [showPantryPanel, setShowPantryPanel] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const parsedNutrition = useMemo(
    () => ({
      maxCalories: parseOptionalNumber(nutritionFilter.maxCalories),
      minProtein: parseOptionalNumber(nutritionFilter.minProtein),
      maxSugar: parseOptionalNumber(nutritionFilter.maxSugar),
      maxCarbs: parseOptionalNumber(nutritionFilter.maxCarbs),
      minFiber: parseOptionalNumber(nutritionFilter.minFiber),
    }),
    [nutritionFilter]
  );

  const activeNutritionFilterCount = useMemo(() => {
    return Object.values(parsedNutrition).filter((v) => v !== null).length;
  }, [parsedNutrition]);

  const clearNutritionFilters = () => {
    setNutritionFilter(EMPTY_NUTRITION_FILTER);
  };

  // Create Recipe Form State
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newCuisine, setNewCuisine] = useState('Family Kitchen');
  const [newCourse, setNewCourse] = useState<MealCourse>('Dinner');
  const [newPrep, setNewPrep] = useState(10);
  const [newCook, setNewCook] = useState(20);
  const [newServings, setNewServings] = useState(4);
  const [newCalories, setNewCalories] = useState(380);
  const [newProtein, setNewProtein] = useState(22);
  const [newCarbs, setNewCarbs] = useState(38);
  const [newFat, setNewFat] = useState(14);
  const [newTags, setNewTags] = useState<DietaryTag[]>(['Gluten-Free']);
  const [newIngredientsRaw, setNewIngredientsRaw] = useState(
    '2 cups Spinach\n2 tbsp Olive Oil\n3 cloves Garlic'
  );
  const [newStepsRaw, setNewStepsRaw] = useState(
    'Warm olive oil in a wide pan over medium heat.\nSauté garlic and spinach for 4 minutes until tender.'
  );
  const [newVisibility, setNewVisibility] = useState<'public' | 'private'>('public');

  // Precompute available cuisines with recipe counts
  const cuisineOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of allRecipes) {
      counts.set(r.cuisine, (counts.get(r.cuisine) || 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [allRecipes]);

  // Precompute lowercase search text once per catalog load
  const searchIndex = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of allRecipes) {
      const ingText = r.ingredients.map((i) => i.name).join(' ');
      const tagText = r.dietaryTags.join(' ');
      map.set(
        r.id,
        `${r.title} ${r.cuisine} ${r.course} ${r.summary} ${ingText} ${tagText} ${r.commonsSource || ''}`.toLowerCase()
      );
    }
    return map;
  }, [allRecipes]);

  // Memoize pantry + substitution evaluation separately from search/sort/page changes
  const pantryEvaluation = useMemo(() => {
    const map = new Map<
      string,
      {
        match: ReturnType<typeof matchRecipeToPantry>;
        subs: ReturnType<typeof getRecipeSubstitutions>;
      }
    >();
    let exact = 0;
    let withSwaps = 0;
    let near = 0;

    for (const recipe of allRecipes) {
      const match = matchRecipeToPantry(recipe, profile.pantryIngredients);
      const subs = getRecipeSubstitutions(
        recipe,
        profile.pantryIngredients,
        profile.dietaryPreferences,
        match
      );
      map.set(recipe.id, { match, subs });

      if (match.totalCount > 0 && match.missingIngredients.length === 0) {
        exact += 1;
      } else if (subs.completableWithSwaps) {
        withSwaps += 1;
      } else if (subs.unmatchedMissing.length <= 2 && match.matchedCount + subs.swaps.length > 0) {
        near += 1;
      }
    }
    return { map, readyCounts: { exact, withSwaps, near } };
  }, [allRecipes, profile.pantryIngredients, profile.dietaryPreferences]);

  const readyCounts = pantryEvaluation.readyCounts;

  const favoriteSet = useMemo(
    () => new Set(profile.favoriteRecipeIds),
    [profile.favoriteRecipeIds]
  );

  const activeCollection = useMemo(
    () => recipeCollections.find((c) => c.id === selectedCollectionId) || null,
    [recipeCollections, selectedCollectionId]
  );

  const activeCollectionSet = useMemo(
    () => (activeCollection ? new Set(activeCollection.recipeIds) : null),
    [activeCollection]
  );

  const collectionsByRecipeId = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const col of recipeCollections) {
      for (const rId of col.recipeIds) {
        const list = map.get(rId);
        if (list) {
          list.push(col.name);
        } else {
          map.set(rId, [col.name]);
        }
      }
    }
    return map;
  }, [recipeCollections]);

  // Reset to page 1 when filters, sort, or shuffle change
  useEffect(() => {
    setCurrentPage(1);
  }, [
    searchQuery,
    courseFilter,
    cuisineFilter,
    selectedCollectionId,
    onlyFavorites,
    onlyReadyToCook,
    sortBy,
    shuffleSeed,
    profile.dietaryPreferences,
    nutritionFilter,
  ]);

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qTerms = q ? q.split(/\s+/).filter(Boolean) : [];
    const hasPantry = profile.pantryIngredients.length > 0;
    const hasDiets = profile.dietaryPreferences.length > 0;
    const { maxCalories, minProtein, maxSugar, maxCarbs, minFiber } = parsedNutrition;

    const matched: Array<{
      recipe: Recipe;
      match: ReturnType<typeof matchRecipeToPantry>;
      subs: ReturnType<typeof getRecipeSubstitutions>;
    }> = [];

    for (const recipe of allRecipes) {
      if (activeCollectionSet && !activeCollectionSet.has(recipe.id)) continue;
      if (onlyFavorites && !favoriteSet.has(recipe.id)) continue;
      if (courseFilter !== 'All' && recipe.course !== courseFilter) continue;
      if (cuisineFilter !== 'All' && recipe.cuisine !== cuisineFilter) continue;

      if (maxCalories !== null && recipe.nutrition.calories > maxCalories) continue;
      if (minProtein !== null && recipe.nutrition.protein < minProtein) continue;
      if (maxSugar !== null && recipe.nutrition.sugar > maxSugar) continue;
      if (maxCarbs !== null && recipe.nutrition.carbs > maxCarbs) continue;
      if (minFiber !== null && recipe.nutrition.fiber < minFiber) continue;

      if (hasDiets) {
        let satisfiesAll = true;
        for (const tag of profile.dietaryPreferences) {
          if (!recipe.dietaryTags.includes(tag)) {
            satisfiesAll = false;
            break;
          }
        }
        if (!satisfiesAll) continue;
      }

      const evalData = pantryEvaluation.map.get(recipe.id);
      if (!evalData) continue;

      if (onlyReadyToCook && hasPantry && evalData.subs.unmatchedMissing.length > 2) {
        continue;
      }

      if (qTerms.length > 0) {
        const hay = searchIndex.get(recipe.id) || '';
        let matchesAllTerms = true;
        for (const term of qTerms) {
          if (!hay.includes(term)) {
            matchesAllTerms = false;
            break;
          }
        }
        if (!matchesAllTerms) continue;
      }

      matched.push({ recipe, match: evalData.match, subs: evalData.subs });
    }

    if (sortBy === 'random') {
      return orderRecipesDiversely(matched, 'random', shuffleSeed, RECIPES_PER_PAGE);
    }

    const tieBreak = (a: (typeof matched)[number], b: (typeof matched)[number]) =>
      hashStringWithSeed(a.recipe.id, shuffleSeed) -
      hashStringWithSeed(b.recipe.id, shuffleSeed);

    if (sortBy === 'pantry' && hasPantry) {
      matched.sort((a, b) => {
        const rank = (item: (typeof matched)[number]) => {
          if (item.match.totalCount > 0 && item.match.missingIngredients.length === 0) return 3;
          if (item.subs.completableWithSwaps) return 2;
          return 1;
        };
        const rDiff = rank(b) - rank(a);
        if (rDiff !== 0) return rDiff;
        const aCov = (a.match.matchedCount + a.subs.swaps.length) / Math.max(1, a.match.totalCount);
        const bCov = (b.match.matchedCount + b.subs.swaps.length) / Math.max(1, b.match.totalCount);
        if (bCov !== aCov) return bCov - aCov;
        return tieBreak(a, b);
      });
    } else if (sortBy === 'pantry') {
      matched.sort(tieBreak);
    } else if (sortBy === 'quickest') {
      matched.sort((a, b) => {
        const diff =
          a.recipe.prepMinutes +
          a.recipe.cookMinutes -
          (b.recipe.prepMinutes + b.recipe.cookMinutes);
        return diff !== 0 ? diff : tieBreak(a, b);
      });
    } else if (sortBy === 'calories') {
      matched.sort((a, b) => {
        const diff = a.recipe.nutrition.calories - b.recipe.nutrition.calories;
        return diff !== 0 ? diff : tieBreak(a, b);
      });
    } else if (sortBy === 'protein') {
      matched.sort((a, b) => {
        const diff = b.recipe.nutrition.protein - a.recipe.nutrition.protein;
        return diff !== 0 ? diff : tieBreak(a, b);
      });
    } else if (sortBy === 'sugar') {
      matched.sort((a, b) => {
        const diff = a.recipe.nutrition.sugar - b.recipe.nutrition.sugar;
        return diff !== 0 ? diff : tieBreak(a, b);
      });
    }

    return orderRecipesDiversely(matched, 'sorted', shuffleSeed, RECIPES_PER_PAGE);
  }, [
    allRecipes,
    searchQuery,
    activeCollectionSet,
    onlyFavorites,
    favoriteSet,
    courseFilter,
    cuisineFilter,
    profile.dietaryPreferences,
    profile.pantryIngredients.length,
    onlyReadyToCook,
    sortBy,
    shuffleSeed,
    parsedNutrition,
    pantryEvaluation.map,
    searchIndex,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredRecipes.length / RECIPES_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRecipes = useMemo(() => {
    const start = (safePage - 1) * RECIPES_PER_PAGE;
    return filteredRecipes.slice(start, start + RECIPES_PER_PAGE);
  }, [filteredRecipes, safePage]);

  const missingOnPageRecipes = useMemo(
    () =>
      paginatedRecipes
        .map((entry) => entry.recipe)
        .filter((recipe) => !recipe.imageUrl && !getThumbnail(recipe.id)),
    [paginatedRecipes, getThumbnail]
  );

  const pageRecipeKey = useMemo(
    () => paginatedRecipes.map((entry) => entry.recipe.id).join(','),
    [paginatedRecipes]
  );

  useEffect(() => {
    if (!autoGenerateOnBrowse) {
      lastAutoBatchKeyRef.current = '';
      return;
    }
    if (batchState.active || missingOnPageRecipes.length === 0) {
      return;
    }
    if (lastAutoBatchKeyRef.current === pageRecipeKey) {
      return;
    }
    lastAutoBatchKeyRef.current = pageRecipeKey;
    void generateBatchThumbnails(missingOnPageRecipes, { silent: true });
  }, [
    autoGenerateOnBrowse,
    batchState.active,
    missingOnPageRecipes,
    pageRecipeKey,
    generateBatchThumbnails,
  ]);

  const handleAddCustomPantry = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customPantryInput.trim()) return;
    void addCustomPantryIngredient(customPantryInput);
    setCustomPantryInput('');
  };

  const handleCreateRecipeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsedIngredients = newIngredientsRaw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 40)
      .map((line) => {
        const parts = line.split(/\s+/);
        const qty = parseFloat(parts[0]);
        if (!Number.isNaN(qty) && parts.length >= 3) {
          const ingredientName = parts.slice(2).join(' ').slice(0, 96);
          return {
            quantity: Math.max(0.25, qty),
            unit: parts[1].slice(0, 24),
            name: ingredientName,
            category: categorizeIngredientByAisle(ingredientName).aisle,
          };
        }
        const ingredientName = line.slice(0, 96);
        return {
          quantity: 1,
          unit: 'portion',
          name: ingredientName,
          category: categorizeIngredientByAisle(ingredientName).aisle,
        };
      });

    const parsedSteps = newStepsRaw
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 30)
      .map((instruction) => {
        const minMatch = instruction.match(/(\d+)\s*(?:min|minute|minutes)/i);
        return {
          instruction,
          timerMinutes: minMatch ? Math.min(240, parseInt(minMatch[1], 10)) : undefined,
        };
      });

    if (newTitle.trim().length < 2 || parsedIngredients.length === 0 || parsedSteps.length === 0) {
      return;
    }

    const id = await createSharedRecipe({
      title: newTitle.trim(),
      summary: newSummary.trim() || 'A treasured homemade family recipe.',
      cuisine: newCuisine.trim() || 'Home Kitchen',
      course: newCourse,
      prepMinutes: Number(newPrep) || 10,
      cookMinutes: Number(newCook) || 15,
      servings: Number(newServings) || 4,
      dietaryTags: newTags,
      ingredients: parsedIngredients,
      steps: parsedSteps,
      nutrition: {
        calories: Number(newCalories) || 350,
        protein: Number(newProtein) || 18,
        carbs: Number(newCarbs) || 35,
        fat: Number(newFat) || 12,
        fiber: 6,
        sodium: 320,
        sugar: 4,
      },
      visibility: newVisibility,
    });

    if (id) {
      setShowCreateModal(false);
      setNewTitle('');
      setNewSummary('');
    }
  };

  return (
    <div className="space-y-10">
      {/* Editorial Split Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between py-2 space-y-6">
          <div className="space-y-4">
            <p className="text-sm font-medium text-[#047857]">
              {allRecipes.length.toLocaleString()} offline-ready global recipes · {cuisineOptions.length} world cultures · Plant-forward &amp; open-commons
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#0F172A] leading-[1.12] tracking-tight">
              Cook with what is already in your kitchen.
            </h1>
            <p className="text-base sm:text-lg text-[#334155] leading-relaxed max-w-[60ch]">
              Explore wholesome vegetarian, vegan, and cultural dishes from around the world—filter by dietary needs and pantry staples, view full nutrition facts, and cook hands-free even offline.
            </p>
          </div>

          {/* Primary Search Input */}
          <div className="space-y-3">
            <div className="relative">
              <Search
                className="w-5 h-5 text-[#334155] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search 10,000+ recipes by dish, culture, commons library, or ingredient (e.g., Sri Lankan, Ethiopian, vegan)..."
                aria-label="Search recipes"
                className="w-full min-h-[52px] pl-12 pr-12 rounded-xl border border-[#CBD5E1] bg-white text-base text-[#0F172A] placeholder:text-[#334155]/75 focus:border-[#047857]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-lg text-[#334155] hover:bg-[#EAEFF7]"
                  aria-label="Clear search"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenPantry}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] transition-colors whitespace-nowrap"
              >
                <Package className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Manage Pantry ({profile.pantryIngredients.length})</span>
              </button>

              <button
                type="button"
                aria-pressed={onlyReadyToCook}
                onClick={() => setOnlyReadyToCook((prev) => !prev)}
                className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
                  onlyReadyToCook
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-[#0F172A] border-[#CBD5E1] hover:border-[#047857]'
                }`}
              >
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  Ready to Cook ({readyCounts.exact + readyCounts.withSwaps + readyCounts.near})
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowPantryPanel((prev) => !prev)}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#0F172A] text-sm font-medium hover:border-[#047857] transition-colors whitespace-nowrap"
              >
                <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {showPantryPanel
                    ? 'Hide Filters'
                    : `Diet, Nutrition & Pantry${
                        activeNutritionFilterCount > 0 ? ` (${activeNutritionFilterCount})` : ''
                      }`}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setOnlyFavorites((prev) => !prev)}
                className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
                  onlyFavorites
                    ? 'bg-[#0F172A] text-white border-[#0F172A]'
                    : 'bg-white text-[#0F172A] border-[#CBD5E1] hover:border-[#047857]'
                }`}
              >
                <Heart className={`w-4 h-4 ${onlyFavorites ? 'fill-current' : ''}`} aria-hidden="true" />
                <span>Favorites ({profile.favoriteRecipeIds.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium bg-white border border-[#CBD5E1] text-[#0F172A] hover:border-[#047857] transition-colors whitespace-nowrap"
              >
                <BookPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Share Recipe</span>
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="w-full aspect-[16/9] lg:aspect-auto lg:h-full rounded-2xl overflow-hidden bg-[#EAEFF7]">
            <img
              src={HERO_IMAGE_URL}
              alt="Sunlit farmhouse kitchen counter with heirloom tomatoes, fresh herbs, olive oil, and citrus"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Dietary Preferences & Available Ingredients Filter Panel */}
      {showPantryPanel && (
        <section
          aria-label="Dietary preferences and pantry ingredients filters"
          className="bg-white border border-[#CBD5E1] rounded-2xl p-6 space-y-6"
        >
          {/* Dietary Preferences Row */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-serif text-lg font-semibold text-[#0F172A]">
                Dietary Preferences
              </h2>
              {profile.dietaryPreferences.length > 0 && (
                <button
                  type="button"
                  onClick={() => void clearDietaryPreferences()}
                  className="text-sm font-medium text-[#047857] hover:underline"
                >
                  Clear dietary filters
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {ALL_DIETARY_TAGS.map((tag) => {
                const active = profile.dietaryPreferences.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    onClick={() => void toggleDietaryPreference(tag)}
                    className={`min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#047857] border-[#047857] text-white'
                        : 'bg-[#F6F7FB] border-[#CBD5E1] text-[#0F172A] hover:border-[#047857]'
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nutritional Targets Row */}
          <div className="space-y-3 border-t border-[#CBD5E1] pt-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-lg font-semibold text-[#0F172A]">
                  Nutritional Targets (Per Serving)
                </h2>
                <p className="text-sm text-[#334155]">
                  Combine exact calorie, protein, sugar, carb, or fiber thresholds with your dietary preferences.
                </p>
              </div>
              {activeNutritionFilterCount > 0 && (
                <button
                  type="button"
                  onClick={clearNutritionFilters}
                  className="text-sm font-medium text-[#047857] hover:underline whitespace-nowrap"
                >
                  Clear nutrition filters ({activeNutritionFilterCount})
                </button>
              )}
            </div>

            {/* Quick One-Tap Presets */}
            <div className="flex flex-wrap gap-2">
              {[
                {
                  label: 'Light Meal (≤ 400 kcal)',
                  active: nutritionFilter.maxCalories === '400',
                  toggle: () =>
                    setNutritionFilter((prev) => ({
                      ...prev,
                      maxCalories: prev.maxCalories === '400' ? '' : '400',
                    })),
                },
                {
                  label: 'High Protein (20g+)',
                  active: nutritionFilter.minProtein === '20',
                  toggle: () =>
                    setNutritionFilter((prev) => ({
                      ...prev,
                      minProtein: prev.minProtein === '20' ? '' : '20',
                    })),
                },
                {
                  label: 'Low Sugar (≤ 6g)',
                  active: nutritionFilter.maxSugar === '6',
                  toggle: () =>
                    setNutritionFilter((prev) => ({
                      ...prev,
                      maxSugar: prev.maxSugar === '6' ? '' : '6',
                    })),
                },
                {
                  label: 'Lower Carb (≤ 30g)',
                  active: nutritionFilter.maxCarbs === '30',
                  toggle: () =>
                    setNutritionFilter((prev) => ({
                      ...prev,
                      maxCarbs: prev.maxCarbs === '30' ? '' : '30',
                    })),
                },
                {
                  label: 'High Fiber (10g+)',
                  active: nutritionFilter.minFiber === '10',
                  toggle: () =>
                    setNutritionFilter((prev) => ({
                      ...prev,
                      minFiber: prev.minFiber === '10' ? '' : '10',
                    })),
                },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={preset.active}
                  onClick={preset.toggle}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                    preset.active
                      ? 'bg-[#047857] border-[#047857] text-white'
                      : 'bg-[#F6F7FB] border-[#CBD5E1] text-[#0F172A] hover:border-[#047857]'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {/* Exact Value Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
              <div>
                <label
                  htmlFor="filter-max-calories"
                  className="block text-xs font-medium text-[#334155] mb-1"
                >
                  Max Calories (kcal)
                </label>
                <input
                  id="filter-max-calories"
                  type="number"
                  min={0}
                  max={2500}
                  step={25}
                  value={nutritionFilter.maxCalories}
                  onChange={(e) =>
                    setNutritionFilter((prev) => ({ ...prev, maxCalories: e.target.value }))
                  }
                  placeholder="Any (e.g. 450)"
                  className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm font-mono tabular-nums text-[#0F172A]"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-min-protein"
                  className="block text-xs font-medium text-[#334155] mb-1"
                >
                  Min Protein (g)
                </label>
                <input
                  id="filter-min-protein"
                  type="number"
                  min={0}
                  max={150}
                  step={1}
                  value={nutritionFilter.minProtein}
                  onChange={(e) =>
                    setNutritionFilter((prev) => ({ ...prev, minProtein: e.target.value }))
                  }
                  placeholder="Any (e.g. 18)"
                  className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm font-mono tabular-nums text-[#0F172A]"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-max-sugar"
                  className="block text-xs font-medium text-[#334155] mb-1"
                >
                  Max Sugar (g)
                </label>
                <input
                  id="filter-max-sugar"
                  type="number"
                  min={0}
                  max={100}
                  step={1}
                  value={nutritionFilter.maxSugar}
                  onChange={(e) =>
                    setNutritionFilter((prev) => ({ ...prev, maxSugar: e.target.value }))
                  }
                  placeholder="Any (e.g. 8)"
                  className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm font-mono tabular-nums text-[#0F172A]"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-max-carbs"
                  className="block text-xs font-medium text-[#334155] mb-1"
                >
                  Max Carbs (g)
                </label>
                <input
                  id="filter-max-carbs"
                  type="number"
                  min={0}
                  max={200}
                  step={5}
                  value={nutritionFilter.maxCarbs}
                  onChange={(e) =>
                    setNutritionFilter((prev) => ({ ...prev, maxCarbs: e.target.value }))
                  }
                  placeholder="Any (e.g. 40)"
                  className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm font-mono tabular-nums text-[#0F172A]"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-min-fiber"
                  className="block text-xs font-medium text-[#334155] mb-1"
                >
                  Min Fiber (g)
                </label>
                <input
                  id="filter-min-fiber"
                  type="number"
                  min={0}
                  max={60}
                  step={1}
                  value={nutritionFilter.minFiber}
                  onChange={(e) =>
                    setNutritionFilter((prev) => ({ ...prev, minFiber: e.target.value }))
                  }
                  placeholder="Any (e.g. 8)"
                  className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm font-mono tabular-nums text-[#0F172A]"
                />
              </div>
            </div>
          </div>

          {/* Available Ingredients ("What's in My Pantry") */}
          <div className="space-y-3 border-t border-[#CBD5E1] pt-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-serif text-lg font-semibold text-[#0F172A]">
                  Available Ingredients in Your Pantry ({profile.pantryIngredients.length} selected)
                </h2>
                <p className="text-sm text-[#334155]">
                  Select ingredients you have on hand to rank recipes by best match and skip them on your grocery list.
                </p>
              </div>
              <div className="flex items-center gap-4">
                <label className="inline-flex items-center gap-2 text-sm text-[#0F172A] cursor-pointer min-h-[40px]">
                  <input
                    type="checkbox"
                    checked={onlyReadyToCook}
                    onChange={(e) => setOnlyReadyToCook(e.target.checked)}
                    className="w-4 h-4 accent-[#047857] rounded"
                  />
                  <span>Ready to cook (≤2 missing)</span>
                </label>
                <button
                  type="button"
                  onClick={onOpenPantry}
                  className="text-sm font-medium text-[#047857] hover:underline whitespace-nowrap"
                >
                  Open full Pantry →
                </button>
                {profile.pantryIngredients.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void clearPantryIngredients()}
                    className="text-sm font-medium text-[#334155] hover:text-[#0F172A] hover:underline whitespace-nowrap"
                  >
                    Clear pantry
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {COMMON_PANTRY_STAPLES.map((item) => {
                const active = profile.pantryIngredients.some(
                  (p) => p.toLowerCase() === item.toLowerCase()
                );
                return (
                  <button
                    key={item}
                    type="button"
                    aria-pressed={active}
                    onClick={() => void togglePantryIngredient(item)}
                    className={`min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#0F172A] border-[#0F172A] text-white'
                        : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:border-[#0F172A]'
                    }`}
                  >
                    {active ? `✓ ${item}` : item}
                  </button>
                );
              })}

              {/* Also show any custom user-added pantry items not in defaults */}
              {profile.pantryIngredients
                .filter(
                  (p) => !COMMON_PANTRY_STAPLES.some((c) => c.toLowerCase() === p.toLowerCase())
                )
                .map((customItem) => (
                  <button
                    key={customItem}
                    type="button"
                    onClick={() => void togglePantryIngredient(customItem)}
                    className="min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium border bg-[#0F172A] border-[#0F172A] text-white whitespace-nowrap"
                  >
                    ✓ {customItem} ×
                  </button>
                ))}
            </div>

            <form onSubmit={handleAddCustomPantry} className="flex flex-wrap sm:flex-nowrap gap-2 pt-1 max-w-md">
              <input
                type="text"
                maxLength={60}
                value={customPantryInput}
                onChange={(e) => setCustomPantryInput(e.target.value)}
                placeholder="Add another ingredient you have (e.g., zucchini)..."
                aria-label="Add custom pantry ingredient"
                className="flex-1 min-h-[44px] rounded-lg border border-[#CBD5E1] px-3.5 text-sm text-[#0F172A]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-lg border border-[#CBD5E1] bg-[#F6F7FB] text-[#0F172A] text-sm font-medium hover:border-[#047857] whitespace-nowrap"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add Staple</span>
              </button>
            </form>
          </div>
        </section>
      )}

      {/* Course Filter Tabs + World Cuisine Selector + Sort Bar */}
      <section className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#CBD5E1] pb-4">
          <div className="flex items-center gap-1 p-1 bg-[#EAEFF7] rounded-lg overflow-x-auto max-w-full">
            {(['All', 'Breakfast', 'Lunch', 'Dinner', 'Soup & Stew', 'Snack'] as const).map(
              (course) => (
                <button
                  key={course}
                  type="button"
                  onClick={() => setCourseFilter(course)}
                  className={`min-h-[38px] px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    courseFilter === course
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-[#334155] hover:text-[#0F172A]'
                  }`}
                >
                  {course}
                </button>
              )
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-[#334155] font-mono tabular-nums">
              {filteredRecipes.length.toLocaleString()}{' '}
              {filteredRecipes.length === 1 ? 'recipe' : 'recipes'}
            </span>

            <div className="relative inline-flex items-center">
              <Folder
                className="w-4 h-4 text-[#047857] absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="collection-filter" className="sr-only">
                Filter by custom collection folder
              </label>
              <select
                id="collection-filter"
                value={selectedCollectionId || ''}
                onChange={(e) => setSelectedCollectionId(e.target.value || null)}
                className="min-h-[40px] rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 text-sm text-[#0F172A]"
              >
                <option value="">All Collections</option>
                {recipeCollections.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.name} ({col.recipeIds.length})
                  </option>
                ))}
              </select>
            </div>

            <div className="relative inline-flex items-center">
              <Globe
                className="w-4 h-4 text-[#047857] absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="cuisine-filter" className="sr-only">
                Filter by world culture or cuisine
              </label>
              <select
                id="cuisine-filter"
                value={cuisineFilter}
                onChange={(e) => setCuisineFilter(e.target.value)}
                className="min-h-[40px] rounded-lg border border-[#CBD5E1] bg-white pl-9 pr-3 text-sm text-[#0F172A]"
              >
                <option value="All">All Cultures ({allRecipes.length.toLocaleString()})</option>
                {cuisineOptions.map(([cuisine, count]) => (
                  <option key={cuisine} value={cuisine}>
                    {cuisine} ({count})
                  </option>
                ))}
              </select>
            </div>

            <label htmlFor="recipe-sort" className="sr-only">
              Sort recipes
            </label>
            <select
              id="recipe-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="min-h-[40px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
            >
              <option value="random">Sort: Random Mix</option>
              <option value="pantry">Sort: Best Pantry Match</option>
              <option value="quickest">Sort: Quickest First</option>
              <option value="calories">Sort: Lowest Calories</option>
              <option value="protein">Sort: Highest Protein</option>
              <option value="sugar">Sort: Lowest Sugar</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setSortBy('random');
                setShuffleSeed(createRandomSeed());
              }}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white text-sm font-medium text-[#0F172A] hover:border-[#047857] hover:text-[#047857] transition-colors whitespace-nowrap"
              title="Deal a fresh random set of distinct recipes"
            >
              <Shuffle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Shuffle</span>
            </button>
          </div>
        </div>

        {/* Active Custom Collection Header */}
        {activeCollection && (
          <div className="bg-[#ECFDF5] border border-[#047857]/35 rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#047857] text-white shrink-0 mt-0.5">
                <Folder className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h2 className="font-serif text-lg font-semibold text-[#0F172A]">
                    {activeCollection.name}
                  </h2>
                  <span className="text-xs font-mono tabular-nums text-[#047857]">
                    {activeCollection.recipeIds.length}{' '}
                    {activeCollection.recipeIds.length === 1 ? 'saved recipe' : 'saved recipes'}
                  </span>
                </div>
                {activeCollection.description && (
                  <p className="text-sm text-[#334155] mt-0.5">{activeCollection.description}</p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenProfileCollections}
                className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white text-xs font-medium text-[#0F172A] hover:border-[#047857] whitespace-nowrap"
              >
                Manage Folders
              </button>
              <button
                type="button"
                onClick={() => setSelectedCollectionId(null)}
                className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#047857] text-white text-xs font-medium hover:bg-[#065F46] whitespace-nowrap"
              >
                Show All Recipes
              </button>
            </div>
          </div>
        )}

        {/* AI Recipe Thumbnail Studio Bar */}
        {filteredRecipes.length > 0 && (
          <div className="bg-white border border-[#CBD5E1] rounded-xl px-4 py-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#ECFDF5] text-[#047857] shrink-0">
                  <Camera className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#0F172A]">
                    Recipe Photo Studio
                  </div>
                  <div className="text-xs text-[#334155] flex flex-wrap items-center gap-1.5">
                    {batchState.active ? (
                      <>
                        <span className="font-mono tabular-nums text-[#047857] font-medium">
                          Generating {batchState.completed} of {batchState.total}
                        </span>
                        {batchState.currentTitle && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate max-w-[260px]">
                              {batchState.currentTitle}
                            </span>
                          </>
                        )}
                      </>
                    ) : missingOnPageRecipes.length > 0 ? (
                      <>
                        <span className="font-mono tabular-nums">
                          {missingOnPageRecipes.length} of {paginatedRecipes.length} recipes on this page lack photos
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {generatedCount.toLocaleString()} AI photos cached offline
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-[#047857] font-medium">
                          All recipes on this page have photos
                        </span>
                        {generatedCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {generatedCount.toLocaleString()} AI photos cached offline
                            </span>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {batchState.active ? (
                  <button
                    type="button"
                    onClick={cancelBatch}
                    className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-medium hover:bg-[#1E293B]"
                  >
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                    <Square className="w-3 h-3 fill-current shrink-0" aria-hidden="true" />
                    <span>Stop Generation</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={missingOnPageRecipes.length === 0}
                    onClick={() => void generateBatchThumbnails(missingOnPageRecipes)}
                    className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-[#047857] text-white text-xs font-medium hover:bg-[#065F46] disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {missingOnPageRecipes.length > 0
                        ? `Generate Page Photos (${missingOnPageRecipes.length})`
                        : 'Page Photos Ready'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  aria-pressed={autoGenerateOnBrowse}
                  onClick={() => setAutoGenerateOnBrowse(!autoGenerateOnBrowse)}
                  className={`inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                    autoGenerateOnBrowse
                      ? 'bg-[#ECFDF5] border-[#047857] text-[#047857]'
                      : 'bg-white border-[#CBD5E1] text-[#334155] hover:border-[#047857] hover:text-[#0F172A]'
                  }`}
                >
                  {autoGenerateOnBrowse && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                  <span>Auto-Generate on Browse</span>
                </button>

                {generatedCount > 0 && !batchState.active && (
                  <button
                    type="button"
                    onClick={() => void clearGeneratedThumbnails()}
                    className="min-h-[40px] px-2.5 py-2 text-xs font-medium text-[#334155] hover:text-[#BE123C]"
                  >
                    Clear Cache
                  </button>
                )}
              </div>
            </div>

            {batchState.active && batchState.total > 0 && (
              <div className="w-full h-1.5 rounded-full bg-[#ECFDF5] overflow-hidden">
                <div
                  className="h-full bg-[#047857] transition-all duration-300"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round(((batchState.completed + batchState.failed) / batchState.total) * 100)
                    )}%`,
                  }}
                />
              </div>
            )}

            {lastError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#FFF1F2] border border-[#FECDD3] text-xs text-[#BE123C]"
              >
                <span>{lastError}</span>
                <button
                  type="button"
                  onClick={clearLastError}
                  aria-label="Dismiss photo generation error"
                  className="p-1 rounded hover:bg-[#FECDD3] shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Recipe Grid */}
        {filteredRecipes.length === 0 ? (
          <div className="bg-white border border-[#CBD5E1] rounded-2xl p-10 text-center space-y-4">
            <h3 className="font-serif text-2xl font-semibold text-[#0F172A]">
              No recipes match those exact filters
            </h3>
            <p className="text-base text-[#334155] max-w-md mx-auto">
              Try relaxing one dietary or nutritional target, choosing &ldquo;All Cultures,&rdquo; or turning off the &ldquo;Ready to cook&rdquo; toggle to see more meals.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCourseFilter('All');
                setCuisineFilter('All');
                setSelectedCollectionId(null);
                setOnlyFavorites(false);
                setOnlyReadyToCook(false);
                clearNutritionFilters();
                void clearDietaryPreferences();
              }}
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46]"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {paginatedRecipes.map(({ recipe, match, subs }) => {
                const isFav = favoriteSet.has(recipe.id);
                const recipeFolders = collectionsByRecipeId.get(recipe.id) || [];
                const totalTime = recipe.prepMinutes + recipe.cookMinutes;
                const canCookNow =
                  profile.pantryIngredients.length > 0 &&
                  match.totalCount > 0 &&
                  match.missingIngredients.length === 0;
                const canCookWithSwaps =
                  profile.pantryIngredients.length > 0 && !canCookNow && subs.completableWithSwaps;
                const almostCookable =
                  profile.pantryIngredients.length > 0 &&
                  !canCookNow &&
                  !canCookWithSwaps &&
                  subs.unmatchedMissing.length <= 2 &&
                  match.matchedCount + subs.swaps.length > 0;

                return (
                  <article
                    key={recipe.id}
                    className={`group rounded-2xl overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:shadow-[0_8px_20px_rgba(15,23,42,0.08)] ${
                      canCookNow
                        ? 'bg-[#ECFDF5] border border-[#047857] ring-1 ring-[#047857]/25'
                        : canCookWithSwaps
                        ? 'bg-[#F0FDF9] border border-[#047857]/55'
                        : 'bg-white border border-[#CBD5E1] hover:border-[#047857]/60'
                    }`}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => onSelectRecipe(recipe, false)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectRecipe(recipe, false);
                        }
                      }}
                      aria-label={`Open ${recipe.title}`}
                      className="block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#047857]"
                    >
                      <RecipeVisual recipe={recipe} className="w-full aspect-[4/3]" allowGenerate />
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        {/* Clean Unboxed Metadata Line (Zero Pills!) */}
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#334155]">
                          <span className="font-medium text-[#047857]">{recipe.cuisine}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{totalTime} min</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{recipe.nutrition.calories} kcal</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{recipe.nutrition.protein}g protein</span>
                          {(parsedNutrition.maxSugar !== null || sortBy === 'sugar') && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{recipe.nutrition.sugar}g sugar</span>
                            </>
                          )}
                          {parsedNutrition.maxCarbs !== null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{recipe.nutrition.carbs}g carbs</span>
                            </>
                          )}
                          {parsedNutrition.minFiber !== null && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{recipe.nutrition.fiber}g fiber</span>
                            </>
                          )}
                        </div>

                      <button
                        type="button"
                        onClick={() => onSelectRecipe(recipe, false)}
                        className="text-left block w-full"
                      >
                        <h3 className="font-serif text-xl font-semibold text-[#0F172A] group-hover:text-[#047857] transition-colors leading-snug">
                          {recipe.title}
                        </h3>
                      </button>

                      <p className="text-sm text-[#334155] line-clamp-2 leading-relaxed">
                        {recipe.summary}
                      </p>

                      {recipe.dietaryTags.length > 0 && (
                        <p className="text-xs text-[#334155] pt-0.5">
                          {recipe.dietaryTags.slice(0, 3).join(' · ')}
                        </p>
                      )}

                      {canCookNow ? (
                        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#047857] pt-1">
                          <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>
                            Ready to cook now — all {match.totalCount} ingredients in your pantry
                          </span>
                        </p>
                      ) : canCookWithSwaps ? (
                        <p className="inline-flex items-start gap-1.5 text-xs font-semibold text-[#047857] pt-1">
                          <ArrowLeftRight className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>
                            Ready with {subs.swaps.length}{' '}
                            {subs.swaps.length === 1 ? 'pantry swap' : 'pantry swaps'}:{' '}
                            {subs.swaps
                              .slice(0, 2)
                              .map(
                                (s) =>
                                  `${s.pantrySubstitute} for ${
                                    s.originalIngredient.pantryKey || s.originalIngredient.name
                                  }`
                              )
                              .join(', ')}
                          </span>
                        </p>
                      ) : almostCookable ? (
                        <div className="space-y-0.5 pt-1">
                          <p className="text-xs font-medium text-[#047857]">
                            Almost ready ({match.matchedCount + subs.swaps.length}/{match.totalCount})
                            {subs.unmatchedMissing.length > 0
                              ? ` · Need ${subs.unmatchedMissing.join(', ')}`
                              : ''}
                          </p>
                          {subs.swaps.length > 0 && (
                            <p className="text-xs text-[#334155]">
                              Swap tip: use {subs.swaps[0].pantrySubstitute} for{' '}
                              {subs.swaps[0].originalIngredient.pantryKey ||
                                subs.swaps[0].originalIngredient.name}
                            </p>
                          )}
                        </div>
                      ) : profile.pantryIngredients.length > 0 ? (
                        <div className="space-y-0.5 pt-1">
                          <p className="text-xs text-[#334155] font-mono tabular-nums">
                            Pantry match: {match.matchedCount}/{match.totalCount} ingredients
                          </p>
                          {subs.swaps.length > 0 && (
                            <p className="text-xs text-[#047857]">
                              +{subs.swaps.length}{' '}
                              {subs.swaps.length === 1 ? 'swap' : 'swaps'} from pantry available
                            </p>
                          )}
                        </div>
                      ) : null}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#CBD5E1]">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectRecipe(recipe, false)}
                          className="min-h-[40px] px-3.5 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] transition-colors whitespace-nowrap"
                        >
                          View Recipe
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectRecipe(recipe, true)}
                          className="min-h-[40px] px-3 py-2 rounded-lg border border-[#CBD5E1] text-[#0F172A] text-sm font-medium hover:border-[#047857] transition-colors whitespace-nowrap"
                        >
                          Cook
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCollectionPickerRecipe(recipe)}
                          title={
                            recipeFolders.length > 0
                              ? `In collections: ${recipeFolders.join(', ')}`
                              : `Save ${recipe.title} to a collection`
                          }
                          aria-label={
                            recipeFolders.length > 0
                              ? `Saved in ${recipeFolders.length} ${
                                  recipeFolders.length === 1 ? 'collection' : 'collections'
                                } (${recipeFolders.join(', ')}). Manage collections for ${recipe.title}`
                              : `Save ${recipe.title} to a collection`
                          }
                          aria-pressed={recipeFolders.length > 0}
                          className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border transition-colors ${
                            recipeFolders.length > 0
                              ? 'bg-[#ECFDF5] border-[#047857] text-[#047857]'
                              : 'border-[#CBD5E1] text-[#334155] hover:text-[#0F172A] hover:border-[#0F172A]'
                          }`}
                        >
                          {recipeFolders.length > 0 ? (
                            <FolderCheck className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <FolderPlus className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => void toggleFavorite(recipe.id)}
                          aria-label={isFav ? `Remove ${recipe.title} from favorites` : `Save ${recipe.title} to favorites`}
                          aria-pressed={isFav}
                          className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border transition-colors ${
                            isFav
                              ? 'bg-[#FFF1F2] border-[#BE123C] text-[#BE123C]'
                              : 'border-[#CBD5E1] text-[#334155] hover:text-[#BE123C] hover:border-[#BE123C]'
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                    </div>
                  </div>
                  </article>
                );
              })}
            </div>

            {/* Pagination Bar */}
            {totalPages > 1 && (
              <nav
                aria-label="Recipe catalog pagination"
                className="flex flex-wrap items-center justify-between gap-4 border-t border-[#CBD5E1] pt-6"
              >
                <p className="text-sm text-[#334155] font-mono tabular-nums">
                  Showing {((safePage - 1) * RECIPES_PER_PAGE + 1).toLocaleString()}–
                  {Math.min(safePage * RECIPES_PER_PAGE, filteredRecipes.length).toLocaleString()}{' '}
                  of {filteredRecipes.length.toLocaleString()} recipes
                </p>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => {
                      setCurrentPage((p) => Math.max(1, p - 1));
                      window.scrollTo({ top: 380, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white text-sm font-medium text-[#0F172A] hover:border-[#047857] disabled:opacity-45"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Previous</span>
                  </button>

                  <span className="px-3 text-sm font-mono tabular-nums text-[#0F172A]">
                    Page {safePage} / {totalPages}
                  </span>

                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => {
                      setCurrentPage((p) => Math.min(totalPages, p + 1));
                      window.scrollTo({ top: 380, behavior: 'smooth' });
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white text-sm font-medium text-[#0F172A] hover:border-[#047857] disabled:opacity-45"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </nav>
            )}
          </div>
        )}
      </section>

      {/* Share / Create Family Recipe Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/55 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-recipe-heading"
        >
          <div className="w-full max-w-2xl bg-white border border-[#CBD5E1] rounded-2xl shadow-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#CBD5E1] bg-[#F6F7FB]">
              <h2 id="create-recipe-heading" className="font-serif text-xl font-semibold text-[#0F172A]">
                Share a Family Recipe
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#334155] hover:bg-[#EAEFF7]"
                aria-label="Close recipe composer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateRecipeSubmit} className="p-6 overflow-y-auto space-y-5">
              {!user && (
                <p className="text-sm text-[#B45309] bg-[#FEF3C7] rounded-lg px-4 py-3">
                  Sign in with Google from the top bar first to save and share custom recipes across your devices and family circles.
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="new-rec-title" className="block text-sm font-medium text-[#0F172A] mb-1">
                    Recipe Name
                  </label>
                  <input
                    id="new-rec-title"
                    type="text"
                    required
                    minLength={2}
                    maxLength={120}
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g., Grandma's Roasted Squash & Sage Soup"
                    className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3.5 text-sm"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="new-rec-summary" className="block text-sm font-medium text-[#0F172A] mb-1">
                    Short Description
                  </label>
                  <input
                    id="new-rec-summary"
                    type="text"
                    required
                    minLength={4}
                    maxLength={400}
                    value={newSummary}
                    onChange={(e) => setNewSummary(e.target.value)}
                    placeholder="Warm autumn soup made with garden squash, thyme, and garlic."
                    className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3.5 text-sm"
                  />
                </div>

                <div>
                  <label htmlFor="new-rec-course" className="block text-sm font-medium text-[#0F172A] mb-1">
                    Course
                  </label>
                  <select
                    id="new-rec-course"
                    value={newCourse}
                    onChange={(e) => setNewCourse(e.target.value as MealCourse)}
                    className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm bg-white"
                  >
                    <option value="Breakfast">Breakfast</option>
                    <option value="Lunch">Lunch</option>
                    <option value="Dinner">Dinner</option>
                    <option value="Soup & Stew">Soup &amp; Stew</option>
                    <option value="Snack">Snack</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="new-rec-cuisine" className="block text-sm font-medium text-[#0F172A] mb-1">
                    Cuisine / Tradition
                  </label>
                  <input
                    id="new-rec-cuisine"
                    type="text"
                    maxLength={40}
                    value={newCuisine}
                    onChange={(e) => setNewCuisine(e.target.value)}
                    className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3.5 text-sm"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                  <div>
                    <label htmlFor="new-rec-prep" className="block text-xs font-medium text-[#334155] mb-1">
                      Prep (min)
                    </label>
                    <input
                      id="new-rec-prep"
                      type="number"
                      min={0}
                      max={360}
                      value={newPrep}
                      onChange={(e) => setNewPrep(Number(e.target.value))}
                      className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="new-rec-cook" className="block text-xs font-medium text-[#334155] mb-1">
                      Cook (min)
                    </label>
                    <input
                      id="new-rec-cook"
                      type="number"
                      min={0}
                      max={480}
                      value={newCook}
                      onChange={(e) => setNewCook(Number(e.target.value))}
                      className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="new-rec-serv" className="block text-xs font-medium text-[#334155] mb-1">
                      Servings
                    </label>
                    <input
                      id="new-rec-serv"
                      type="number"
                      min={1}
                      max={24}
                      value={newServings}
                      onChange={(e) => setNewServings(Number(e.target.value))}
                      className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 sm:col-span-2">
                  <div>
                    <label htmlFor="new-rec-cal" className="block text-xs font-medium text-[#334155] mb-1">
                      Calories
                    </label>
                    <input
                      id="new-rec-cal"
                      type="number"
                      min={0}
                      max={5000}
                      value={newCalories}
                      onChange={(e) => setNewCalories(Number(e.target.value))}
                      className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="new-rec-pro" className="block text-xs font-medium text-[#334155] mb-1">
                      Protein (g)
                    </label>
                    <input
                      id="new-rec-pro"
                      type="number"
                      min={0}
                      max={500}
                      value={newProtein}
                      onChange={(e) => setNewProtein(Number(e.target.value))}
                      className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="new-rec-carb" className="block text-xs font-medium text-[#334155] mb-1">
                      Carbs (g)
                    </label>
                    <input
                      id="new-rec-carb"
                      type="number"
                      min={0}
                      max={500}
                      value={newCarbs}
                      onChange={(e) => setNewCarbs(Number(e.target.value))}
                      className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="new-rec-fat" className="block text-xs font-medium text-[#334155] mb-1">
                      Fat (g)
                    </label>
                    <input
                      id="new-rec-fat"
                      type="number"
                      min={0}
                      max={500}
                      value={newFat}
                      onChange={(e) => setNewFat(Number(e.target.value))}
                      className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <div>
                <p className="text-sm font-medium text-[#0F172A] mb-2">Dietary Tags</p>
                <div className="flex flex-wrap gap-2">
                  {ALL_DIETARY_TAGS.map((tag) => {
                    const selected = newTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          setNewTags((prev) =>
                            prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                          )
                        }
                        className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium border ${
                          selected
                            ? 'bg-[#047857] border-[#047857] text-white'
                            : 'bg-white border-[#CBD5E1] text-[#0F172A]'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="new-rec-ing" className="block text-sm font-medium text-[#0F172A] mb-1">
                  Ingredients (one per line, e.g., &ldquo;2 cups Spinach&rdquo;)
                </label>
                <textarea
                  id="new-rec-ing"
                  rows={4}
                  required
                  value={newIngredientsRaw}
                  onChange={(e) => setNewIngredientsRaw(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] p-3 text-sm"
                />
              </div>

              <div>
                <label htmlFor="new-rec-steps" className="block text-sm font-medium text-[#0F172A] mb-1">
                  Steps (one per line; include &ldquo;10 minutes&rdquo; to auto-add a step timer)
                </label>
                <textarea
                  id="new-rec-steps"
                  rows={4}
                  required
                  value={newStepsRaw}
                  onChange={(e) => setNewStepsRaw(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] p-3 text-sm"
                />
              </div>

              <div className="flex items-center justify-between gap-4 pt-2 border-t border-[#CBD5E1]">
                <label className="inline-flex items-center gap-2 text-sm text-[#0F172A]">
                  <input
                    type="checkbox"
                    checked={newVisibility === 'public'}
                    onChange={(e) => setNewVisibility(e.target.checked ? 'public' : 'private')}
                    className="w-4 h-4 accent-[#047857]"
                  />
                  <span>Share publicly with friends &amp; community</span>
                </label>

                <button
                  type="submit"
                  disabled={!user}
                  className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] disabled:opacity-50"
                >
                  Publish Recipe
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CollectionPickerModal
        recipe={collectionPickerRecipe}
        onClose={() => setCollectionPickerRecipe(null)}
      />
    </div>
  );
};
