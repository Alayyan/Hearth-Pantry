import { categorizeIngredientByAisle } from './aisleCategorizer';
import { formatQuantity, matchRecipeToPantry } from './recipes';
import type {
  GroceryCategory,
  GroceryItem,
  MealPlanSlotEntry,
  NutritionLog,
  Recipe,
} from '../types';

export interface RestockRecipeUsage {
  recipe: Recipe;
  cookedCount: number;
  lastCookedDate: string | null;
  inMealPlan: boolean;
  isFavorite: boolean;
  missingCount: number;
}

export interface RestockIngredientSuggestion {
  key: string;
  name: string;
  category: GroceryCategory;
  quantity: number;
  unit: string;
  quantityLabel: string;
  totalCookCount: number;
  recipeCount: number;
  unlocksCount: number;
  priorityScore: number;
  alreadyOnGroceryList: boolean;
  neededBy: RestockRecipeUsage[];
}

export interface RestockSuggestionsResult {
  hasCookedHistory: boolean;
  cookedIncompleteRecipeCount: number;
  totalIncompleteTrackedRecipes: number;
  usedFallbackSource: boolean;
  suggestions: RestockIngredientSuggestion[];
}

function normalizeIngredientKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toDisplayTitle(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return raw;
  // Preserve already capitalized multi-word names, otherwise title-case
  if (/[A-Z]/.test(cleaned)) return cleaned;
  return cleaned.replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function buildRestockSuggestions(params: {
  allRecipes: Recipe[];
  nutritionLogs: NutritionLog[];
  pantryIngredients: string[];
  groceryItems: GroceryItem[];
  favoriteRecipeIds: string[];
  activeSlots: Record<string, MealPlanSlotEntry>;
  includeFavoritesAndPlan: boolean;
}): RestockSuggestionsResult {
  const {
    allRecipes,
    nutritionLogs,
    pantryIngredients,
    groceryItems,
    favoriteRecipeIds,
    activeSlots,
    includeFavoritesAndPlan,
  } = params;

  const recipeMap = new Map<string, Recipe>();
  for (const r of allRecipes) {
    recipeMap.set(r.id, r);
  }

  // 1. Tally cooked frequency from logged meals
  const cookStats = new Map<string, { count: number; lastDate: string }>();
  for (const log of nutritionLogs) {
    if (!log.recipeId || log.recipeId === 'custom') continue;
    if (!recipeMap.has(log.recipeId)) continue;
    const prev = cookStats.get(log.recipeId);
    if (prev) {
      prev.count += 1;
      if (log.date > prev.lastDate) prev.lastDate = log.date;
    } else {
      cookStats.set(log.recipeId, { count: 1, lastDate: log.date });
    }
  }

  const hasCookedHistory = cookStats.size > 0;

  // 2. Track meal plan & favorite recipe sets
  const plannedIds = new Set<string>();
  for (const slot of Object.values(activeSlots)) {
    if (slot.recipeId && recipeMap.has(slot.recipeId)) {
      plannedIds.add(slot.recipeId);
    }
  }
  const favoriteSet = new Set(favoriteRecipeIds.filter((id) => recipeMap.has(id)));

  // Check how many cooked recipes are currently missing ingredients
  const cookedCandidateIds = Array.from(cookStats.keys());
  let cookedIncompleteRecipeCount = 0;
  for (const id of cookedCandidateIds) {
    const recipe = recipeMap.get(id);
    if (!recipe) continue;
    const match = matchRecipeToPantry(recipe, pantryIngredients);
    if (match.missingIngredients.length > 0) {
      cookedIncompleteRecipeCount += 1;
    }
  }

  // Use favorites & meal plan automatically if user hasn't logged cooked meals with missing items yet,
  // or when user explicitly enables includeFavoritesAndPlan.
  const usedFallbackSource = cookedIncompleteRecipeCount === 0;
  const shouldIncludeSecondary = includeFavoritesAndPlan || usedFallbackSource;

  const candidateIds = new Set<string>(cookedCandidateIds);
  if (shouldIncludeSecondary) {
    for (const id of plannedIds) candidateIds.add(id);
    for (const id of favoriteSet) candidateIds.add(id);
  }

  // Build lookup of unchecked grocery items so we can show "On Grocery List"
  const activeGroceryKeys = new Set<string>();
  for (const item of groceryItems) {
    if (item.checked) continue;
    const norm = normalizeIngredientKey(item.name);
    if (norm) activeGroceryKeys.add(norm);
  }

  const isOnGroceryList = (key: string, name: string): boolean => {
    const normName = normalizeIngredientKey(name);
    for (const gk of activeGroceryKeys) {
      if (
        gk === key ||
        gk === normName ||
        (key.length >= 3 && (gk.includes(key) || key.includes(gk)))
      ) {
        return true;
      }
    }
    return false;
  };

  interface SuggestionAccumulator {
    key: string;
    name: string;
    category: GroceryCategory;
    quantity: number;
    unit: string;
    totalCookCount: number;
    unlocksCount: number;
    neededByMap: Map<string, RestockRecipeUsage>;
  }

  const accMap = new Map<string, SuggestionAccumulator>();
  let totalIncompleteTrackedRecipes = 0;

  for (const recipeId of candidateIds) {
    const recipe = recipeMap.get(recipeId);
    if (!recipe) continue;

    const match = matchRecipeToPantry(recipe, pantryIngredients);
    if (match.missingIngredients.length === 0) continue;

    totalIncompleteTrackedRecipes += 1;

    const matchedSet = new Set(match.matchedIngredients);
    const stats = cookStats.get(recipeId);
    const cookedCount = stats?.count || 0;
    const lastCookedDate = stats?.lastDate || null;
    const inMealPlan = plannedIds.has(recipeId);
    const isFavorite = favoriteSet.has(recipeId);
    const missingCount = match.missingIngredients.length;

    const seenInRecipe = new Set<string>();

    for (const ing of recipe.ingredients) {
      if (matchedSet.has(ing.name)) continue;

      const preferredLabel = ing.pantryKey ? toDisplayTitle(ing.pantryKey) : ing.name.trim();
      const key = normalizeIngredientKey(preferredLabel);
      if (!key || seenInRecipe.has(key)) continue;
      seenInRecipe.add(key);

      const usage: RestockRecipeUsage = {
        recipe,
        cookedCount,
        lastCookedDate,
        inMealPlan,
        isFavorite,
        missingCount,
      };

      const existing = accMap.get(key);
      if (existing) {
        existing.totalCookCount += cookedCount;
        if (missingCount === 1) existing.unlocksCount += 1;
        existing.neededByMap.set(recipe.id, usage);
        if (existing.unit.toLowerCase() === ing.unit.toLowerCase()) {
          existing.quantity = Math.round((existing.quantity + ing.quantity) * 100) / 100;
        }
      } else {
        const neededByMap = new Map<string, RestockRecipeUsage>();
        neededByMap.set(recipe.id, usage);
        accMap.set(key, {
          key,
          name: preferredLabel,
          category: categorizeIngredientByAisle(preferredLabel, ing.category).aisle,
          quantity: Math.max(0.25, ing.quantity || 1),
          unit: ing.unit || 'item',
          totalCookCount: cookedCount,
          unlocksCount: missingCount === 1 ? 1 : 0,
          neededByMap,
        });
      }
    }
  }

  const suggestions: RestockIngredientSuggestion[] = Array.from(accMap.values())
    .map((acc) => {
      const neededBy = Array.from(acc.neededByMap.values()).sort((a, b) => {
        if (b.cookedCount !== a.cookedCount) return b.cookedCount - a.cookedCount;
        if (a.missingCount !== b.missingCount) return a.missingCount - b.missingCount;
        if (a.inMealPlan !== b.inMealPlan) return a.inMealPlan ? -1 : 1;
        return a.recipe.title.localeCompare(b.recipe.title);
      });

      const hasPlanned = neededBy.some((u) => u.inMealPlan);
      const hasFav = neededBy.some((u) => u.isFavorite);
      const priorityScore =
        acc.totalCookCount * 12 +
        acc.unlocksCount * 8 +
        neededBy.length * 4 +
        (hasPlanned ? 5 : 0) +
        (hasFav ? 2 : 0);

      const qtyText = `${formatQuantity(acc.quantity)}${acc.unit ? ` ${acc.unit}` : ''}`.trim();

      return {
        key: acc.key,
        name: acc.name,
        category: acc.category,
        quantity: acc.quantity,
        unit: acc.unit,
        quantityLabel: qtyText,
        totalCookCount: acc.totalCookCount,
        recipeCount: neededBy.length,
        unlocksCount: acc.unlocksCount,
        priorityScore,
        alreadyOnGroceryList: isOnGroceryList(acc.key, acc.name),
        neededBy,
      };
    })
    .sort((a, b) => {
      if (b.priorityScore !== a.priorityScore) return b.priorityScore - a.priorityScore;
      if (b.totalCookCount !== a.totalCookCount) return b.totalCookCount - a.totalCookCount;
      return a.name.localeCompare(b.name);
    });

  return {
    hasCookedHistory,
    cookedIncompleteRecipeCount,
    totalIncompleteTrackedRecipes,
    usedFallbackSource,
    suggestions,
  };
}
