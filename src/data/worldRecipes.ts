import type { DietaryTag, IngredientItem, NutritionFacts, Recipe } from '../types';
import { WORLD_CULTURES_A } from './worldCulturesA';
import { WORLD_CULTURES_B } from './worldCulturesB';
import { COMMONS_CULTURES_C } from './commonsCulturesC';
import { COMMONS_CULTURES_D } from './commonsCulturesD';
import { WORLD_INGREDIENTS, type CulturePack, type WorldIngredientSpec } from './worldIngredients';

export const ALL_CULTURE_PACKS: CulturePack[] = [
  ...WORLD_CULTURES_A,
  ...WORLD_CULTURES_B,
  ...COMMONS_CULTURES_C,
  ...COMMONS_CULTURES_D,
];

function shortLabel(name: string): string {
  return name
    .replace(/^(Cooked|Fresh|Organic Fermented|Pressed|Shelled|Herb-Simmered|Young Green|Farm|Seared|Sheep Milk|Pasture-Raised|Strained|Toasted|Soaked Raw|Roasted Unsalted|Slivered|Hulled|Sliced|Cubed|Diced|Shredded|Trimmed|Sweet|Vine-Ripened|Crushed Fire-Roasted|Ripe|Whole-Grain|Whole|Aged Brown|Steamed|Tri-Color|Coarse Whole|Rolled Whole|100% Buckwheat|Flat Brown|Korean Sweet Potato|Stone-Ground|Fermented|Reduced-Sodium|Low-Sodium|Extra Virgin|Light|Tender|Braised Textured|Crisp Sliced|Crisp|Unsulfured Dried|Tart Orchard|Short-Grain|Thin|Roasted Green)\s+/i, '')
    .trim();
}

function buildWorldRecipes(): Recipe[] {
  const results: Recipe[] = [];

  for (const culture of ALL_CULTURE_PACKS) {
    for (const blueprint of culture.dishes) {
      for (let pIdx = 0; pIdx < blueprint.compatibleProteins.length; pIdx++) {
        const proteinId = blueprint.compatibleProteins[pIdx];
        const proteinSpec = WORLD_INGREDIENTS[proteinId];
        if (!proteinSpec) continue;

        for (let vIdx = 0; vIdx < blueprint.compatibleProduce.length; vIdx++) {
          const produceId = blueprint.compatibleProduce[vIdx];
          const produceSpec = WORLD_INGREDIENTS[produceId];
          if (!produceSpec) continue;

          // Assemble deduplicated ingredient specs for this exact variation
          const seenIds = new Set<string>();
          const specs: WorldIngredientSpec[] = [];

          const pushSpec = (spec: WorldIngredientSpec | undefined) => {
            if (!spec || seenIds.has(spec.id)) return;
            seenIds.add(spec.id);
            specs.push(spec);
          };

          pushSpec(proteinSpec);
          pushSpec(produceSpec);
          for (const baseId of blueprint.baseIngredients) {
            pushSpec(WORLD_INGREDIENTS[baseId]);
          }

          // Compute realistic per-serving nutrition from actual ingredients
          let protein = 0;
          let carbs = 0;
          let fat = 0;
          let fiber = 0;
          let sodium = 0;
          let sugar = 0;

          let isVegan = true;
          let isVegetarian = true;
          let isGlutenFree = true;
          let isDairyFree = true;
          let isNutFree = true;

          const ingredients: IngredientItem[] = [];

          for (const s of specs) {
            protein += s.protein;
            carbs += s.carbs;
            fat += s.fat;
            fiber += s.fiber;
            sodium += s.sodium;
            sugar += s.sugar;

            if (!s.vegan) isVegan = false;
            if (!s.vegetarian) isVegetarian = false;
            if (!s.glutenFree) isGlutenFree = false;
            if (!s.dairyFree) isDairyFree = false;
            if (!s.nutFree) isNutFree = false;

            ingredients.push({
              name: s.name,
              quantity: s.qty,
              unit: s.unit,
              category: s.category,
              pantryKey: s.pantryKey,
            });
          }

          const roundedProtein = Math.max(4, Math.round(protein));
          const roundedCarbs = Math.max(4, Math.round(carbs));
          const roundedFat = Math.max(2, Math.round(fat));
          const roundedFiber = Math.max(2, Math.round(fiber));
          const roundedSodium = Math.max(85, Math.round(sodium / 5) * 5);
          const roundedSugar = Math.max(1, Math.round(sugar));
          const calories = Math.round((roundedProtein * 4 + roundedCarbs * 4 + roundedFat * 9) / 5) * 5;

          const nutrition: NutritionFacts = {
            calories,
            protein: roundedProtein,
            carbs: roundedCarbs,
            fat: roundedFat,
            fiber: roundedFiber,
            sodium: roundedSodium,
            sugar: roundedSugar,
          };

          const dietaryTags: DietaryTag[] = [];
          if (isVegetarian) dietaryTags.push('Vegetarian');
          if (isVegan) dietaryTags.push('Vegan');
          if (isGlutenFree) dietaryTags.push('Gluten-Free');
          if (isDairyFree) dietaryTags.push('Dairy-Free');
          if (isNutFree) dietaryTags.push('Nut-Free');
          if (roundedProtein >= 18) dietaryTags.push('High-Protein');
          if (roundedCarbs - roundedFiber <= 25) dietaryTags.push('Low-Carb');
          if (roundedSodium <= 550 && roundedFiber >= 6) dietaryTags.push('Heart-Healthy');

          const heroLabel = shortLabel(proteinSpec.name);
          const produceLabel = shortLabel(produceSpec.name);

          // Natural, distinct title per variation
          const title =
            heroLabel.toLowerCase() === produceLabel.toLowerCase()
              ? `${blueprint.name} with ${heroLabel}`
              : `${blueprint.name} with ${heroLabel} & ${produceLabel}`;

          const summary = `${blueprint.methodSummary} Crafted in the ${culture.cuisine} tradition featuring ${heroLabel.toLowerCase()} and ${produceLabel.toLowerCase()} seasoned with ${blueprint.aromaticsLabel}.`;

          const steps = blueprint.steps.map((step) => ({
            instruction: step.instruction
              .replace(/\{hero\}/g, proteinSpec.name.toLowerCase())
              .replace(/\{produce\}/g, produceSpec.name.toLowerCase()),
            timerMinutes: step.timerMinutes,
            timerLabel: step.timerLabel,
          }));

          // Slight natural timing variance based on legume/produce pairing
          const extraCook =
            (proteinId === 'blackLentils' || proteinId === 'greenLentils' ? 3 : 0) +
            (produceId === 'sweetPotato' || produceId === 'potatoes' || produceId === 'beets' ? 3 : 0);

          results.push({
            id: `world-${culture.slug}-${blueprint.slug}-${pIdx}-${vIdx}`,
            title,
            summary,
            cuisine: culture.cuisine,
            course: blueprint.course,
            prepMinutes: blueprint.prepMinutes,
            cookMinutes: blueprint.cookMinutes + extraCook,
            servings: blueprint.servings,
            dietaryTags,
            ingredients,
            steps,
            nutrition,
            botanicalAccent: culture.accent,
            ...(culture.commonsSource ? { commonsSource: culture.commonsSource } : {}),
          });
        }
      }
    }
  }

  return results;
}

export const WORLD_RECIPES: Recipe[] = buildWorldRecipes();

export const WORLD_CUISINES: string[] = Array.from(
  new Set(ALL_CULTURE_PACKS.map((c) => c.cuisine))
).sort((a, b) => a.localeCompare(b));
