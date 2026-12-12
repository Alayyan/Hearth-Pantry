import type { DietaryTag, GroceryCategory, GroceryItem, Recipe } from '../types';
import { categorizeIngredientByAisle } from './aisleCategorizer';
import { WORLD_CUISINES, WORLD_RECIPES } from './worldRecipes';

export { WORLD_CUISINES };

export const HERO_IMAGE_URL = '/src/assets/images/hero_farmhouse_table_1796070317011.jpg';

export const ALL_DIETARY_TAGS: DietaryTag[] = [
  'Vegetarian',
  'Vegan',
  'Gluten-Free',
  'Dairy-Free',
  'Low-Carb',
  'High-Protein',
  'Nut-Free',
  'Heart-Healthy',
];

export const COMMON_PANTRY_STAPLES: string[] = [
  'Olive Oil',
  'Garlic',
  'Lemon',
  'Spinach',
  'Tomatoes',
  'Eggs',
  'Tofu',
  'Chickpeas',
  'Lentils',
  'Black Beans',
  'Coconut Milk',
  'Quinoa',
  'Rice',
  'Oats',
  'Sweet Potato',
  'Kale',
  'Avocado',
  'Broccoli',
  'Mushrooms',
  'Tahini',
  'Miso',
  'Peanuts',
  'Turmeric',
  'Chicken',
  'Salmon',
];

