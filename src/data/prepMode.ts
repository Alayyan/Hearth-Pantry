import { formatQuantity } from './recipes';
import type { GroceryCategory, IngredientItem, Recipe } from '../types';

export interface WeekDayOption {
  key: string;
  label: string;
  short: string;
}

export const PREP_WEEK_DAYS: WeekDayOption[] = [
  { key: 'mon', label: 'Monday', short: 'Mon' },
  { key: 'tue', label: 'Tuesday', short: 'Tue' },
  { key: 'wed', label: 'Wednesday', short: 'Wed' },
  { key: 'thu', label: 'Thursday', short: 'Thu' },
  { key: 'fri', label: 'Friday', short: 'Fri' },
  { key: 'sat', label: 'Saturday', short: 'Sat' },
  { key: 'sun', label: 'Sunday', short: 'Sun' },
];

export function getTodayDayKey(): string {
  const dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  return dayKeys[new Date().getDay()] || 'mon';
}

export type PrepStationId = 'produce' | 'proteins_dairy' | 'grains_legumes' | 'spices_pantry';

export interface PrepStationMeta {
  id: PrepStationId;
  title: string;
  subtitle: string;
}

export const PREP_STATIONS: PrepStationMeta[] = [
  {
    id: 'produce',
    title: 'Wash, Chop & Dice',
    subtitle: 'Cutting board station — vegetables, aromatics, citrus & fresh herbs',
  },
  {
    id: 'proteins_dairy',
    title: 'Prep Proteins & Dairy',
    subtitle: 'Press, cube, portion, or whisk proteins, eggs & dairy',
  },
  {
    id: 'grains_legumes',
    title: 'Rinse, Soak & Measure',
    subtitle: 'Grains, beans, lentils & noodles ready for the pot',
  },
  {
    id: 'spices_pantry',
    title: 'Measure Oils, Sauces & Spices',
    subtitle: 'Group seasonings, stocks & sauces into prep bowls',
  },
];

export interface PrepRecipeSelection {
  key: string;
  recipe: Recipe;
  servings: number;
  mealLabel: string;
}

export interface PrepRecipeBreakdown {
  selectionKey: string;
  mealLabel: string;
  recipeTitle: string;
  quantityText: string;
}

export interface BatchedPrepItem {
  id: string;
  name: string;
  unit: string;
  totalQuantity: number;
  displayQuantity: string;
  station: PrepStationId;
  prepAction: string;
  pantryKey?: string;
  inPantry: boolean;
  recipeCount: number;
  recipeBreakdown: PrepRecipeBreakdown[];
}

export interface PrepStationGroup extends PrepStationMeta {
  items: BatchedPrepItem[];
}

export interface BatchPrepPlan {
  stations: PrepStationGroup[];
  allItems: BatchedPrepItem[];
  totalItems: number;
  rawIngredientCount: number;
  sharedItemCount: number;
  mergedSavingsCount: number;
  estimatedMinutes: number;
  pantryReadyCount: number;
  missingCount: number;
}

const UNIT_CANONICAL_MAP: Record<string, string> = {
  clove: 'cloves',
  cloves: 'cloves',
  cup: 'cups',
  cups: 'cups',
  tbsp: 'tbsp',
  tablespoon: 'tbsp',
  tablespoons: 'tbsp',
  tsp: 'tsp',
  teaspoon: 'tsp',
  teaspoons: 'tsp',
  can: 'cans',
  cans: 'cans',
  stalk: 'stalks',
  stalks: 'stalks',
  bunch: 'bunches',
  bunches: 'bunches',
  head: 'heads',
  heads: 'heads',
  sprig: 'sprigs',
  sprigs: 'sprigs',
  slice: 'slices',
  slices: 'slices',
  piece: 'pieces',
  pieces: 'pieces',
  oz: 'oz',
  ounce: 'oz',
  ounces: 'oz',
  lb: 'lb',
  lbs: 'lb',
  pound: 'lb',
  pounds: 'lb',
  g: 'g',
  gram: 'g',
  grams: 'g',
  kg: 'kg',
  ml: 'ml',
  l: 'l',
  pinch: 'pinches',
  pinches: 'pinches',
  handful: 'handfuls',
  handfuls: 'handfuls',
  inch: 'inch',
  inches: 'inch',
};

function normalizeUnit(unit: string): string {
  const cleaned = unit.trim().toLowerCase();
  return UNIT_CANONICAL_MAP[cleaned] || cleaned;
}

