import type { DietaryTag, IngredientItem, Recipe } from '../types';
import { matchRecipeToPantry } from './recipes';

export interface SubstitutionOption {
  substituteKey: string;
  ratioNote: string;
  incompatibleDiets?: DietaryTag[];
}

export interface IngredientSubstitutionMatch {
  ingredientIndex: number;
  originalIngredient: IngredientItem;
  pantrySubstitute: string;
  ratioNote: string;
  allAvailableOptions: Array<{ pantryItem: string; ratioNote: string }>;
}

export interface RecipeSubstitutionSummary {
  swaps: IngredientSubstitutionMatch[];
  unmatchedMissing: string[];
  completableWithSwaps: boolean;
}

/**
 * Offline-first culinary substitution graph.
 * Keys are lowercase ingredient keywords matched against pantryKey or ingredient name.
 */
const SUBSTITUTION_RULES: Record<string, SubstitutionOption[]> = {
  kale: [
    {
      substituteKey: 'Spinach',
      ratioNote: 'Use 1:1 — stir in during the last 2 minutes since spinach wilts faster.',
    },
    {
      substituteKey: 'Broccoli',
      ratioNote: 'Use finely chopped florets 1:1 and simmer 2 minutes longer.',
    },
    {
      substituteKey: 'Swiss Chard',
      ratioNote: 'Use 1:1 with stems diced finely and sautéed first.',
    },
  ],
  spinach: [
    {
      substituteKey: 'Kale',
      ratioNote: 'Use 1:1 — massage or simmer 2 minutes longer to tenderize.',
    },
    {
      substituteKey: 'Broccoli',
      ratioNote: 'Use finely chopped florets 1:1 for hearty greens.',
    },
    {
      substituteKey: 'Arugula',
      ratioNote: 'Use 1:1 and fold in off the heat for a peppery finish.',
    },
  ],
  asparagus: [
    {
      substituteKey: 'Broccoli',
      ratioNote: 'Use trimmed florets 1:1; roast or sear for the same cooking time.',
    },
    {
      substituteKey: 'Green Beans',
      ratioNote: 'Use 1:1 trimmed; cooks in the exact same time.',
    },
    {
      substituteKey: 'Spinach',
      ratioNote: 'Use 2 cups fresh spinach per bunch; wilt in the pan for 2 minutes.',
    },
    {
      substituteKey: 'Zucchini',
      ratioNote: 'Use sliced spears 1:1 and sear over medium-high heat.',
    },
  ],
  broccoli: [
    {
      substituteKey: 'Asparagus',
      ratioNote: 'Use cut asparagus pieces 1:1; steam or sauté 1 minute less.',
    },
    {
      substituteKey: 'Kale',
      ratioNote: 'Use chopped kale leaves 1:1 for a tender green side.',
    },
    {
      substituteKey: 'Spinach',
      ratioNote: 'Use 1:1 and wilt in the final 2 minutes.',
    },
    {
      substituteKey: 'Carrots',
      ratioNote: 'Use thinly sliced coins 1:1; cook 2–3 minutes longer.',
    },
  ],
  chickpeas: [
    {
      substituteKey: 'Black Beans',
      ratioNote: 'Use 1:1 drained — adds a slightly earthier, rich flavor.',
    },
    {
      substituteKey: 'Lentils',
      ratioNote: 'Use 1:1 cooked lentils for comparable protein and creamy texture.',
    },
    {
      substituteKey: 'White Beans',
      ratioNote: 'Use 1:1 drained — ideal in Tuscan stews and salads.',
    },
  ],
  'black beans': [
    {
      substituteKey: 'Chickpeas',
      ratioNote: 'Use 1:1 drained; mash a spoonful lightly for body.',
    },
    {
      substituteKey: 'Lentils',
      ratioNote: 'Use 1:1 cooked lentils for a hearty skillet base.',
    },
  ],
  lentils: [
    {
      substituteKey: 'Chickpeas',
      ratioNote: 'Use 1:1 cooked chickpeas; simmer 10 minutes instead of 20.',
    },
    {
      substituteKey: 'Black Beans',
      ratioNote: 'Use 1:1 cooked black beans for rich fiber and protein.',
    },
    {
      substituteKey: 'Quinoa',
      ratioNote: 'Use 1:1 rinsed quinoa and simmer 15 minutes until tender.',
    },
  ],
  quinoa: [
    {
      substituteKey: 'Rice',
      ratioNote: 'Use 1:1 cooked brown or white rice as the bowl base.',
    },
    {
      substituteKey: 'Lentils',
      ratioNote: 'Use 1:1 cooked lentils for extra plant protein and fiber.',
    },
    {
      substituteKey: 'Oats',
      ratioNote: 'Use savory cooked steel-cut oats 1:1 for a hearty grain bowl.',
    },
  ],
  rice: [
    {
      substituteKey: 'Quinoa',
      ratioNote: 'Use 1:1 cooked quinoa for a lighter, higher-protein grain.',
    },
    {
      substituteKey: 'Potatoes',
      ratioNote: 'Serve over diced roasted potatoes 1:1 for a comforting base.',
    },
    {
      substituteKey: 'Sweet Potato',
      ratioNote: 'Serve over roasted sweet potato cubes 1:1.',
    },
  ],
  'sweet potato': [
    {
      substituteKey: 'Potatoes',
      ratioNote: 'Use 1:1 cubed baby or Yukon potatoes; roast the same duration.',
    },
    {
      substituteKey: 'Carrots',
      ratioNote: 'Use 1:1 chunked carrots for natural caramelized sweetness.',
    },
  ],
  potatoes: [
    {
      substituteKey: 'Sweet Potato',
      ratioNote: 'Use 1:1 cubed sweet potatoes; they roast slightly faster.',
    },
    {
      substituteKey: 'Carrots',
      ratioNote: 'Use extra chunked carrots 1:1 for hearty roasted roots.',
    },
  ],
  carrots: [
    {
      substituteKey: 'Sweet Potato',
      ratioNote: 'Use 1:1 diced sweet potato for warm natural sweetness.',
    },
    {
      substituteKey: 'Potatoes',
      ratioNote: 'Use 1:1 diced potatoes to keep the dish hearty.',
    },
    {
      substituteKey: 'Tomatoes',
      ratioNote: 'Use diced tomatoes 1:1 for extra savory brightness.',
    },
  ],
  salmon: [
    {
      substituteKey: 'Chicken',
      ratioNote: 'Use 1:1 chicken fillets; sear 2 minutes longer until 165°F inside.',
      incompatibleDiets: ['Vegetarian', 'Vegan'],
    },
    {
      substituteKey: 'Chickpeas',
      ratioNote: 'Pan-crisp 1.5 cups drained chickpeas per fillet in olive oil and lemon.',
    },
    {
      substituteKey: 'Tofu',
      ratioNote: 'Use pressed firm tofu slabs 1:1; sear 4 minutes per side until golden.',
    },
  ],
  chicken: [
    {
      substituteKey: 'Salmon',
      ratioNote: 'Use 1:1 salmon fillets; reduce oven roast time to 14–16 minutes.',
      incompatibleDiets: ['Vegetarian', 'Vegan'],
    },
    {
      substituteKey: 'Chickpeas',
      ratioNote: 'Use 1.5 cups chickpeas per chicken portion for a plant-based skillet.',
    },
    {
      substituteKey: 'Mushrooms',
      ratioNote: 'Use 2 cups thick-sliced mushrooms per portion for savory umami.',
    },
  ],
  'greek yogurt': [
    {
      substituteKey: 'Avocado',
      ratioNote: 'Mash 1/2 ripe avocado with lemon juice for a dairy-free creamy base.',
    },
    {
      substituteKey: 'Milk',
      ratioNote: 'Use 2 tbsp milk per 3 tbsp yogurt when whisking into eggs.',
      incompatibleDiets: ['Vegan'],
    },
    {
      substituteKey: 'Sour Cream',
      ratioNote: 'Use 1:1 for the same tangy creaminess.',
      incompatibleDiets: ['Vegan', 'Dairy-Free'],
    },
  ],
  milk: [
    {
      substituteKey: 'Greek Yogurt',
      ratioNote: 'Thin 1/2 cup Greek yogurt with 1/2 cup water for creamy oats.',
      incompatibleDiets: ['Vegan', 'Dairy-Free'],
    },
    {
      substituteKey: 'Broth',
      ratioNote: 'Use water 1:1 for oatmeal or broth 1:1 for savory recipes.',
    },
  ],
  avocado: [
    {
      substituteKey: 'Olive Oil',
      ratioNote: 'Drizzle an extra 1 tbsp olive oil for rich healthy fats.',
    },
    {
      substituteKey: 'Greek Yogurt',
      ratioNote: 'Add a cool dollop of Greek yogurt on top for creamy contrast.',
      incompatibleDiets: ['Vegan', 'Dairy-Free'],
    },
    {
      substituteKey: 'Walnuts',
      ratioNote: 'Scatter chopped walnuts for healthy fats and satisfying texture.',
      incompatibleDiets: ['Nut-Free'],
    },
  ],
  cucumber: [
    {
      substituteKey: 'Spinach',
      ratioNote: 'Use crisp torn baby spinach or lettuce for fresh crunch.',
    },
    {
      substituteKey: 'Carrots',
      ratioNote: 'Use thinly shaved or grated carrots for cool crispness.',
    },
    {
      substituteKey: 'Tomatoes',
      ratioNote: 'Double up on fresh diced tomatoes for juicy freshness.',
    },
  ],
  tomatoes: [
    {
      substituteKey: 'Carrots',
      ratioNote: 'Use finely diced carrots with a squeeze of lemon for bright sweetness.',
    },
    {
      substituteKey: 'Bell Pepper',
      ratioNote: 'Use diced red bell pepper 1:1 for sweet juiciness.',
    },
    {
      substituteKey: 'Broth',
      ratioNote: 'In stews, use extra broth plus 1 tsp smoked paprika for depth.',
    },
  ],
  mushrooms: [
    {
      substituteKey: 'Spinach',
      ratioNote: 'Use extra baby spinach 1:1 for a lighter garden skillet.',
    },
    {
      substituteKey: 'Tomatoes',
      ratioNote: 'Use diced tomatoes 1:1 for bright savory flavor in eggs.',
    },
    {
      substituteKey: 'Broccoli',
      ratioNote: 'Use finely chopped broccoli 1:1 sautéed 3 minutes first.',
    },
  ],
  lemon: [
    {
      substituteKey: 'Lime',
      ratioNote: 'Use 1:1 fresh lime juice for identical bright acidity.',
    },
    {
      substituteKey: 'Vinegar',
      ratioNote: 'Use 1 tbsp apple cider or white wine vinegar per whole lemon.',
    },
    {
      substituteKey: 'Tomatoes',
      ratioNote: 'Add a splash of fresh tomato juice for gentle natural acidity.',
    },
  ],
  dill: [
    {
      substituteKey: 'Parsley',
      ratioNote: 'Use 1:1 chopped flat-leaf parsley for fresh green brightness.',
    },
    {
      substituteKey: 'Basil',
      ratioNote: 'Use 1:1 torn basil leaves added right before serving.',
    },
    {
      substituteKey: 'Rosemary',
      ratioNote: 'Use 1/2 the amount finely minced rosemary (it is more aromatic).',
    },
  ],
  basil: [
    {
      substituteKey: 'Parsley',
      ratioNote: 'Use 1:1 chopped fresh parsley for garden freshness.',
    },
    {
      substituteKey: 'Spinach',
      ratioNote: 'Stir in finely ribbons of fresh spinach as a mild green finish.',
    },
    {
      substituteKey: 'Rosemary',
      ratioNote: 'Use 1/3 the amount chopped rosemary simmered into the stew.',
    },
  ],
  rosemary: [
    {
      substituteKey: 'Basil',
      ratioNote: 'Use 1:1 dried or fresh basil added near the end of cooking.',
    },
    {
      substituteKey: 'Parsley',
      ratioNote: 'Use 1:1 fresh parsley plus a pinch of garlic for aromatic warmth.',
    },
    {
      substituteKey: 'Thyme',
      ratioNote: 'Use 1:1 fresh or dried thyme sprigs — a classic roast pairing.',
    },
  ],
  parsley: [
    {
      substituteKey: 'Basil',
      ratioNote: 'Use 1:1 torn fresh basil for sweet herbal aroma.',
    },
    {
      substituteKey: 'Dill',
      ratioNote: 'Use 1/2 to 1:1 fresh dill for bright Nordic-Mediterranean flavor.',
    },
    {
      substituteKey: 'Spinach',
      ratioNote: 'Use finely chopped baby spinach 1:1 for mild fresh greens.',
    },
  ],
  walnuts: [
    {
      substituteKey: 'Chia Seeds',
      ratioNote: 'Use 1 tbsp chia seeds per 1/4 cup walnuts for omega-3 crunch.',
    },
    {
      substituteKey: 'Almonds',
      ratioNote: 'Use 1:1 sliced or chopped toasted almonds.',
      incompatibleDiets: ['Nut-Free'],
    },
    {
      substituteKey: 'Oats',
      ratioNote: 'Dry-toast 2 tbsp rolled oats with cinnamon for a nut-free crunchy topping.',
    },
  ],
  'chia seeds': [
    {
      substituteKey: 'Walnuts',
      ratioNote: 'Use 2 tbsp finely chopped walnuts for healthy fats and texture.',
      incompatibleDiets: ['Nut-Free'],
    },
    {
      substituteKey: 'Flaxseed',
      ratioNote: 'Use 1:1 ground flaxseed for identical fiber and thickening.',
    },
  ],
  blueberries: [
    {
      substituteKey: 'Strawberries',
      ratioNote: 'Use 1:1 diced fresh strawberries.',
    },
    {
      substituteKey: 'Banana',
      ratioNote: 'Use 1 sliced ripe banana per cup of berries for natural sweetness.',
    },
    {
      substituteKey: 'Apple',
      ratioNote: 'Use 1 diced apple simmered with cinnamon for 3 minutes.',
    },
  ],
  'maple syrup': [
    {
      substituteKey: 'Honey',
      ratioNote: 'Use 1:1 raw honey drizzled over warm bowls.',
      incompatibleDiets: ['Vegan'],
    },
    {
      substituteKey: 'Blueberries',
      ratioNote: 'Mash a handful of warm berries into the oats for no-added-sugar sweetness.',
    },
  ],
  broth: [
    {
      substituteKey: 'Garlic',
      ratioNote: 'Use equal water plus 1 extra crushed garlic clove and 1/2 tsp sea salt.',
    },
    {
      substituteKey: 'Tomatoes',
      ratioNote: 'Use water plus 1/2 cup crushed tomatoes for a rich savory base.',
    },
  ],
  turmeric: [
    {
      substituteKey: 'Paprika',
      ratioNote: 'Use 1:1 smoked or sweet paprika for warm earthy color and aroma.',
    },
    {
      substituteKey: 'Cinnamon',
      ratioNote: 'Use 1/4 tsp cinnamon plus black pepper for warm spiced depth.',
    },
  ],
  paprika: [
    {
      substituteKey: 'Turmeric',
      ratioNote: 'Use 1/2 tsp turmeric and extra black pepper for warm golden spice.',
    },
    {
      substituteKey: 'Garlic',
      ratioNote: 'Use 1/2 tsp extra minced garlic for savory skillet punch.',
    },
  ],
  'olive oil': [
    {
      substituteKey: 'Avocado',
      ratioNote: 'Use avocado oil 1:1, or drizzle mashed avocado after cooking.',
    },
    {
      substituteKey: 'Butter',
      ratioNote: 'Use 1:1 unsalted butter over medium heat.',
      incompatibleDiets: ['Vegan', 'Dairy-Free'],
    },
  ],
  eggs: [
    {
      substituteKey: 'Chickpeas',
      ratioNote: 'Blend chickpea flour or mashed chickpeas with broth for a savory plant scramble.',
    },
    {
      substituteKey: 'Tofu',
      ratioNote: 'Crumble 1/4 block firm tofu per 2 eggs with a pinch of turmeric.',
    },
  ],
  tofu: [
    {
      substituteKey: 'Chickpeas',
      ratioNote: 'Use 1.5 cups drained chickpeas per 8 oz tofu for hearty plant protein.',
    },
    {
      substituteKey: 'Lentils',
      ratioNote: 'Use 1.5 cups cooked lentils for rich texture in stews and curries.',
    },
    {
      substituteKey: 'Black Beans',
      ratioNote: 'Use 1.5 cups drained black beans for savory skillets and grain bowls.',
    },
    {
      substituteKey: 'Paneer',
      ratioNote: 'Use cubed paneer 1:1 for a vegetarian skillet or curry.',
      incompatibleDiets: ['Vegan', 'Dairy-Free'],
    },
  ],
  paneer: [
    {
      substituteKey: 'Tofu',
      ratioNote: 'Press firm tofu and cube 1:1 — makes the dish dairy-free and vegan.',
    },
    {
      substituteKey: 'Chickpeas',
      ratioNote: 'Use 1.5 cups chickpeas per 8 oz paneer for creamy plant protein.',
    },
  ],
  'coconut milk': [
    {
      substituteKey: 'Greek Yogurt',
      ratioNote: 'Stir in off the heat 1:1 with a splash of broth for creamy body.',
      incompatibleDiets: ['Vegan', 'Dairy-Free'],
    },
    {
      substituteKey: 'Tahini',
      ratioNote: 'Whisk 3 tbsp tahini with 1 cup warm broth for silky nut-free richness.',
    },
    {
      substituteKey: 'Cashews',
      ratioNote: 'Blend 1/2 cup soaked cashews with 1 cup water for neutral creaminess.',
      incompatibleDiets: ['Nut-Free'],
    },
  ],
  tahini: [
    {
      substituteKey: 'Peanuts',
      ratioNote: 'Blend roasted peanuts or peanut butter with warm water 1:1.',
      incompatibleDiets: ['Nut-Free'],
    },
    {
      substituteKey: 'Olive Oil',
      ratioNote: 'Use half the amount of olive oil plus extra lemon for a lighter dressing.',
    },
  ],
  miso: [
    {
      substituteKey: 'Soy Sauce',
      ratioNote: 'Use half the quantity of tamari or soy sauce for deep umami.',
    },
    {
      substituteKey: 'Broth',
      ratioNote: 'Simmer with concentrated vegetable broth and a pinch of garlic.',
    },
  ],
  eggplant: [
    {
      substituteKey: 'Zucchini',
      ratioNote: 'Cube zucchini 1:1; roast or braise 4 minutes less to keep tender.',
    },
    {
      substituteKey: 'Mushrooms',
      ratioNote: 'Use chunky sliced mushrooms 1:1 for meaty umami texture.',
    },
  ],
  'white beans': [
    {
      substituteKey: 'Chickpeas',
      ratioNote: 'Use drained chickpeas 1:1 for creamy Mediterranean or stew body.',
    },
    {
      substituteKey: 'Lentils',
      ratioNote: 'Use cooked green or red lentils 1:1.',
    },
  ],
};

