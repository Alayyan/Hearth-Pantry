import { matchRecipeToPantry } from './recipes';
import type { DietaryTag, MealSlotType, Recipe } from '../types';

export interface GeneratedMealItem {
  day: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
  meal: MealSlotType;
  recipeId: string;
  servings: number;
  reason: string;
}

export interface GeneratedWeeklyPlan {
  themeTitle: string;
  rationale: string;
  pantryHighlights: string[];
  meals: GeneratedMealItem[];
}

export interface FavoriteProfileSignals {
  favoriteTags: DietaryTag[];
  favoriteCuisines: string[];
  favoriteCount: number;
}

export function extractFavoriteSignals(
  allRecipes: Recipe[],
  favoriteRecipeIds: string[],
  dietaryPreferences: DietaryTag[]
): FavoriteProfileSignals {
  const favSet = new Set(favoriteRecipeIds);
  const tagCounts = new Map<DietaryTag, number>();
  const cuisineCounts = new Map<string, number>();

  for (const tag of dietaryPreferences) {
    tagCounts.set(tag, (tagCounts.get(tag) || 0) + 3);
  }

  let favoriteCount = 0;
  for (const recipe of allRecipes) {
    if (!favSet.has(recipe.id)) continue;
    favoriteCount += 1;
    for (const tag of recipe.dietaryTags) {
      tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
    }
    if (recipe.cuisine) {
      cuisineCounts.set(recipe.cuisine, (cuisineCounts.get(recipe.cuisine) || 0) + 1);
    }
  }

  const favoriteTags = Array.from(tagCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([tag]) => tag);

  const favoriteCuisines = Array.from(cuisineCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([cuisine]) => cuisine);

  return { favoriteTags, favoriteCuisines, favoriteCount };
}

interface CandidateRecipePayload {
  id: string;
  title: string;
  cuisine: string;
  course: string;
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  dietaryTags: string[];
  pantryMatchPercent: number;
  matchedPantryItems: string[];
}

function selectBalancedCandidatePool(params: {
  allRecipes: Recipe[];
  pantryIngredients: string[];
  dietaryPreferences: DietaryTag[];
  favoriteRecipeIds: string[];
  favoriteTags: DietaryTag[];
  favoriteCuisines: string[];
  focusMode: string;
}): CandidateRecipePayload[] {
  const {
    allRecipes,
    pantryIngredients,
    dietaryPreferences,
    favoriteRecipeIds,
    favoriteTags,
    favoriteCuisines,
    focusMode,
  } = params;

  const favIdSet = new Set(favoriteRecipeIds);
  const favTagSet = new Set(favoriteTags);
  const favCuisineSet = new Set(favoriteCuisines);

  // Filter strictly by active dietary preferences if possible
  const dietFiltered =
    dietaryPreferences.length > 0
      ? allRecipes.filter((r) =>
          dietaryPreferences.every((pref) => r.dietaryTags.includes(pref))
        )
      : allRecipes;

  const basePool = dietFiltered.length >= 24 ? dietFiltered : allRecipes;

  // Score recipes for pantry alignment, favorite tag overlap, and focus mode
  const scored = basePool.map((recipe) => {
    const match = matchRecipeToPantry(recipe, pantryIngredients);
    const pantryPct =
      match.totalCount > 0 ? Math.round((match.matchedCount / match.totalCount) * 100) : 0;

    let tagOverlap = 0;
    for (const t of recipe.dietaryTags) {
      if (favTagSet.has(t)) tagOverlap += 1;
    }

    const cuisineBonus = favCuisineSet.has(recipe.cuisine) ? 10 : 0;
    const favoriteBonus = favIdSet.has(recipe.id) ? 16 : 0;
    const totalTime = recipe.prepMinutes + recipe.cookMinutes;

    let focusBonus = 0;
    if (focusMode === 'pantry') {
      focusBonus = pantryPct * 0.6;
    } else if (focusMode === 'quick') {
      focusBonus = totalTime <= 25 ? 24 : totalTime <= 35 ? 10 : -8;
    } else if (focusMode === 'high_protein') {
      focusBonus = recipe.nutrition.protein >= 24 ? 22 : recipe.nutrition.protein * 0.5;
    }

    // Small deterministic jitter per recipe id so regeneration explores variety without chaos
    const score =
      pantryPct * 0.75 +
      tagOverlap * 7 +
      cuisineBonus +
      favoriteBonus +
      focusBonus +
      Math.random() * 14;

    return { recipe, match, pantryPct, score };
  });

  const pickTopDiverse = (
    items: typeof scored,
    targetCount: number,
    usedIds: Set<string>
  ): CandidateRecipePayload[] => {
    const sorted = [...items].sort((a, b) => b.score - a.score);
    const picked: CandidateRecipePayload[] = [];
    const cuisineCounts = new Map<string, number>();

    for (const entry of sorted) {
      if (picked.length >= targetCount) break;
      if (usedIds.has(entry.recipe.id)) continue;
      const cCount = cuisineCounts.get(entry.recipe.cuisine) || 0;
      if (cCount >= 3 && picked.length < targetCount - 2) continue;

      usedIds.add(entry.recipe.id);
      cuisineCounts.set(entry.recipe.cuisine, cCount + 1);
      picked.push({
        id: entry.recipe.id,
        title: entry.recipe.title,
        cuisine: entry.recipe.cuisine,
        course: entry.recipe.course,
        prepMinutes: entry.recipe.prepMinutes,
        cookMinutes: entry.recipe.cookMinutes,
        servings: entry.recipe.servings,
        calories: entry.recipe.nutrition.calories,
        protein: entry.recipe.nutrition.protein,
        carbs: entry.recipe.nutrition.carbs,
        fat: entry.recipe.nutrition.fat,
        fiber: entry.recipe.nutrition.fiber,
        dietaryTags: entry.recipe.dietaryTags,
        pantryMatchPercent: entry.pantryPct,
        matchedPantryItems: entry.match.matchedIngredients,
      });
    }

    return picked;
  };

  const usedIds = new Set<string>();
  const breakfastPool = scored.filter(
    (s) => s.recipe.course === 'Breakfast' || s.recipe.course === 'Snack'
  );
  const lunchPool = scored.filter(
    (s) => s.recipe.course === 'Lunch' || s.recipe.course === 'Soup & Stew'
  );
  const dinnerPool = scored.filter(
    (s) => s.recipe.course === 'Dinner' || s.recipe.course === 'Soup & Stew'
  );

  const breakfasts = pickTopDiverse(breakfastPool, 14, usedIds);
  const lunches = pickTopDiverse(lunchPool, 15, usedIds);
  const dinners = pickTopDiverse(dinnerPool, 16, usedIds);

  const combined = [...breakfasts, ...lunches, ...dinners];
  if (combined.length < 30) {
    combined.push(...pickTopDiverse(scored, 45 - combined.length, usedIds));
  }

  return combined.slice(0, 45);
}