function formatUnitDisplay(qty: number, canonicalUnit: string): string {
  if (!canonicalUnit) return '';
  if (Math.abs(qty - 1) < 0.01) {
    const singularMap: Record<string, string> = {
      cloves: 'clove',
      cups: 'cup',
      cans: 'can',
      stalks: 'stalk',
      bunches: 'bunch',
      heads: 'head',
      sprigs: 'sprig',
      slices: 'slice',
      pieces: 'piece',
      pinches: 'pinch',
      handfuls: 'handful',
    };
    return singularMap[canonicalUnit] || canonicalUnit;
  }
  return canonicalUnit;
}

function normalizeIngredientKey(name: string, pantryKey?: string): string {
  const base = (pantryKey || name)
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return base || name.toLowerCase().trim();
}

function classifyPrepStation(ing: IngredientItem): PrepStationId {
  const lower = `${ing.name} ${ing.pantryKey || ''}`.toLowerCase();
  const category: GroceryCategory = ing.category;

  // Fresh herbs & raw aromatics belong on the cutting board even if categorized as Herbs & Spices
  if (
    /\b(fresh\s+(cilantro|parsley|basil|mint|dill|thyme|rosemary|chives|oregano|sage|tarragon)|cilantro|parsley|basil|mint|scallion|green onion|spring onion|shallot|garlic clove|fresh ginger|ginger root|lemongrass|jalapeno|chili pepper|serrano)\b/.test(
      lower
    ) &&
    !/\b(powder|dried|ground|paste|oil|flakes|sauce)\b/.test(lower)
  ) {
    return 'produce';
  }

  if (category === 'Produce') {
    return 'produce';
  }

  if (category === 'Proteins' || category === 'Dairy & Eggs') {
    return 'proteins_dairy';
  }

  // Beans, lentils, grains, noodles & pasta -> Rinse, Soak & Measure
  if (
    /\b(rice|quinoa|oats|oatmeal|barley|farro|millet|bulgur|couscous|buckwheat|polenta|cornmeal|grits|lentil|chickpea|garbanzo|black bean|kidney bean|pinto bean|cannellini|navy bean|white bean|split pea|mung bean|edamame|pasta|noodle|udon|soba|ramen|rice noodle|vermicelli|spaghetti|orzo|tortilla|pita|flatbread|bread)\b/.test(
      lower
    )
  ) {
    return 'grains_legumes';
  }

  return 'spices_pantry';
}