const SUBSTITUTION_ENTRIES = Object.entries(SUBSTITUTION_RULES);

function findMatchingPantryItem(
  targetKey: string,
  pantryItems: string[],
  pantryLower: string[]
): string | null {
  const target = targetKey.toLowerCase();
  for (let i = 0; i < pantryLower.length; i++) {
    const pl = pantryLower[i];
    if (pl === target || pl.includes(target) || target.includes(pl)) {
      return pantryItems[i];
    }
  }
  return null;
}

function getRulesForIngredient(ingredient: IngredientItem): SubstitutionOption[] {
  const key = (ingredient.pantryKey || '').trim().toLowerCase();
  if (key && SUBSTITUTION_RULES[key]) {
    return SUBSTITUTION_RULES[key];
  }

  const name = ingredient.name.trim().toLowerCase();
  for (let i = 0; i < SUBSTITUTION_ENTRIES.length; i++) {
    const [ruleKey, options] = SUBSTITUTION_ENTRIES[i];
    if (name.includes(ruleKey) || (key && key.includes(ruleKey))) {
      return options;
    }
  }
  return [];
}

/**
 * Inspects a recipe's missing ingredients against the user's current pantry inventory
 * and returns actionable, dietary-aware substitutions using items already on hand.
 */
export function getRecipeSubstitutions(
  recipe: Recipe,
  pantryItems: string[],
  activeDietaryPrefs: DietaryTag[] = [],
  precomputedMatch?: ReturnType<typeof matchRecipeToPantry>
): RecipeSubstitutionSummary {
  if (pantryItems.length === 0) {
    return {
      swaps: [],
      unmatchedMissing: recipe.ingredients.map((i) => i.name),
      completableWithSwaps: false,
    };
  }

  const baseMatch = precomputedMatch ?? matchRecipeToPantry(recipe, pantryItems);
  if (baseMatch.missingIngredients.length === 0) {
    return {
      swaps: [],
      unmatchedMissing: [],
      completableWithSwaps: false,
    };
  }

  const pantryLower = pantryItems.map((p) => p.trim().toLowerCase());
  const matchedSet = new Set(baseMatch.matchedIngredients);
  const swaps: IngredientSubstitutionMatch[] = [];
  const unmatchedMissing: string[] = [];

  for (let idx = 0; idx < recipe.ingredients.length; idx++) {
    const ingredient = recipe.ingredients[idx];
    if (matchedSet.has(ingredient.name)) {
      continue;
    }

    const rules = getRulesForIngredient(ingredient);
    const availableOptions: Array<{ pantryItem: string; ratioNote: string }> = [];

    for (let rIdx = 0; rIdx < rules.length; rIdx++) {
      const rule = rules[rIdx];
      if (
        rule.incompatibleDiets &&
        activeDietaryPrefs.length > 0 &&
        rule.incompatibleDiets.some((blocked) => activeDietaryPrefs.includes(blocked))
      ) {
        continue;
      }

      const foundInPantry = findMatchingPantryItem(rule.substituteKey, pantryItems, pantryLower);
      if (foundInPantry) {
        const foundLower = foundInPantry.toLowerCase();
        if (!availableOptions.some((o) => o.pantryItem.toLowerCase() === foundLower)) {
          availableOptions.push({
            pantryItem: foundInPantry,
            ratioNote: rule.ratioNote,
          });
        }
      }
    }

    if (availableOptions.length > 0) {
      swaps.push({
        ingredientIndex: idx,
        originalIngredient: ingredient,
        pantrySubstitute: availableOptions[0].pantryItem,
        ratioNote: availableOptions[0].ratioNote,
        allAvailableOptions: availableOptions,
      });
    } else {
      unmatchedMissing.push(ingredient.name);
    }
  }

  const completableWithSwaps =
    baseMatch.missingIngredients.length > 0 &&
    swaps.length > 0 &&
    unmatchedMissing.length === 0;

  return {
    swaps,
    unmatchedMissing,
    completableWithSwaps,
  };
}