export async function requestAiWeeklyPlan(params: {
  allRecipes: Recipe[];
  pantryIngredients: string[];
  dietaryPreferences: DietaryTag[];
  favoriteRecipeIds: string[];
  calorieGoal: number;
  proteinGoal: number;
  focusMode: 'balanced' | 'pantry' | 'quick' | 'high_protein';
  customNote: string;
}): Promise<GeneratedWeeklyPlan> {
  const signals = extractFavoriteSignals(
    params.allRecipes,
    params.favoriteRecipeIds,
    params.dietaryPreferences
  );

  const candidates = selectBalancedCandidatePool({
    allRecipes: params.allRecipes,
    pantryIngredients: params.pantryIngredients,
    dietaryPreferences: params.dietaryPreferences,
    favoriteRecipeIds: params.favoriteRecipeIds,
    favoriteTags: signals.favoriteTags,
    favoriteCuisines: signals.favoriteCuisines,
    focusMode: params.focusMode,
  });

  const focusDescriptions: Record<typeof params.focusMode, string> = {
    balanced: 'Balanced everyday variety across breakfasts, lunches, and dinners.',
    pantry: 'Prioritize recipes with the highest pantry ingredient overlap to minimize shopping.',
    quick: 'Prioritize quick-to-cook weeknight meals under 30 minutes.',
    high_protein: 'Prioritize higher-protein meals across every day.',
  };

  const combinedNote = [focusDescriptions[params.focusMode], params.customNote.trim()]
    .filter(Boolean)
    .join(' ')
    .slice(0, 160);

  const response = await fetch('/api/meal-plan/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      pantryIngredients: params.pantryIngredients,
      favoriteTags: signals.favoriteTags,
      favoriteCuisines: signals.favoriteCuisines,
      dietaryPreferences: params.dietaryPreferences,
      calorieGoal: params.calorieGoal,
      proteinGoal: params.proteinGoal,
      preferenceNote: combinedNote,
      candidates,
    }),
  });

  const data = (await response.json().catch(() => ({}))) as Partial<GeneratedWeeklyPlan> & {
    error?: string;
  };

  if (!response.ok) {
    throw new Error(data.error || `Failed to generate weekly plan (HTTP ${response.status}).`);
  }

  if (!Array.isArray(data.meals) || data.meals.length === 0) {
    throw new Error('The AI meal planner did not return any meals. Please try again.');
  }

  return {
    themeTitle: data.themeTitle || 'Balanced Weekly Menu',
    rationale: data.rationale || 'Crafted around your pantry staples and favorite recipe tags.',
    pantryHighlights: Array.isArray(data.pantryHighlights) ? data.pantryHighlights : [],
    meals: data.meals,
  };
}