function inferPrepAction(name: string, unit: string, station: PrepStationId): string {
  const lower = name.toLowerCase();
  const u = unit.toLowerCase();

  if (station === 'produce') {
    if (/\bgarlic\b/.test(lower)) return 'Peel & mince';
    if (/\bginger\b/.test(lower)) return 'Peel & finely grate';
    if (/\b(scallion|green onion|spring onion|chive)\b/.test(lower)) return 'Trim & thinly slice';
    if (/\b(onion|shallot|leek)\b/.test(lower)) return 'Peel & dice';
    if (/\b(lemon|lime|orange|grapefruit)\b/.test(lower)) return 'Wash, zest & halve';
    if (/\b(cilantro|parsley|basil|mint|dill|thyme|rosemary|sage|oregano|herb)\b/.test(lower)) {
      return 'Rinse, pat dry & chop';
    }
    if (/\b(spinach|kale|chard|collard|arugula|lettuce|bok choy|cabbage|greens|watercress)\b/.test(lower)) {
      return 'Wash & rough-chop';
    }
    if (/\b(broccoli|cauliflower)\b/.test(lower)) return 'Rinse & cut into florets';
    if (/\bmushroom\b/.test(lower)) return 'Wipe clean & slice';
    if (/\bavocado\b/.test(lower)) return 'Halve & slice right before serving';
    if (/\b(cherry tomato|grape tomato)\b/.test(lower)) return 'Wash & halve';
    if (/\btomato\b/.test(lower)) return 'Wash, core & dice';
    if (/\b(potato|sweet potato|yam|turnip|parsnip|beet|butternut|squash|pumpkin)\b/.test(lower)) {
      return 'Scrub, peel & cube';
    }
    if (/\b(carrot|celery|zucchini|cucumber|eggplant|aubergine|radish|fennel|okra|asparagus)\b/.test(lower)) {
      return 'Wash, trim & slice';
    }
    if (/\b(bell pepper|pepper|jalapeno|chili|chilli|poblano|serrano)\b/.test(lower)) {
      return 'Wash, seed & slice';
    }
    if (/\b(apple|pear|mango|peach|plum|pineapple|berry|berries|banana)\b/.test(lower)) {
      return 'Wash & prep into bowls';
    }
    if (/\b(corn|peas|green bean|snap pea|snow pea)\b/.test(lower)) {
      return 'Rinse & trim';
    }
    return 'Wash, trim & chop';
  }

  if (station === 'proteins_dairy') {
    if (/\b(tofu|tempeh)\b/.test(lower)) return 'Drain, press & cube';
    if (/\b(paneer|halloumi|feta)\b/.test(lower)) return 'Pat dry & cube or crumble';
    if (/\b(egg|eggs)\b/.test(lower)) return 'Bring out & crack or whisk';
    if (/\b(yogurt|sour cream|ricotta|cottage cheese|cream|milk)\b/.test(lower)) {
      return 'Measure into prep bowl';
    }
    if (/\b(cheese|cheddar|mozzarella|parmesan|gruyere)\b/.test(lower)) {
      return 'Grate or slice & portion';
    }
    if (/\b(chicken|turkey|beef|pork|lamb|salmon|fish|cod|tilapia|shrimp|prawn)\b/.test(lower)) {
      return 'Pat dry, trim & portion';
    }
    if (/\b(seitan|jackfruit)\b/.test(lower)) return 'Drain & shred or slice';
    return 'Portion & prep';
  }

  if (station === 'grains_legumes') {
    if (u === 'cans' || /\bcanned\b/.test(lower)) return 'Drain & rinse in colander';
    if (/\b(chickpea|bean|black bean|kidney|cannellini|pinto|white bean)\b/.test(lower)) {
      return 'Drain & rinse thoroughly';
    }
    if (/\b(rice|quinoa|lentil|barley|farro|millet|buckwheat|split pea)\b/.test(lower)) {
      return 'Measure & rinse until clear';
    }
    if (/\b(pasta|noodle|soba|udon|vermicelli|spaghetti|orzo)\b/.test(lower)) {
      return 'Weigh or portion dry';
    }
    if (/\b(oats|couscous|bulgur|polenta|cornmeal)\b/.test(lower)) {
      return 'Measure into dry bowl';
    }
    return 'Measure & set by stove';
  }

  // spices_pantry
  if (/\b(oil|vinegar|soy sauce|tamari|broth|stock|coconut milk|maple|honey|sauce|paste|tahini|miso)\b/.test(lower)) {
    return 'Measure into prep cup';
  }
  if (/\b(almond|walnut|cashew|peanut|pecan|pistachio|pine nut|sesame|pumpkin seed|sunflower|chia|flax)\b/.test(lower)) {
    return 'Measure & rough-chop or toast';
  }
  return 'Measure into spice bowl';
}