const FEATURED_SIGNATURE_RECIPES: Recipe[] = [
  {
    id: 'herb-crusted-salmon-asparagus',
    title: 'Pan-Seared Dill Salmon & Roasted Asparagus',
    summary:
      'Crisp-skinned wild salmon finished with charred lemon and garden dill alongside tender asparagus spears. Ready in twenty minutes on one stove.',
    cuisine: 'Nordic Coastal',
    course: 'Dinner',
    prepMinutes: 8,
    cookMinutes: 14,
    servings: 2,
    dietaryTags: ['Gluten-Free', 'Dairy-Free', 'Low-Carb', 'High-Protein', 'Nut-Free', 'Heart-Healthy'],
    imageUrl: '/src/assets/images/recipe_herb_salmon_1796070317257.jpg',
    ingredients: [
      { name: 'Salmon Fillets', quantity: 2, unit: 'fillets', category: 'Proteins', pantryKey: 'Salmon' },
      { name: 'Fresh Asparagus', quantity: 1, unit: 'bunch', category: 'Produce', pantryKey: 'Asparagus' },
      { name: 'Lemon', quantity: 1, unit: 'whole', category: 'Produce', pantryKey: 'Lemon' },
      { name: 'Extra Virgin Olive Oil', quantity: 2, unit: 'tbsp', category: 'Pantry & Grains', pantryKey: 'Olive Oil' },
      { name: 'Garlic Cloves', quantity: 2, unit: 'cloves', category: 'Produce', pantryKey: 'Garlic' },
      { name: 'Fresh Dill', quantity: 2, unit: 'tbsp', category: 'Herbs & Spices', pantryKey: 'Dill' },
      { name: 'Sea Salt & Black Pepper', quantity: 1, unit: 'tsp', category: 'Herbs & Spices', pantryKey: 'Salt' },
    ],
    steps: [
      {
        instruction:
          'Pat the salmon fillets completely dry with a clean towel and season both sides generously with sea salt, black pepper, and half the chopped dill.',
      },
      {
        instruction:
          'Trim the woody ends of the asparagus and toss with 1 tablespoon olive oil, minced garlic, and a squeeze of lemon.',
      },
      {
        instruction:
          'Heat the remaining olive oil in a heavy skillet over medium-high heat. Place salmon skin-side down and sear undisturbed for 5 minutes until crisp.',
        timerMinutes: 5,
        timerLabel: 'Sear Salmon Skin-Side',
      },
      {
        instruction:
          'Flip the salmon gently, tuck asparagus spears and halved lemon slices around the pan, and cook for 6 minutes until salmon flakes easily.',
        timerMinutes: 6,
        timerLabel: 'Finish Salmon & Asparagus',
      },
      {
        instruction:
          'Plate the salmon beside the asparagus, squeeze the charred lemon over the top, and scatter with remaining fresh dill.',
      },
    ],
    nutrition: {
      calories: 465,
      protein: 41,
      carbs: 9,
      fat: 29,
      fiber: 4,
      sodium: 390,
      sugar: 3,
    },
  },
  {
    id: 'tuscan-chickpea-kale-stew',
    title: 'Rustic Tuscan Chickpea & Kale Stew',
    summary:
      'Velvety simmered chickpeas, crushed heirloom tomatoes, and sweet ribbons of Tuscan kale infused with rosemary and garlic. Ideal for pantry cooking.',
    cuisine: 'Italian Farmhouse',
    course: 'Soup & Stew',
    prepMinutes: 10,
    cookMinutes: 25,
    servings: 4,
    dietaryTags: ['Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free', 'Nut-Free', 'Heart-Healthy'],
    imageUrl: '/src/assets/images/recipe_tuscan_chickpea_1796070318461.jpg',
    ingredients: [
      { name: 'Cooked Chickpeas (drained)', quantity: 3, unit: 'cups', category: 'Pantry & Grains', pantryKey: 'Chickpeas' },
      { name: 'Crushed Tomatoes', quantity: 2, unit: 'cups', category: 'Pantry & Grains', pantryKey: 'Tomatoes' },
      { name: 'Tuscan Kale (chopped)', quantity: 4, unit: 'cups', category: 'Produce', pantryKey: 'Kale' },
      { name: 'Carrots (diced)', quantity: 2, unit: 'medium', category: 'Produce', pantryKey: 'Carrots' },
      { name: 'Garlic Cloves', quantity: 4, unit: 'cloves', category: 'Produce', pantryKey: 'Garlic' },
      { name: 'Extra Virgin Olive Oil', quantity: 2, unit: 'tbsp', category: 'Pantry & Grains', pantryKey: 'Olive Oil' },
      { name: 'Vegetable Broth', quantity: 3, unit: 'cups', category: 'Pantry & Grains', pantryKey: 'Broth' },
      { name: 'Fresh Basil & Rosemary', quantity: 2, unit: 'tbsp', category: 'Herbs & Spices', pantryKey: 'Basil' },
    ],
    steps: [
      {
        instruction:
          'Warm olive oil in a Dutch oven over medium heat. Add diced carrots and minced garlic, sautéing until fragrant for 5 minutes.',
        timerMinutes: 5,
        timerLabel: 'Sauté Carrots & Garlic',
      },
      {
        instruction:
          'Stir in the chickpeas, crushed tomatoes, vegetable broth, and chopped rosemary. Lightly mash about a quarter of the chickpeas with a wooden spoon to thicken the broth.',
      },
      {
        instruction:
          'Bring to a gentle boil, lower heat to a calm simmer, and cook uncovered for 15 minutes until rich and aromatic.',
        timerMinutes: 15,
        timerLabel: 'Simmer Tuscan Stew',
      },
      {
        instruction:
          'Fold in the chopped kale and cook for 4 minutes until tender and deep emerald green.',
        timerMinutes: 4,
        timerLabel: 'Wilt Tuscan Kale',
      },
      {
        instruction:
          'Ladle into warm stoneware bowls, finish with fresh basil leaves and a drizzle of olive oil.',
      },
    ],
    nutrition: {
      calories: 340,
      protein: 14,
      carbs: 48,
      fat: 10,
      fiber: 12,
      sodium: 420,
      sugar: 8,
    },
  },
  {
    id: 'rosemary-lemon-skillet-chicken',
    title: 'Cast-Iron Rosemary Lemon Chicken & Roots',
    summary:
      'Golden roasted chicken thighs nestled over baby potatoes, sweet carrots, and whole roasted garlic in a single cast-iron skillet for effortless cleanup.',
    cuisine: 'Country American',
    course: 'Dinner',
    prepMinutes: 12,
    cookMinutes: 35,
    servings: 4,
    dietaryTags: ['Gluten-Free', 'Dairy-Free', 'High-Protein', 'Nut-Free'],
    imageUrl: '/src/assets/images/recipe_harvest_chicken_1796070319186.jpg',
    ingredients: [
      { name: 'Bone-In Chicken Thighs', quantity: 4, unit: 'pieces', category: 'Proteins', pantryKey: 'Chicken' },
      { name: 'Baby Potatoes (halved)', quantity: 1.5, unit: 'lb', category: 'Produce', pantryKey: 'Potatoes' },
      { name: 'Whole Carrots', quantity: 4, unit: 'medium', category: 'Produce', pantryKey: 'Carrots' },
      { name: 'Garlic Head (halved)', quantity: 1, unit: 'head', category: 'Produce', pantryKey: 'Garlic' },
      { name: 'Lemon (sliced)', quantity: 1, unit: 'whole', category: 'Produce', pantryKey: 'Lemon' },
      { name: 'Extra Virgin Olive Oil', quantity: 2, unit: 'tbsp', category: 'Pantry & Grains', pantryKey: 'Olive Oil' },
      { name: 'Fresh Rosemary Sprigs', quantity: 3, unit: 'sprigs', category: 'Herbs & Spices', pantryKey: 'Rosemary' },
    ],
    steps: [
      {
        instruction:
          'Preheat your oven to 400°F (200°C). Toss halved potatoes and carrots in half the olive oil with a pinch of salt.',
      },
      {
        instruction:
          'Rub chicken thighs with remaining olive oil, salt, pepper, and finely chopped rosemary. Brown skin-side down in an oven-safe skillet for 6 minutes.',
        timerMinutes: 6,
        timerLabel: 'Brown Chicken Skin',
      },
      {
        instruction:
          'Flip the chicken, tuck potatoes, carrots, sliced lemon, and halved garlic head around the thighs.',
      },
      {
        instruction:
          'Transfer the skillet to the oven and roast for 28 minutes until the potatoes are fork-tender and chicken reaches 165°F (74°C).',
        timerMinutes: 28,
        timerLabel: 'Roast Skillet Chicken',
      },
      {
        instruction:
          'Rest the skillet for 5 minutes before serving straight from the pan with pan juices spooned over top.',
        timerMinutes: 5,
        timerLabel: 'Rest Roasted Chicken',
      },
    ],
    nutrition: {
      calories: 520,
      protein: 38,
      carbs: 36,
      fat: 24,
      fiber: 5,
      sodium: 440,
      sugar: 5,
    },
  },
  {
    id: 'mediterranean-quinoa-harvest-bowl',
    title: 'Mediterranean Quinoa & Roasted Sweet Potato Bowl',
    summary:
      'Fluffy lemon-herb quinoa layered with caramelized sweet potato cubes, cool diced cucumber, ripe avocado, and bright tahini drizzle.',
    cuisine: 'Mediterranean',
    course: 'Lunch',
    prepMinutes: 12,
    cookMinutes: 22,
    servings: 2,
    dietaryTags: ['Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free', 'Nut-Free', 'Heart-Healthy'],
    imageUrl: '/src/assets/images/recipe_mediterranean_quinoa_1796070319691.jpg',
    ingredients: [
      { name: 'Uncooked Quinoa', quantity: 1, unit: 'cup', category: 'Pantry & Grains', pantryKey: 'Quinoa' },
      { name: 'Sweet Potato (cubed)', quantity: 1, unit: 'large', category: 'Produce', pantryKey: 'Sweet Potato' },
      { name: 'English Cucumber (diced)', quantity: 1, unit: 'medium', category: 'Produce', pantryKey: 'Cucumber' },
      { name: 'Cherry Tomatoes (halved)', quantity: 1, unit: 'cup', category: 'Produce', pantryKey: 'Tomatoes' },
      { name: 'Ripe Avocado (sliced)', quantity: 1, unit: 'whole', category: 'Produce', pantryKey: 'Avocado' },
      { name: 'Lemon', quantity: 1, unit: 'whole', category: 'Produce', pantryKey: 'Lemon' },
      { name: 'Extra Virgin Olive Oil', quantity: 2, unit: 'tbsp', category: 'Pantry & Grains', pantryKey: 'Olive Oil' },
      { name: 'Fresh Flat-Leaf Parsley', quantity: 0.5, unit: 'cup', category: 'Herbs & Spices', pantryKey: 'Parsley' },
    ],
    steps: [
      {
        instruction:
          'Preheat oven to 425°F (220°C). Toss sweet potato cubes with 1 tablespoon olive oil and pinch of sea salt on a baking tray.',
      },
      {
        instruction:
          'Roast the sweet potatoes for 20 minutes until golden at the edges and tender inside.',
        timerMinutes: 20,
        timerLabel: 'Roast Sweet Potatoes',
      },
      {
        instruction:
          'Meanwhile, rinse quinoa well and simmer in 2 cups of water for 15 minutes until all water is absorbed. Fluff with a fork.',
        timerMinutes: 15,
        timerLabel: 'Simmer Quinoa',
      },
      {
        instruction:
          'Whisk remaining olive oil with fresh lemon juice and a pinch of salt for a light dressing.',
      },
      {
        instruction:
          'Arrange warm quinoa, roasted sweet potato, cucumber, cherry tomatoes, avocado, and parsley in wide bowls and drizzle with lemon dressing.',
      },
    ],
    nutrition: {
      calories: 490,
      protein: 14,
      carbs: 62,
      fat: 21,
      fiber: 13,
      sodium: 210,
      sugar: 9,
    },
  },
  {
    id: 'warm-blueberry-walnut-oats',
    title: 'Warm Blueberry, Walnut & Chia Steel-Cut Oats',
    summary:
      'Creamy stove-top steel-cut oatmeal simmered with cinnamon and topped with sweet blueberries, toasted walnut halves, and omega-rich chia seeds.',
    cuisine: 'Homestyle',
    course: 'Breakfast',
    prepMinutes: 5,
    cookMinutes: 18,
    servings: 2,
    dietaryTags: ['Vegetarian', 'Vegan', 'Dairy-Free', 'Heart-Healthy'],
    imageUrl: '/src/assets/images/recipe_berry_oats_1796070320506.jpg',
    ingredients: [
      { name: 'Steel-Cut Oats', quantity: 1, unit: 'cup', category: 'Pantry & Grains', pantryKey: 'Oats' },
      { name: 'Fresh Blueberries', quantity: 1, unit: 'cup', category: 'Produce', pantryKey: 'Blueberries' },
      { name: 'Walnut Halves', quantity: 0.5, unit: 'cup', category: 'Pantry & Grains', pantryKey: 'Walnuts' },
      { name: 'Chia Seeds', quantity: 2, unit: 'tbsp', category: 'Pantry & Grains', pantryKey: 'Chia Seeds' },
      { name: 'Oat or Almond Milk', quantity: 1, unit: 'cup', category: 'Dairy & Eggs', pantryKey: 'Milk' },
      { name: 'Ground Cinnamon', quantity: 1, unit: 'tsp', category: 'Herbs & Spices', pantryKey: 'Cinnamon' },
      { name: 'Pure Maple Syrup', quantity: 2, unit: 'tbsp', category: 'Pantry & Grains', pantryKey: 'Maple Syrup' },
    ],
    steps: [
      {
        instruction:
          'Bring 2 cups water and 1 cup milk to a gentle simmer in a medium saucepan. Stir in steel-cut oats and cinnamon.',
      },
      {
        instruction:
          'Reduce heat to low and simmer uncovered for 16 minutes, stirring occasionally so the oats stay creamy and tender.',
        timerMinutes: 16,
        timerLabel: 'Simmer Steel-Cut Oats',
      },
      {
        instruction:
          'In a small dry skillet, toast walnuts over medium-low heat for 3 minutes until fragrant. Watch closely to avoid scorching.',
        timerMinutes: 3,
        timerLabel: 'Toast Walnuts',
      },
      {
        instruction:
          'Divide warm oats between bowls, top with fresh blueberries, toasted walnuts, chia seeds, and a drizzle of maple syrup.',
      },
    ],
    nutrition: {
      calories: 410,
      protein: 13,
      carbs: 54,
      fat: 17,
      fiber: 11,
      sodium: 95,
      sugar: 16,
    },
  },
  {
    id: 'garden-spinach-mushroom-frittata',
    title: 'Garden Spinach, Mushroom & Herb Skillet Frittata',
    summary:
      'Fluffy farm-egg frittata packed with sautéed cremini mushrooms, baby spinach, and sweet caramelized garlic. Delicious warm or at room temperature.',
    cuisine: 'Farmhouse',
    course: 'Breakfast',
    prepMinutes: 8,
    cookMinutes: 16,
    servings: 4,
    dietaryTags: ['Vegetarian', 'Gluten-Free', 'Low-Carb', 'High-Protein', 'Nut-Free'],
    botanicalAccent: 'sage',
    ingredients: [
      { name: 'Large Eggs', quantity: 8, unit: 'whole', category: 'Dairy & Eggs', pantryKey: 'Eggs' },
      { name: 'Baby Spinach', quantity: 3, unit: 'cups', category: 'Produce', pantryKey: 'Spinach' },
      { name: 'Cremini Mushrooms (sliced)', quantity: 2, unit: 'cups', category: 'Produce', pantryKey: 'Mushrooms' },
      { name: 'Garlic Cloves', quantity: 2, unit: 'cloves', category: 'Produce', pantryKey: 'Garlic' },
      { name: 'Extra Virgin Olive Oil', quantity: 1.5, unit: 'tbsp', category: 'Pantry & Grains', pantryKey: 'Olive Oil' },
      { name: 'Greek Yogurt', quantity: 3, unit: 'tbsp', category: 'Dairy & Eggs', pantryKey: 'Greek Yogurt' },
      { name: 'Fresh Chives or Parsley', quantity: 2, unit: 'tbsp', category: 'Herbs & Spices', pantryKey: 'Parsley' },
    ],
    steps: [
      {
        instruction:
          'Preheat oven to 375°F (190°C). Whisk eggs with Greek yogurt, a pinch of sea salt, black pepper, and chopped herbs until frothy.',
      },
      {
        instruction:
          'Sauté sliced mushrooms in olive oil in an ovenproof skillet for 6 minutes until browned. Add garlic and spinach and stir until wilted.',
        timerMinutes: 6,
        timerLabel: 'Sauté Mushrooms',
      },
      {
        instruction:
          'Pour the whisked eggs evenly over the vegetables and let the edges set on the stove for 2 minutes.',
        timerMinutes: 2,
        timerLabel: 'Set Frittata Edges',
      },
      {
        instruction:
          'Bake in the oven for 10 minutes until the center is just set and lightly puffed. Slice into wedges and serve.',
        timerMinutes: 10,
        timerLabel: 'Bake Frittata',
      },
    ],
    nutrition: {
      calories: 245,
      protein: 18,
      carbs: 6,
      fat: 16,
      fiber: 2,
      sodium: 290,
      sugar: 2,
    },
  },
  {
    id: 'golden-red-lentil-ginger-soup',
    title: 'Golden Red Lentil, Carrot & Lemon Soup',
    summary:
      'Comforting red lentil soup brightened with fresh lemon juice, turmeric, and ginger. High in plant protein and fiber using long-keeping pantry staples.',
    cuisine: 'Levantine',
    course: 'Soup & Stew',
    prepMinutes: 10,
    cookMinutes: 25,
    servings: 4,
    dietaryTags: ['Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free', 'High-Protein', 'Nut-Free', 'Heart-Healthy'],
    botanicalAccent: 'ochre',
    ingredients: [
      { name: 'Red Lentils (rinsed)', quantity: 1.5, unit: 'cups', category: 'Pantry & Grains', pantryKey: 'Lentils' },
      { name: 'Carrots (diced)', quantity: 2, unit: 'medium', category: 'Produce', pantryKey: 'Carrots' },
      { name: 'Garlic Cloves', quantity: 3, unit: 'cloves', category: 'Produce', pantryKey: 'Garlic' },
      { name: 'Lemon', quantity: 1, unit: 'whole', category: 'Produce', pantryKey: 'Lemon' },
      { name: 'Extra Virgin Olive Oil', quantity: 2, unit: 'tbsp', category: 'Pantry & Grains', pantryKey: 'Olive Oil' },
      { name: 'Ground Turmeric & Cumin', quantity: 2, unit: 'tsp', category: 'Herbs & Spices', pantryKey: 'Turmeric' },
      { name: 'Vegetable Broth', quantity: 5, unit: 'cups', category: 'Pantry & Grains', pantryKey: 'Broth' },
    ],
    steps: [
      {
        instruction:
          'Heat olive oil in a large pot. Sauté diced carrots and garlic with cumin and turmeric for 4 minutes until fragrant.',
        timerMinutes: 4,
        timerLabel: 'Bloom Spices & Carrots',
      },
      {
        instruction:
          'Add rinsed red lentils and vegetable broth. Bring to a boil, reduce heat, and simmer covered for 20 minutes until lentils break down into a silky soup.',
        timerMinutes: 20,
        timerLabel: 'Simmer Red Lentils',
      },
      {
        instruction:
          'Stir in fresh lemon juice, season to taste with sea salt, and ladle into bowls.',
      },
    ],
    nutrition: {
      calories: 315,
      protein: 18,
      carbs: 46,
      fat: 7,
      fiber: 14,
      sodium: 380,
      sugar: 5,
    },
  },
  {
    id: 'garlic-broccoli-chicken-rice-bowl',
    title: 'Garlic Ginger Chicken, Broccoli & Brown Rice Bowl',
    summary:
      'Tender seared chicken breast and crisp-tender broccoli florets tossed in a light garlic-lemon glaze over nutty steamed rice.',
    cuisine: 'Everyday Fusion',
    course: 'Dinner',
    prepMinutes: 10,
    cookMinutes: 20,
    servings: 3,
    dietaryTags: ['Gluten-Free', 'Dairy-Free', 'High-Protein', 'Nut-Free', 'Heart-Healthy'],
    botanicalAccent: 'olive',
    ingredients: [
      { name: 'Chicken Breast (sliced)', quantity: 1, unit: 'lb', category: 'Proteins', pantryKey: 'Chicken' },
      { name: 'Broccoli Florets', quantity: 4, unit: 'cups', category: 'Produce', pantryKey: 'Broccoli' },
      { name: 'Cooked Brown Rice', quantity: 3, unit: 'cups', category: 'Pantry & Grains', pantryKey: 'Rice' },
      { name: 'Garlic Cloves', quantity: 3, unit: 'cloves', category: 'Produce', pantryKey: 'Garlic' },
      { name: 'Extra Virgin Olive Oil', quantity: 2, unit: 'tbsp', category: 'Pantry & Grains', pantryKey: 'Olive Oil' },
      { name: 'Lemon', quantity: 1, unit: 'whole', category: 'Produce', pantryKey: 'Lemon' },
    ],
    steps: [
      {
        instruction:
          'Season sliced chicken breast lightly with salt and pepper. Sear in olive oil in a wide skillet over medium-high heat for 7 minutes until golden.',
        timerMinutes: 7,
        timerLabel: 'Sear Chicken Breast',
      },
      {
        instruction:
          'Add broccoli florets, minced garlic, and 3 tablespoons water. Cover and steam-sauté for 4 minutes until broccoli is bright green and tender.',
        timerMinutes: 4,
        timerLabel: 'Steam Broccoli',
      },
      {
        instruction:
          'Finish with fresh lemon juice and spoon directly over warm bowls of steamed brown rice.',
      },
    ],
    nutrition: {
      calories: 445,
      protein: 42,
      carbs: 41,
      fat: 12,
      fiber: 6,
      sodium: 310,
      sugar: 3,
    },
  },
  {
    id: 'smoky-black-bean-avocado-skillet',
    title: 'Smoky Black Bean, Tomato & Avocado Skillet',
    summary:
      'Hearty spiced black beans simmered with diced tomatoes and sweet spinach, crowned with cool avocado slices and a squeeze of citrus.',
    cuisine: 'Southwestern',
    course: 'Lunch',
    prepMinutes: 8,
    cookMinutes: 12,
    servings: 2,
    dietaryTags: ['Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free', 'Nut-Free', 'Heart-Healthy'],
    botanicalAccent: 'slate',
    ingredients: [
      { name: 'Black Beans (rinsed)', quantity: 2, unit: 'cups', category: 'Pantry & Grains', pantryKey: 'Black Beans' },
      { name: 'Diced Tomatoes', quantity: 1.5, unit: 'cups', category: 'Produce', pantryKey: 'Tomatoes' },
      { name: 'Baby Spinach', quantity: 2, unit: 'cups', category: 'Produce', pantryKey: 'Spinach' },
      { name: 'Ripe Avocado', quantity: 1, unit: 'whole', category: 'Produce', pantryKey: 'Avocado' },
      { name: 'Garlic Cloves', quantity: 2, unit: 'cloves', category: 'Produce', pantryKey: 'Garlic' },
      { name: 'Extra Virgin Olive Oil', quantity: 1, unit: 'tbsp', category: 'Pantry & Grains', pantryKey: 'Olive Oil' },
      { name: 'Smoked Paprika & Cumin', quantity: 1.5, unit: 'tsp', category: 'Herbs & Spices', pantryKey: 'Paprika' },
    ],
    steps: [
      {
        instruction:
          'Warm olive oil in a skillet, add garlic, smoked paprika, and cumin, and cook for 1 minute until fragrant.',
      },
      {
        instruction:
          'Stir in black beans and diced tomatoes. Simmer gently for 10 minutes until thickened.',
        timerMinutes: 10,
        timerLabel: 'Simmer Black Beans',
      },
      {
        instruction:
          'Fold in baby spinach until wilted, then top with sliced avocado and serve warm.',
      },
    ],
    nutrition: {
      calories: 395,
      protein: 16,
      carbs: 48,
      fat: 16,
      fiber: 17,
      sodium: 340,
      sugar: 5,
    },
  },
  {
    id: 'greek-yogurt-herb-chickpea-salad',
    title: 'Creamy Greek Yogurt, Chickpea & Cucumber Bowl',
    summary:
      'No-cook high-protein lunch combining chilled chickpeas, crisp cucumber, cherry tomatoes, and tangy lemon-garlic Greek yogurt.',
    cuisine: 'Greek Village',
    course: 'Lunch',
    prepMinutes: 10,
    cookMinutes: 0,
    servings: 2,
    dietaryTags: ['Vegetarian', 'Gluten-Free', 'High-Protein', 'Nut-Free', 'Heart-Healthy'],
    botanicalAccent: 'wheat',
    ingredients: [
      { name: 'Cooked Chickpeas (drained)', quantity: 2, unit: 'cups', category: 'Pantry & Grains', pantryKey: 'Chickpeas' },
      { name: 'Plain Greek Yogurt', quantity: 1, unit: 'cup', category: 'Dairy & Eggs', pantryKey: 'Greek Yogurt' },
      { name: 'Cucumber (diced)', quantity: 1, unit: 'medium', category: 'Produce', pantryKey: 'Cucumber' },
      { name: 'Cherry Tomatoes (halved)', quantity: 1, unit: 'cup', category: 'Produce', pantryKey: 'Tomatoes' },
      { name: 'Lemon', quantity: 1, unit: 'whole', category: 'Produce', pantryKey: 'Lemon' },
      { name: 'Extra Virgin Olive Oil', quantity: 1, unit: 'tbsp', category: 'Pantry & Grains', pantryKey: 'Olive Oil' },
      { name: 'Garlic Clove (grated)', quantity: 1, unit: 'clove', category: 'Produce', pantryKey: 'Garlic' },
    ],
    steps: [
      {
        instruction:
          'Whisk Greek yogurt with grated garlic, lemon juice, olive oil, and a pinch of sea salt until velvety.',
      },
      {
        instruction:
          'Spread the seasoned yogurt across two wide bowls and spoon chickpeas, diced cucumber, and cherry tomatoes over the top.',
      },
      {
        instruction:
          'Finish with cracked black pepper and serve chilled or pack for an effortless weekday lunch.',
      },
    ],
    nutrition: {
      calories: 365,
      protein: 22,
      carbs: 41,
      fat: 12,
      fiber: 9,
      sodium: 270,
      sugar: 7,
    },
  },
  {
    id: 'garlic-mushroom-spinach-omelette',
    title: 'Five-Minute Savory Mushroom & Spinach Folded Eggs',
    summary:
      'Quick low-carb supper or protein-rich breakfast with golden mushrooms, tender spinach, and soft-folded farm eggs.',
    cuisine: 'Bistro',
    course: 'Breakfast',
    prepMinutes: 4,
    cookMinutes: 6,
    servings: 1,
    dietaryTags: ['Vegetarian', 'Gluten-Free', 'Dairy-Free', 'Low-Carb', 'High-Protein', 'Nut-Free'],
    botanicalAccent: 'plum',
    ingredients: [
      { name: 'Large Eggs', quantity: 3, unit: 'whole', category: 'Dairy & Eggs', pantryKey: 'Eggs' },
      { name: 'Sliced Mushrooms', quantity: 1, unit: 'cup', category: 'Produce', pantryKey: 'Mushrooms' },
      { name: 'Baby Spinach', quantity: 1.5, unit: 'cups', category: 'Produce', pantryKey: 'Spinach' },
      { name: 'Extra Virgin Olive Oil', quantity: 1, unit: 'tbsp', category: 'Pantry & Grains', pantryKey: 'Olive Oil' },
      { name: 'Garlic Clove', quantity: 1, unit: 'clove', category: 'Produce', pantryKey: 'Garlic' },
    ],
    steps: [
      {
        instruction:
          'Sauté mushrooms and minced garlic in olive oil over medium heat for 3 minutes until browned.',
        timerMinutes: 3,
        timerLabel: 'Brown Mushrooms',
      },
      {
        instruction:
          'Add spinach and toss for 1 minute until wilted. Pour beaten eggs over the skillet and gently fold until softly set, about 2 minutes.',
        timerMinutes: 2,
        timerLabel: 'Fold Soft Eggs',
      },
    ],
    nutrition: {
      calories: 340,
      protein: 22,
      carbs: 6,
      fat: 25,
      fiber: 2,
      sodium: 240,
      sugar: 2,
    },
  },
  {
    id: 'roasted-sweet-potato-kale-lentil-salad',
    title: 'Warm Sweet Potato, Kale & Lentil Harvest Plate',
    summary:
      'Earthy cooked lentils tossed with massaged kale, caramelized sweet potato wedges, and bright lemon-olive oil vinaigrette.',
    cuisine: 'Seasonal Farmhouse',
    course: 'Dinner',
    prepMinutes: 10,
    cookMinutes: 25,
    servings: 3,
    dietaryTags: ['Vegetarian', 'Vegan', 'Gluten-Free', 'Dairy-Free', 'Nut-Free', 'Heart-Healthy'],
    botanicalAccent: 'sage',
    ingredients: [
      { name: 'Sweet Potatoes (wedged)', quantity: 2, unit: 'medium', category: 'Produce', pantryKey: 'Sweet Potato' },
      { name: 'Cooked Green Lentils', quantity: 2, unit: 'cups', category: 'Pantry & Grains', pantryKey: 'Lentils' },
      { name: 'Chopped Kale', quantity: 4, unit: 'cups', category: 'Produce', pantryKey: 'Kale' },
      { name: 'Extra Virgin Olive Oil', quantity: 2, unit: 'tbsp', category: 'Pantry & Grains', pantryKey: 'Olive Oil' },
      { name: 'Lemon', quantity: 1, unit: 'whole', category: 'Produce', pantryKey: 'Lemon' },
      { name: 'Garlic Cloves', quantity: 2, unit: 'cloves', category: 'Produce', pantryKey: 'Garlic' },
    ],
    steps: [
      {
        instruction:
          'Roast sweet potato wedges tossed with 1 tablespoon olive oil at 425°F (220°C) for 22 minutes until caramelized.',
        timerMinutes: 22,
        timerLabel: 'Roast Sweet Potato Wedges',
      },
      {
        instruction:
          'Massage chopped kale in a large bowl with remaining olive oil, lemon juice, and a pinch of salt for 1 minute until silky and deep green.',
      },
      {
        instruction:
          'Toss warm lentils and roasted sweet potatoes into the kale bowl and serve immediately.',
      },
    ],
    nutrition: {
      calories: 380,
      protein: 15,
      carbs: 58,
      fat: 10,
      fiber: 14,
      sodium: 190,
      sugar: 9,
    },
  },
];

