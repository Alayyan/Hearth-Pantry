import type { DishBlueprint } from './worldIngredients';
import type { MealCourse } from '../types';

export type StyleGroup = DishBlueprint['styleGroup'];

export function buildStepsForStyle(
  style: StyleGroup,
  cookMinutes: number,
  dishName: string,
  aromaticsLabel: string
): DishBlueprint['steps'] {
  const mainSimmer = Math.max(8, Math.round(cookMinutes * 0.65));
  const prepSaute = Math.max(3, Math.min(8, Math.round(cookMinutes * 0.25)));

  switch (style) {
    case 'curry':
      return [
        {
          instruction: `Warm oil in a heavy Dutch oven over medium heat. Bloom ${aromaticsLabel} until fragrant and glossy.`,
          timerMinutes: prepSaute,
          timerLabel: 'Bloom Aromatics',
        },
        {
          instruction: `Fold in {hero} and {produce}, stirring gently for 2 minutes so every piece is coated in the spiced base.`,
        },
        {
          instruction: `Pour in the cooking liquid, bring to a calm simmer, cover partially, and cook until tender and deeply flavored.`,
          timerMinutes: mainSimmer,
          timerLabel: `Simmer ${dishName}`,
        },
        {
          instruction: `Taste and brighten with fresh herbs or citrus right before serving warm.`,
        },
      ];
    case 'stew':
      return [
        {
          instruction: `Sauté ${aromaticsLabel} in a wide pot over medium heat until softened and aromatic.`,
          timerMinutes: prepSaute,
          timerLabel: 'Sweat Base Aromatics',
        },
        {
          instruction: `Add {hero} and {produce} along with the broth and simmer gently until the stew thickens naturally.`,
          timerMinutes: mainSimmer,
          timerLabel: `Simmer ${dishName}`,
        },
        {
          instruction: `Crush a small spoonful of the hearty base against the side of the pot for velvety body, then rest off the heat for 3 minutes.`,
          timerMinutes: 3,
          timerLabel: 'Rest Stew',
        },
        {
          instruction: `Ladle into warm bowls and finish with the fresh garnishes.`,
        },
      ];
    case 'soup':
      return [
        {
          instruction: `Infuse ${aromaticsLabel} in a soup pot over medium heat until fragrant without browning.`,
          timerMinutes: prepSaute,
          timerLabel: 'Infuse Broth Base',
        },
        {
          instruction: `Add broth, {hero}, and heartier pieces of {produce}. Bring to a gentle boil, then reduce to a quiet simmer.`,
          timerMinutes: mainSimmer,
          timerLabel: `Simmer ${dishName}`,
        },
        {
          instruction: `Stir in tender greens or finishing seasonings during the final 3 minutes to keep colors vibrant.`,
          timerMinutes: 3,
          timerLabel: 'Finish Soup',
        },
        {
          instruction: `Serve steaming hot with fresh herbs and bright citrus.`,
        },
      ];
    case 'skillet':
      return [
        {
          instruction: `Preheat a wide cast-iron skillet or wok over medium-high heat with oil. Sear {hero} until golden at the edges.`,
          timerMinutes: prepSaute,
          timerLabel: 'Sear Hero Ingredient',
        },
        {
          instruction: `Add ${aromaticsLabel} and toss briskly for 60 seconds until aromatic.`,
        },
        {
          instruction: `Fold in {produce} and a splash of cooking liquid, cooking until crisp-tender and glazed.`,
          timerMinutes: mainSimmer,
          timerLabel: `Cook ${dishName}`,
        },
        {
          instruction: `Remove from heat, toss with fresh herbs or citrus, and serve immediately.`,
        },
      ];
    case 'grain':
      return [
        {
          instruction: `Rinse the whole grain well until water runs clear, then toast briefly in a saucepan with ${aromaticsLabel}.`,
          timerMinutes: 3,
          timerLabel: 'Toast Whole Grain',
        },
        {
          instruction: `Add measured broth or water, bring to a boil, cover tightly, and simmer over low heat until fluffy.`,
          timerMinutes: mainSimmer,
          timerLabel: `Cook Grain Base`,
        },
        {
          instruction: `Meanwhile, warm or sear {hero} and {produce} with a touch of the cultural spice blend.`,
          timerMinutes: prepSaute,
          timerLabel: 'Cook Toppings',
        },
        {
          instruction: `Fluff the grain with a fork, arrange {hero} and {produce} over top, and finish with herbs and dressing.`,
        },
      ];
    case 'noodle':
      return [
        {
          instruction: `Cook the noodles in gently boiling water until just tender, then drain and rinse briefly to keep them springy.`,
          timerMinutes: 6,
          timerLabel: 'Cook Noodles',
        },
        {
          instruction: `In a wide pan or wok, sauté ${aromaticsLabel} with {hero} until lightly caramelized.`,
          timerMinutes: prepSaute,
          timerLabel: 'Sauté Aromatics & Protein',
        },
        {
          instruction: `Toss in {produce}, noodles, and the savory sauce or broth, stirring over medium heat until evenly coated.`,
          timerMinutes: Math.max(3, Math.round(cookMinutes * 0.3)),
          timerLabel: `Finish ${dishName}`,
        },
        {
          instruction: `Divide into deep bowls and top with crisp scallions, herbs, and a squeeze of lime.`,
        },
      ];
    case 'roast':
      return [
        {
          instruction: `Preheat oven to 425°F (220°C) and line a heavy baking sheet with parchment.`,
        },
        {
          instruction: `Toss {hero} and {produce} with olive oil and ${aromaticsLabel} so every surface is evenly seasoned.`,
        },
        {
          instruction: `Roast in a single uncrowded layer, turning halfway, until caramelized at the edges and tender inside.`,
          timerMinutes: mainSimmer,
          timerLabel: `Roast ${dishName}`,
        },
        {
          instruction: `Transfer to a warm platter, drizzle with finishing dressing or citrus, and scatter with fresh herbs.`,
        },
      ];
    case 'salad':
      return [
        {
          instruction: `Whisk together the dressing with ${aromaticsLabel}, olive oil, and citrus until emulsified and bright.`,
        },
        {
          instruction: `Prepare {hero} and crisp {produce} into bite-sized pieces so every forkful stays balanced.`,
          timerMinutes: cookMinutes > 0 ? Math.max(4, cookMinutes) : undefined,
          timerLabel: cookMinutes > 0 ? 'Warm or Toast Components' : undefined,
        },
        {
          instruction: `Fold everything together gently with the dressing and let rest 5 minutes for the flavors to marry.`,
          timerMinutes: 5,
          timerLabel: 'Marinate Salad',
        },
        {
          instruction: `Finish with fresh herbs and serve chilled or at room temperature.`,
        },
      ];
    case 'breakfast':
    default:
      return [
        {
          instruction: `Combine the wholesome base ingredients in a saucepan or skillet with ${aromaticsLabel}.`,
        },
        {
          instruction: `Cook over medium-low heat, stirring occasionally, until creamy, tender, and fragrant.`,
          timerMinutes: mainSimmer,
          timerLabel: `Cook ${dishName}`,
        },
        {
          instruction: `Fold in {hero} and {produce} during the final few minutes for balanced morning protein and fiber.`,
          timerMinutes: 3,
          timerLabel: 'Warm Toppings',
        },
        {
          instruction: `Serve warm right away for lasting morning energy.`,
        },
      ];
  }
}

export function dish(
  slug: string,
  name: string,
  course: MealCourse,
  styleGroup: StyleGroup,
  prepMinutes: number,
  cookMinutes: number,
  servings: number,
  baseIngredients: string[],
  aromaticsLabel: string,
  methodSummary: string,
  compatibleProteins: [string, string, string, string, string],
  compatibleProduce: [string, string, string, string]
): DishBlueprint {
  return {
    slug,
    name,
    course,
    styleGroup,
    prepMinutes,
    cookMinutes,
    servings,
    baseIngredients,
    aromaticsLabel,
    methodSummary,
    steps: buildStepsForStyle(styleGroup, cookMinutes, name, aromaticsLabel),
    compatibleProteins,
    compatibleProduce,
  };
}
