import type { GroceryCategory, NutritionLog, Recipe } from '../types';

export interface DailyIngredientPoint {
  date: string; // YYYY-MM-DD
  shortDate: string; // e.g., "Nov 12"
  uses: number;
  servings: number;
  recipes: string[];
}

export interface IngredientConsumptionStat {
  key: string;
  label: string;
  category: GroceryCategory;
  inPantry: boolean;
  mealUses: number;
  totalServings: number;
  activeDays: number;
  lastUsedDate: string;
  daily: DailyIngredientPoint[];
  topRecipes: Array<{ title: string; count: number }>;
}

export interface DailyAggregatePoint {
  date: string;
  shortDate: string;
  totalUses: number;
  pantryUses: number;
  loggedMeals: number;
  uniqueIngredients: number;
}

export interface PantryConsumptionSummary {
  windowStart: string;
  windowEnd: string;
  dates: Array<{ date: string; shortDate: string }>;
  totalLoggedMeals: number;
  activeCookingDays: number;
  pantryStockedCount: number;
  pantryUsedCount: number;
  allIngredients: IngredientConsumptionStat[];
  pantryOnlyIngredients: IngredientConsumptionStat[];
  dailyAggregate: DailyAggregatePoint[];
}

function shiftDateStr(dateStr: string, daysDelta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + daysDelta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

function formatShortDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function normalizeToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function findMatchingPantryLabel(
  ingredientName: string,
  pantryKey: string | undefined,
  pantryList: Array<{ raw: string; normalized: string }>
): string | null {
  const normName = normalizeToken(ingredientName);
  const normKey = pantryKey ? normalizeToken(pantryKey) : '';

  for (const p of pantryList) {
    if (!p.normalized) continue;
    if (normKey && (p.normalized === normKey || normKey.includes(p.normalized) || p.normalized.includes(normKey))) {
      return p.raw;
    }
    if (p.normalized === normName || normName.includes(p.normalized) || p.normalized.includes(normName)) {
      return p.raw;
    }
  }
  return null;
}

export function buildPantryConsumptionAnalytics(
  nutritionLogs: NutritionLog[],
  allRecipes: Recipe[],
  pantryIngredients: string[],
  endDate: string,
  windowDays = 30
): PantryConsumptionSummary {
  const dates: Array<{ date: string; shortDate: string }> = [];
  const dateIndexMap = new Map<string, number>();

  for (let offset = -(windowDays - 1); offset <= 0; offset++) {
    const d = shiftDateStr(endDate, offset);
    dateIndexMap.set(d, dates.length);
    dates.push({ date: d, shortDate: formatShortDate(d) });
  }

  const windowStart = dates[0]?.date || endDate;
  const windowEnd = dates[dates.length - 1]?.date || endDate;

  const recipeMap = new Map<string, Recipe>();
  for (const r of allRecipes) {
    recipeMap.set(r.id, r);
  }

  const normalizedPantry = pantryIngredients
    .map((raw) => ({ raw: raw.trim(), normalized: normalizeToken(raw) }))
    .filter((p) => p.normalized.length > 0);

  interface IngredientAcc {
    key: string;
    label: string;
    category: GroceryCategory;
    inPantry: boolean;
    mealUses: number;
    totalServings: number;
    lastUsedDate: string;
    daily: DailyIngredientPoint[];
    recipeCounts: Map<string, number>;
  }

  const ingMap = new Map<string, IngredientAcc>();

  const dailyAggregate: DailyAggregatePoint[] = dates.map((d) => ({
    date: d.date,
    shortDate: d.shortDate,
    totalUses: 0,
    pantryUses: 0,
    loggedMeals: 0,
    uniqueIngredients: 0,
  }));

  const dailyUniqueSets: Array<Set<string>> = dates.map(() => new Set<string>());
  const cookingDaysSet = new Set<string>();
  let totalLoggedMeals = 0;

  const recordUsage = (
    dayIdx: number,
    dateStr: string,
    key: string,
    label: string,
    category: GroceryCategory,
    inPantry: boolean,
    servings: number,
    recipeTitle: string
  ) => {
    let acc = ingMap.get(key);
    if (!acc) {
      acc = {
        key,
        label,
        category,
        inPantry,
        mealUses: 0,
        totalServings: 0,
        lastUsedDate: dateStr,
        daily: dates.map((d) => ({
          date: d.date,
          shortDate: d.shortDate,
          uses: 0,
          servings: 0,
          recipes: [],
        })),
        recipeCounts: new Map<string, number>(),
      };
      ingMap.set(key, acc);
    } else if (inPantry && !acc.inPantry) {
      acc.inPantry = true;
      acc.label = label;
    }

    acc.mealUses += 1;
    acc.totalServings = Math.round((acc.totalServings + servings) * 100) / 100;
    if (dateStr > acc.lastUsedDate) {
      acc.lastUsedDate = dateStr;
    }
    acc.recipeCounts.set(recipeTitle, (acc.recipeCounts.get(recipeTitle) || 0) + 1);

    const dayPoint = acc.daily[dayIdx];
    if (dayPoint) {
      dayPoint.uses += 1;
      dayPoint.servings = Math.round((dayPoint.servings + servings) * 100) / 100;
      if (!dayPoint.recipes.includes(recipeTitle)) {
        dayPoint.recipes.push(recipeTitle);
      }
    }

    const agg = dailyAggregate[dayIdx];
    if (agg) {
      agg.totalUses += 1;
      if (inPantry) agg.pantryUses += 1;
      dailyUniqueSets[dayIdx].add(key);
    }
  };

  for (const log of nutritionLogs) {
    const dayIdx = dateIndexMap.get(log.date);
    if (dayIdx === undefined) continue;

    totalLoggedMeals += 1;
    cookingDaysSet.add(log.date);
    dailyAggregate[dayIdx].loggedMeals += 1;

    const recipe = recipeMap.get(log.recipeId);
    const servings = Math.max(0.25, Number(log.servings) || 1);

    if (recipe && recipe.ingredients.length > 0) {
      // Deduplicate same ingredient within a single logged meal so each meal counts once per ingredient
      const seenInMeal = new Set<string>();
      for (const ing of recipe.ingredients) {
        const matchedPantry = findMatchingPantryLabel(ing.name, ing.pantryKey, normalizedPantry);
        const key = matchedPantry
          ? normalizeToken(matchedPantry)
          : normalizeToken(ing.pantryKey || ing.name);
        if (!key || seenInMeal.has(key)) continue;
        seenInMeal.add(key);

        const label = matchedPantry || ing.name;
        recordUsage(
          dayIdx,
          log.date,
          key,
          label,
          ing.category,
          Boolean(matchedPantry),
          servings,
          log.title || recipe.title
        );
      }
    } else if (log.title) {
      // Custom food entry: match any stocked pantry ingredients mentioned in the custom title
      const normTitle = normalizeToken(log.title);
      for (const p of normalizedPantry) {
        if (p.normalized.length >= 3 && normTitle.includes(p.normalized)) {
          recordUsage(
            dayIdx,
            log.date,
            p.normalized,
            p.raw,
            'Other',
            true,
            servings,
            log.title
          );
        }
      }
    }
  }

  for (let i = 0; i < dailyAggregate.length; i++) {
    dailyAggregate[i].uniqueIngredients = dailyUniqueSets[i].size;
  }

  const allIngredients: IngredientConsumptionStat[] = Array.from(ingMap.values())
    .map((acc) => {
      const activeDays = acc.daily.filter((d) => d.uses > 0).length;
      const topRecipes = Array.from(acc.recipeCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([title, count]) => ({ title, count }));

      return {
        key: acc.key,
        label: acc.label,
        category: acc.category,
        inPantry: acc.inPantry,
        mealUses: acc.mealUses,
        totalServings: acc.totalServings,
        activeDays,
        lastUsedDate: acc.lastUsedDate,
        daily: acc.daily,
        topRecipes,
      };
    })
    .sort((a, b) => {
      if (b.mealUses !== a.mealUses) return b.mealUses - a.mealUses;
      if (b.activeDays !== a.activeDays) return b.activeDays - a.activeDays;
      return a.label.localeCompare(b.label);
    });

  const pantryOnlyIngredients = allIngredients.filter((item) => item.inPantry);

  return {
    windowStart,
    windowEnd,
    dates,
    totalLoggedMeals,
    activeCookingDays: cookingDaysSet.size,
    pantryStockedCount: normalizedPantry.length,
    pantryUsedCount: pantryOnlyIngredients.length,
    allIngredients,
    pantryOnlyIngredients,
    dailyAggregate,
  };
}