export const BUILTIN_RECIPES: Recipe[] = [
  ...FEATURED_SIGNATURE_RECIPES,
  ...WORLD_RECIPES,
];

export interface PantryMatchResult {
  matchedCount: number;
  totalCount: number;
  matchPercent: number;
  missingIngredients: string[];
  matchedIngredients: string[];
}

export function matchRecipeToPantry(recipe: Recipe, pantryItems: string[]): PantryMatchResult {
  const normalizedPantry = pantryItems.map((p) => p.trim().toLowerCase()).filter(Boolean);
  if (normalizedPantry.length === 0) {
    return {
      matchedCount: 0,
      totalCount: recipe.ingredients.length,
      matchPercent: 0,
      missingIngredients: recipe.ingredients.map((i) => i.name),
      matchedIngredients: [],
    };
  }

  const matchedIngredients: string[] = [];
  const missingIngredients: string[] = [];

  for (const ing of recipe.ingredients) {
    const ingName = ing.name.toLowerCase();
    const ingKey = (ing.pantryKey || '').toLowerCase();
    const hasMatch = normalizedPantry.some(
      (p) => ingName.includes(p) || p.includes(ingName) || (ingKey && (ingKey.includes(p) || p.includes(ingKey)))
    );
    if (hasMatch) {
      matchedIngredients.push(ing.name);
    } else {
      missingIngredients.push(ing.name);
    }
  }

  const totalCount = recipe.ingredients.length;
  const matchedCount = matchedIngredients.length;
  const matchPercent = totalCount > 0 ? Math.round((matchedCount / totalCount) * 100) : 0;

  return {
    matchedCount,
    totalCount,
    matchPercent,
    missingIngredients,
    matchedIngredients,
  };
}