export function buildBatchPrepPlan(
  selections: PrepRecipeSelection[],
  pantryIngredients: string[]
): BatchPrepPlan {
  const pantrySet = new Set(pantryIngredients.map((p) => p.trim().toLowerCase()));

  interface Accumulator {
    id: string;
    name: string;
    unit: string;
    totalQuantity: number;
    station: PrepStationId;
    pantryKey?: string;
    inPantry: boolean;
    breakdownMap: Map<
      string,
      { selectionKey: string; mealLabel: string; recipeTitle: string; qty: number }
    >;
  }

  const merged = new Map<string, Accumulator>();
  let rawIngredientCount = 0;

  for (const sel of selections) {
    const multiplier = sel.recipe.servings > 0 ? sel.servings / sel.recipe.servings : 1;

    for (const ing of sel.recipe.ingredients) {
      rawIngredientCount += 1;
      const canonicalUnit = normalizeUnit(ing.unit);
      const keyName = normalizeIngredientKey(ing.name, ing.pantryKey);
      const mergeKey = `${keyName}__${canonicalUnit}`;
      const scaledQty = Math.round(ing.quantity * multiplier * 100) / 100;

      const pantryMatches =
        (ing.pantryKey && pantrySet.has(ing.pantryKey.toLowerCase())) ||
        pantrySet.has(ing.name.toLowerCase()) ||
        pantrySet.has(keyName);

      const existing = merged.get(mergeKey);
      if (existing) {
        existing.totalQuantity = Math.round((existing.totalQuantity + scaledQty) * 100) / 100;
        existing.inPantry = existing.inPantry || Boolean(pantryMatches);
        // Prefer the shorter cleaner display name when merging slightly different variants
        if (ing.name.length < existing.name.length) {
          existing.name = ing.name;
        }
        const prevEntry = existing.breakdownMap.get(sel.key);
        if (prevEntry) {
          prevEntry.qty = Math.round((prevEntry.qty + scaledQty) * 100) / 100;
        } else {
          existing.breakdownMap.set(sel.key, {
            selectionKey: sel.key,
            mealLabel: sel.mealLabel,
            recipeTitle: sel.recipe.title,
            qty: scaledQty,
          });
        }
      } else {
        const station = classifyPrepStation(ing);
        const breakdownMap = new Map<
          string,
          { selectionKey: string; mealLabel: string; recipeTitle: string; qty: number }
        >();
        breakdownMap.set(sel.key, {
          selectionKey: sel.key,
          mealLabel: sel.mealLabel,
          recipeTitle: sel.recipe.title,
          qty: scaledQty,
        });
        merged.set(mergeKey, {
          id: `prep_${mergeKey.replace(/\s+/g, '_')}`,
          name: ing.name,
          unit: canonicalUnit,
          totalQuantity: scaledQty,
          station,
          pantryKey: ing.pantryKey,
          inPantry: Boolean(pantryMatches),
          breakdownMap,
        });
      }
    }
  }

  const allItems: BatchedPrepItem[] = [];
  for (const acc of merged.values()) {
    const unitLabel = formatUnitDisplay(acc.totalQuantity, acc.unit);
    const displayQuantity = unitLabel
      ? `${formatQuantity(acc.totalQuantity)} ${unitLabel}`
      : formatQuantity(acc.totalQuantity);

    const recipeBreakdown: PrepRecipeBreakdown[] = Array.from(acc.breakdownMap.values()).map(
      (b) => {
        const bUnit = formatUnitDisplay(b.qty, acc.unit);
        return {
          selectionKey: b.selectionKey,
          mealLabel: b.mealLabel,
          recipeTitle: b.recipeTitle,
          quantityText: bUnit ? `${formatQuantity(b.qty)} ${bUnit}` : formatQuantity(b.qty),
        };
      }
    );

    allItems.push({
      id: acc.id,
      name: acc.name,
      unit: acc.unit,
      totalQuantity: acc.totalQuantity,
      displayQuantity,
      station: acc.station,
      prepAction: inferPrepAction(acc.name, acc.unit, acc.station),
      pantryKey: acc.pantryKey,
      inPantry: acc.inPantry,
      recipeCount: recipeBreakdown.length,
      recipeBreakdown,
    });
  }

  // Sort within each station: shared multi-meal items first, then alphabetically
  const stations: PrepStationGroup[] = PREP_STATIONS.map((meta) => {
    const items = allItems
      .filter((item) => item.station === meta.id)
      .sort((a, b) => {
        if (b.recipeCount !== a.recipeCount) return b.recipeCount - a.recipeCount;
        return a.name.localeCompare(b.name);
      });
    return { ...meta, items };
  }).filter((group) => group.items.length > 0);

  const orderedAllItems = stations.flatMap((s) => s.items);
  const sharedItemCount = orderedAllItems.filter((item) => item.recipeCount > 1).length;
  const pantryReadyCount = orderedAllItems.filter((item) => item.inPantry).length;
  const missingCount = orderedAllItems.length - pantryReadyCount;

  const produceCount = orderedAllItems.filter((i) => i.station === 'produce').length;
  const proteinCount = orderedAllItems.filter((i) => i.station === 'proteins_dairy').length;
  const grainCount = orderedAllItems.filter((i) => i.station === 'grains_legumes').length;
  const spiceCount = orderedAllItems.filter((i) => i.station === 'spices_pantry').length;

  const estimatedMinutes =
    orderedAllItems.length === 0
      ? 0
      : Math.max(
          5,
          Math.round(produceCount * 2.2 + proteinCount * 2 + grainCount * 1.1 + spiceCount * 0.5)
        );

  return {
    stations,
    allItems: orderedAllItems,
    totalItems: orderedAllItems.length,
    rawIngredientCount,
    sharedItemCount,
    mergedSavingsCount: Math.max(0, rawIngredientCount - orderedAllItems.length),
    estimatedMinutes,
    pantryReadyCount,
    missingCount,
  };
}