export function aggregateIngredientsForGrocery(
  entries: Array<{ recipe: Recipe; servingsMultiplier: number }>,
  excludePantry: string[] = []
): Array<Omit<GroceryItem, 'id' | 'userId'>> {
  const normalizedPantry = excludePantry.map((p) => p.trim().toLowerCase()).filter(Boolean);
  const map = new Map<string, Omit<GroceryItem, 'id' | 'userId'>>();

  for (const { recipe, servingsMultiplier } of entries) {
    for (const ing of recipe.ingredients) {
      const ingNameLower = ing.name.toLowerCase();
      const ingKeyLower = (ing.pantryKey || '').toLowerCase();
      const inPantry = normalizedPantry.some(
        (p) =>
          ingNameLower.includes(p) ||
          p.includes(ingNameLower) ||
          (ingKeyLower && (ingKeyLower.includes(p) || p.includes(ingKeyLower)))
      );
      if (inPantry) continue;

      const key = `${ing.name.trim().toLowerCase()}__${ing.unit.trim().toLowerCase()}`;
      const scaledQty = Math.round(ing.quantity * servingsMultiplier * 100) / 100;
      const existing = map.get(key);
      if (existing) {
        existing.quantity = Math.round((existing.quantity + scaledQty) * 100) / 100;
        if (!existing.recipeSource.includes(recipe.title)) {
          const combined = `${existing.recipeSource}, ${recipe.title}`;
          existing.recipeSource = combined.slice(0, 118);
        }
      } else {
        const { aisle } = categorizeIngredientByAisle(ing.name, ing.category as GroceryCategory);
        map.set(key, {
          name: ing.name.slice(0, 98),
          quantity: Math.max(0.25, scaledQty),
          unit: ing.unit.slice(0, 30),
          category: aisle,
          checked: false,
          recipeSource: recipe.title.slice(0, 118),
        });
      }
    }
  }

  return Array.from(map.values());
}

export function formatQuantity(qty: number): string {
  if (Number.isInteger(qty)) return String(qty);
  const rounded = Math.round(qty * 4) / 4;
  if (Math.abs(rounded - 0.25) < 0.01) return '1/4';
  if (Math.abs(rounded - 0.5) < 0.01) return '1/2';
  if (Math.abs(rounded - 0.75) < 0.01) return '3/4';
  if (Math.abs(rounded - 1.5) < 0.01) return '1 1/2';
  return Number(qty.toFixed(1)).toString();
}
