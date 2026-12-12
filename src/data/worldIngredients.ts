import type { GroceryCategory, MealCourse, Recipe } from '../types';

export interface WorldIngredientSpec {
  id: string;
  name: string;
  unit: string;
  qty: number;
  category: GroceryCategory;
  pantryKey: string;
  // Nutrition contribution per serving
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodium: number;
  sugar: number;
  vegan: boolean;
  vegetarian: boolean;
  glutenFree: boolean;
  dairyFree: boolean;
  nutFree: boolean;
}

export interface DishBlueprint {
  slug: string;
  name: string;
  course: MealCourse;
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  styleGroup: 'stew' | 'curry' | 'skillet' | 'grain' | 'noodle' | 'salad' | 'roast' | 'soup' | 'breakfast';
  baseIngredients: string[]; // WorldIngredientSpec ids
  aromaticsLabel: string;
  methodSummary: string;
  steps: Array<{ instruction: string; timerMinutes?: number; timerLabel?: string }>;
  compatibleProteins: string[]; // 5 compatible primary hero ids
  compatibleProduce: string[]; // 4 compatible seasonal veg/finish ids (5 * 4 = 20 variations!)
}

export interface CulturePack {
  slug: string;
  cuisine: string;
  region: string;
  accent: NonNullable<Recipe['botanicalAccent']>;
  commonsSource?: string;
  dishes: DishBlueprint[]; // exactly 10 authentic dishes per culture
}

const I = (
  id: string,
  name: string,
  qty: number,
  unit: string,
  category: GroceryCategory,
  pantryKey: string,
  protein: number,
  carbs: number,
  fat: number,
  fiber: number,
  sodium: number,
  sugar: number,
  flags: { v?: boolean; vg?: boolean; gf?: boolean; df?: boolean; nf?: boolean } = {}
): WorldIngredientSpec => ({
  id,
  name,
  qty,
  unit,
  category,
  pantryKey,
  protein,
  carbs,
  fat,
  fiber,
  sodium,
  sugar,
  vegan: flags.vg ?? true,
  vegetarian: flags.v ?? true,
  glutenFree: flags.gf ?? true,
  dairyFree: flags.df ?? true,
  nutFree: flags.nf ?? true,
});

export const WORLD_INGREDIENTS: Record<string, WorldIngredientSpec> = {
  // Legumes & Plant Proteins
  chickpeas: I('chickpeas', 'Cooked Chickpeas', 2, 'cups', 'Pantry & Grains', 'Chickpeas', 9, 26, 2.5, 7.5, 45, 4),
  redLentils: I('redLentils', 'Red Split Lentils', 1.25, 'cups', 'Pantry & Grains', 'Lentils', 12, 27, 0.8, 7, 15, 1),
  greenLentils: I('greenLentils', 'French Green Lentils', 1.25, 'cups', 'Pantry & Grains', 'Lentils', 13, 25, 0.8, 9, 15, 1),
  blackLentils: I('blackLentils', 'Beluga Black Lentils', 1.25, 'cups', 'Pantry & Grains', 'Lentils', 13, 24, 0.9, 8.5, 15, 1),
  mungBeans: I('mungBeans', 'Yellow Split Mung Beans', 1.25, 'cups', 'Pantry & Grains', 'Lentils', 12, 26, 0.7, 7.5, 15, 2),
  blackBeans: I('blackBeans', 'Cooked Black Beans', 2, 'cups', 'Pantry & Grains', 'Black Beans', 10, 26, 0.8, 9, 30, 1),
  kidneyBeans: I('kidneyBeans', 'Red Kidney Beans', 2, 'cups', 'Pantry & Grains', 'Black Beans', 10, 25, 0.7, 8, 35, 1),
  cannellini: I('cannellini', 'Cannellini White Beans', 2, 'cups', 'Pantry & Grains', 'White Beans', 10, 24, 0.6, 7, 35, 1),
  blackEyedPeas: I('blackEyedPeas', 'Black-Eyed Peas', 2, 'cups', 'Pantry & Grains', 'Chickpeas', 9.5, 24, 0.8, 7, 25, 2),
  pigeonPeas: I('pigeonPeas', 'Pigeon Peas (Toor Dal)', 1.5, 'cups', 'Pantry & Grains', 'Lentils', 11, 27, 0.9, 7, 20, 1),
  favaBeans: I('favaBeans', 'Tender Fava Beans', 2, 'cups', 'Pantry & Grains', 'White Beans', 10, 21, 0.6, 7, 25, 2),
  butterBeans: I('butterBeans', 'Giant Butter Beans', 2, 'cups', 'Pantry & Grains', 'White Beans', 9.5, 25, 0.6, 7.5, 35, 2),
  firmTofu: I('firmTofu', 'Pressed Firm Tofu', 14, 'oz', 'Proteins', 'Tofu', 14, 3, 7, 1.5, 20, 0.5),
  silkenTofu: I('silkenTofu', 'Silken Tofu Cubes', 14, 'oz', 'Proteins', 'Tofu', 10, 3, 4.5, 0.5, 25, 0.5),
  tempeh: I('tempeh', 'Organic Fermented Tempeh', 8, 'oz', 'Proteins', 'Tofu', 16, 7, 8, 5, 15, 0),
  edamame: I('edamame', 'Shelled Edamame', 1.5, 'cups', 'Proteins', 'Edamame', 12, 9, 5, 5, 10, 2),
  seitan: I('seitan', 'Herb-Simmered Seitan', 8, 'oz', 'Proteins', 'Tofu', 21, 6, 1.5, 1, 180, 1, { gf: false }),
  jackfruit: I('jackfruit', 'Young Green Jackfruit', 2, 'cups', 'Produce', 'Jackfruit', 3, 18, 0.5, 5, 25, 3),
  paneer: I('paneer', 'Fresh Farm Paneer', 8, 'oz', 'Dairy & Eggs', 'Paneer', 14, 2, 12, 0, 110, 1, { vg: false, df: false }),
  halloumi: I('halloumi', 'Seared Halloumi Cheese', 7, 'oz', 'Dairy & Eggs', 'Paneer', 13, 2, 13, 0, 240, 1, { vg: false, df: false }),
  feta: I('feta', 'Sheep Milk Feta', 4, 'oz', 'Dairy & Eggs', 'Feta', 6, 1.5, 7, 0, 220, 1, { vg: false, df: false }),
  eggs: I('eggs', 'Pasture-Raised Eggs', 4, 'whole', 'Dairy & Eggs', 'Eggs', 9, 1, 7, 0, 95, 0.5, { vg: false }),
  greekYogurt: I('greekYogurt', 'Strained Greek Yogurt', 1, 'cup', 'Dairy & Eggs', 'Greek Yogurt', 8, 3, 2, 0, 40, 2.5, { vg: false, df: false }),
  walnuts: I('walnuts', 'Toasted Walnuts', 0.75, 'cup', 'Pantry & Grains', 'Walnuts', 5, 4, 16, 2, 2, 1, { nf: false }),
  cashews: I('cashews', 'Soaked Raw Cashews', 0.75, 'cup', 'Pantry & Grains', 'Cashews', 5, 9, 13, 1, 5, 1.5, { nf: false }),
  peanuts: I('peanuts', 'Roasted Unsalted Peanuts', 0.75, 'cup', 'Pantry & Grains', 'Peanuts', 8, 5, 14, 2.5, 5, 1, { nf: false }),
  almonds: I('almonds', 'Slivered Almonds', 0.5, 'cup', 'Pantry & Grains', 'Almonds', 5, 4, 11, 2.5, 2, 1, { nf: false }),
  pumpkinSeeds: I('pumpkinSeeds', 'Toasted Pepitas', 0.5, 'cup', 'Pantry & Grains', 'Pumpkin Seeds', 7, 3, 10, 2, 5, 0.5),
  hempSeeds: I('hempSeeds', 'Hulled Hemp Hearts', 4, 'tbsp', 'Pantry & Grains', 'Chia Seeds', 6, 1, 8, 1, 2, 0.5),

  // Produce & Mushrooms
  spinach: I('spinach', 'Baby Spinach', 4, 'cups', 'Produce', 'Spinach', 2, 2.5, 0.2, 1.8, 30, 0.3),
  kale: I('kale', 'Tuscan Lacinato Kale', 4, 'cups', 'Produce', 'Kale', 2.5, 5, 0.4, 2.5, 25, 1),
  collards: I('collards', 'Shredded Collard Greens', 4, 'cups', 'Produce', 'Kale', 2.5, 4.5, 0.3, 3, 20, 0.5),
  bokChoy: I('bokChoy', 'Baby Bok Choy', 4, 'heads', 'Produce', 'Spinach', 1.8, 2.5, 0.2, 1.5, 35, 1),
  swissChard: I('swissChard', 'Rainbow Swiss Chard', 1, 'bunch', 'Produce', 'Spinach', 2, 3.5, 0.2, 2, 65, 1),
  sweetPotato: I('sweetPotato', 'Cubed Sweet Potato', 2, 'medium', 'Produce', 'Sweet Potato', 2, 22, 0.2, 3.5, 35, 5),
  butternut: I('butternut', 'Diced Butternut Squash', 3, 'cups', 'Produce', 'Sweet Potato', 1.5, 16, 0.2, 3, 10, 3),
  kabocha: I('kabocha', 'Kabocha Pumpkin Cubes', 3, 'cups', 'Produce', 'Sweet Potato', 1.8, 14, 0.2, 3, 10, 3),
  cauliflower: I('cauliflower', 'Cauliflower Florets', 4, 'cups', 'Produce', 'Broccoli', 2.5, 6, 0.3, 2.8, 25, 2),
  broccoli: I('broccoli', 'Broccoli Florets', 4, 'cups', 'Produce', 'Broccoli', 3, 6.5, 0.4, 3, 30, 1.5),
  eggplant: I('eggplant', 'Roasted Eggplant Cubes', 2, 'medium', 'Produce', 'Eggplant', 1.5, 8, 0.2, 4, 5, 3),
  zucchini: I('zucchini', 'Sliced Zucchini', 2, 'medium', 'Produce', 'Zucchini', 1.5, 4.5, 0.3, 1.5, 10, 2.5),
  shiitake: I('shiitake', 'Sliced Shiitake Mushrooms', 8, 'oz', 'Produce', 'Mushrooms', 3.5, 7, 0.4, 2.5, 15, 1),
  cremini: I('cremini', 'Cremini Mushrooms', 10, 'oz', 'Produce', 'Mushrooms', 3.5, 4, 0.3, 1.5, 10, 1),
  kingOyster: I('kingOyster', 'King Oyster Mushrooms', 8, 'oz', 'Produce', 'Mushrooms', 3.5, 6, 0.4, 2.5, 15, 1),
  bellPepper: I('bellPepper', 'Sweet Bell Peppers', 2, 'medium', 'Produce', 'Bell Pepper', 1.2, 7, 0.3, 2.2, 5, 4),
  tomatoes: I('tomatoes', 'Vine-Ripened Tomatoes', 3, 'medium', 'Produce', 'Tomatoes', 1.2, 6, 0.3, 2, 10, 3.5),
  crushedTomato: I('crushedTomato', 'Crushed Fire-Roasted Tomatoes', 2, 'cups', 'Pantry & Grains', 'Tomatoes', 2, 10, 0.4, 3, 95, 5),
  carrots: I('carrots', 'Sweet Garden Carrots', 3, 'medium', 'Produce', 'Carrots', 1, 9, 0.2, 2.8, 45, 4.5),
  greenBeans: I('greenBeans', 'Trimmed Green Beans', 12, 'oz', 'Produce', 'Green Beans', 2, 7, 0.2, 3.2, 10, 2.5),
  peas: I('peas', 'Sweet Green Peas', 1.5, 'cups', 'Produce', 'Peas', 4.5, 12, 0.3, 4.2, 15, 4.5),
  cabbage: I('cabbage', 'Shredded Green Cabbage', 4, 'cups', 'Produce', 'Cabbage', 1.5, 6, 0.2, 2.5, 15, 3),
  okra: I('okra', 'Fresh Cut Okra Pods', 12, 'oz', 'Produce', 'Green Beans', 2, 7, 0.2, 3.2, 10, 1.5),
  plantain: I('plantain', 'Ripe Sweet Plantain', 2, 'medium', 'Produce', 'Sweet Potato', 1.5, 28, 0.4, 2.5, 10, 12),
  avocado: I('avocado', 'Ripe Hass Avocado', 1, 'whole', 'Produce', 'Avocado', 1.5, 4, 10, 4.5, 5, 0.5),
  cucumber: I('cucumber', 'Persian Cucumbers', 3, 'medium', 'Produce', 'Cucumber', 0.8, 3.5, 0.1, 1, 5, 1.5),
  corn: I('corn', 'Sweet Corn Kernels', 2, 'cups', 'Produce', 'Corn', 3, 18, 1, 2.5, 15, 4),
  potatoes: I('potatoes', 'Yukon Gold Potatoes', 1.5, 'lb', 'Produce', 'Potatoes', 3, 26, 0.2, 3, 15, 1.5),
  beets: I('beets', 'Roasted Red Beets', 3, 'medium', 'Produce', 'Carrots', 1.8, 10, 0.2, 3, 60, 6),
  daikon: I('daikon', 'Sliced Daikon Radish', 2, 'cups', 'Produce', 'Carrots', 0.8, 4, 0.1, 2, 20, 2),
  asparagus: I('asparagus', 'Fresh Asparagus Spears', 1, 'bunch', 'Produce', 'Asparagus', 2.5, 4, 0.2, 2.2, 10, 1.5),
  artichoke: I('artichoke', 'Quartered Artichoke Hearts', 1.5, 'cups', 'Pantry & Grains', 'Artichoke', 2.5, 8, 0.2, 4.5, 95, 1),
  mango: I('mango', 'Ripe Mango Cubes', 1.5, 'cups', 'Produce', 'Mango', 0.8, 15, 0.3, 2, 5, 13),
  berries: I('berries', 'Wild Blueberries', 1.5, 'cups', 'Produce', 'Blueberries', 0.8, 12, 0.3, 2.5, 2, 8),
  pomegranate: I('pomegranate', 'Pomegranate Arils', 0.75, 'cup', 'Produce', 'Berries', 0.8, 9, 0.4, 2, 2, 6),
  lemon: I('lemon', 'Fresh Lemon', 1, 'whole', 'Produce', 'Lemon', 0.3, 2, 0.1, 0.5, 2, 0.5),
  lime: I('lime', 'Fresh Lime', 2, 'whole', 'Produce', 'Lemon', 0.3, 2, 0.1, 0.5, 2, 0.5),

  // Whole Grains & Noodles
  basmatiRice: I('basmatiRice', 'Aged Brown Basmati Rice', 1.5, 'cups', 'Pantry & Grains', 'Rice', 4.5, 34, 1.5, 3, 5, 0.5),
  jasmineRice: I('jasmineRice', 'Steamed Jasmine Rice', 1.5, 'cups', 'Pantry & Grains', 'Rice', 3.5, 36, 0.5, 1.5, 5, 0.5),
  quinoa: I('quinoa', 'Tri-Color Quinoa', 1.5, 'cups', 'Pantry & Grains', 'Quinoa', 6.5, 29, 2.5, 4, 10, 1),
  millet: I('millet', 'Toasted Golden Millet', 1.5, 'cups', 'Pantry & Grains', 'Quinoa', 5, 32, 1.8, 3.5, 5, 0.5),
  farro: I('farro', 'Whole-Grain Farro', 1.5, 'cups', 'Pantry & Grains', 'Farro', 7, 34, 1.2, 5, 10, 1, { gf: false }),
  bulgur: I('bulgur', 'Coarse Whole Bulgur Wheat', 1.5, 'cups', 'Pantry & Grains', 'Quinoa', 5.5, 32, 0.8, 6.5, 10, 0.5, { gf: false }),
  couscous: I('couscous', 'Whole-Wheat Couscous', 1.5, 'cups', 'Pantry & Grains', 'Quinoa', 5.5, 33, 0.8, 3.5, 10, 0.5, { gf: false }),
  oats: I('oats', 'Rolled Whole Oats', 1.5, 'cups', 'Pantry & Grains', 'Oats', 6, 28, 3, 4.5, 5, 1),
  sobaNoodles: I('sobaNoodles', '100% Buckwheat Soba Noodles', 8, 'oz', 'Pantry & Grains', 'Noodles', 8, 36, 0.8, 3.5, 95, 1),
  riceNoodles: I('riceNoodles', 'Flat Brown Rice Noodles', 8, 'oz', 'Pantry & Grains', 'Noodles', 4, 38, 1, 2.5, 25, 0.5),
  sweetPotatoNoodles: I('sweetPotatoNoodles', 'Korean Sweet Potato Glass Noodles', 8, 'oz', 'Pantry & Grains', 'Noodles', 0.5, 36, 0.2, 2, 20, 0.5),
  polenta: I('polenta', 'Stone-Ground Cornmeal Polenta', 1.5, 'cups', 'Pantry & Grains', 'Oats', 4, 32, 1.2, 3, 10, 0.5),
  teff: I('teff', 'Whole-Grain Ethiopian Teff', 1, 'cup', 'Pantry & Grains', 'Quinoa', 6.5, 32, 1.2, 4, 10, 0.5),

  // Aromatics, Fats, Liquids & Cultural Seasonings
  oliveOil: I('oliveOil', 'Extra Virgin Olive Oil', 2, 'tbsp', 'Pantry & Grains', 'Olive Oil', 0, 0, 7, 0, 0, 0),
  sesameOil: I('sesameOil', 'Toasted Sesame Oil', 1.5, 'tbsp', 'Pantry & Grains', 'Olive Oil', 0, 0, 5.5, 0, 0, 0),
  coconutMilk: I('coconutMilk', 'Light Coconut Milk', 1.5, 'cups', 'Pantry & Grains', 'Coconut Milk', 1.5, 3, 8, 0.5, 20, 1.5),
  vegBroth: I('vegBroth', 'Low-Sodium Vegetable Broth', 3, 'cups', 'Pantry & Grains', 'Broth', 1, 2, 0.2, 0, 110, 1),
  tahini: I('tahini', 'Stone-Ground Sesame Tahini', 3, 'tbsp', 'Pantry & Grains', 'Tahini', 3, 3, 8, 1.5, 15, 0),
  miso: I('miso', 'Fermented White Miso Paste', 2, 'tbsp', 'Pantry & Grains', 'Miso', 1.5, 3, 0.8, 0.8, 220, 1),
  tamari: I('tamari', 'Reduced-Sodium Tamari', 2, 'tbsp', 'Pantry & Grains', 'Soy Sauce', 1.5, 1, 0, 0, 240, 0),
  garlicGinger: I('garlicGinger', 'Fresh Garlic & Ginger', 4, 'cloves', 'Produce', 'Garlic', 0.5, 2.5, 0.1, 0.4, 5, 0.3),
  onionGarlic: I('onionGarlic', 'Yellow Onion & Garlic', 1, 'medium', 'Produce', 'Garlic', 0.8, 5, 0.1, 1, 5, 2),
  scallions: I('scallions', 'Sliced Scallions & Cilantro', 0.5, 'cup', 'Herbs & Spices', 'Parsley', 0.4, 1.5, 0.1, 0.6, 5, 0.3),
  freshHerbs: I('freshHerbs', 'Fresh Garden Herbs (Parsley, Dill & Mint)', 1, 'cup', 'Herbs & Spices', 'Parsley', 0.6, 1.5, 0.1, 0.8, 10, 0.2),
  indianSpices: I('indianSpices', 'Cumin, Coriander, Turmeric & Garam Masala', 2, 'tbsp', 'Herbs & Spices', 'Turmeric', 0.6, 2, 0.5, 1, 15, 0.2),
  southIndianTempering: I('southIndianTempering', 'Mustard Seeds, Curry Leaves & Tamarind', 2, 'tbsp', 'Herbs & Spices', 'Turmeric', 0.5, 2, 0.5, 0.8, 15, 0.5),
  berbere: I('berbere', 'Ethiopian Berbere Spice Blend', 2, 'tbsp', 'Herbs & Spices', 'Paprika', 0.6, 2.5, 0.5, 1.2, 20, 0.5),
  rasElHanout: I('rasElHanout', 'Moroccan Ras el Hanout & Preserved Lemon', 2, 'tbsp', 'Herbs & Spices', 'Cinnamon', 0.5, 2, 0.4, 0.8, 65, 0.4),
  thaiPaste: I('thaiPaste', 'Lemongrass, Galangal & Thai Curry Aromatics', 2, 'tbsp', 'Herbs & Spices', 'Garlic', 0.5, 2.5, 0.5, 0.8, 85, 0.5),
  koreanAromatics: I('koreanAromatics', 'Gochugaru, Garlic & Fermented Doenjang', 2, 'tbsp', 'Herbs & Spices', 'Paprika', 1.2, 3, 0.6, 1, 190, 1),
  mexicanSpices: I('mexicanSpices', 'Cumin, Oregano, Smoked Chile & Lime', 2, 'tbsp', 'Herbs & Spices', 'Paprika', 0.5, 2, 0.4, 1, 15, 0.4),
  levantineSpices: I('levantineSpices', 'Za’atar, Sumac, Cumin & Lemon', 2, 'tbsp', 'Herbs & Spices', 'Cinnamon', 0.5, 2, 0.4, 0.8, 25, 0.3),
  sichuanSpices: I('sichuanSpices', 'Sichuan Peppercorn, Five-Spice & Star Anise', 1.5, 'tbsp', 'Herbs & Spices', 'Garlic', 0.4, 1.8, 0.4, 0.8, 15, 0.2),
  persianSpices: I('persianSpices', 'Saffron, Dried Lime (Limoo Amani) & Turmeric', 1.5, 'tbsp', 'Herbs & Spices', 'Turmeric', 0.4, 2, 0.3, 0.8, 15, 0.4),
  georgianSpices: I('georgianSpices', 'Khmeli Suneli, Blue Fenugreek & Coriander', 2, 'tbsp', 'Herbs & Spices', 'Paprika', 0.5, 2, 0.4, 0.9, 15, 0.3),
  caribbeanSpices: I('caribbeanSpices', 'Allspice, Thyme, Scallion & Scotch Bonnet', 2, 'tbsp', 'Herbs & Spices', 'Paprika', 0.5, 2, 0.3, 0.8, 15, 0.4),
  westAfricanSpices: I('westAfricanSpices', 'Ginger, Smoked Paprika, Thyme & Bay Leaf', 2, 'tbsp', 'Herbs & Spices', 'Paprika', 0.5, 2, 0.4, 0.9, 20, 0.4),
  medHerbs: I('medHerbs', 'Greek Oregano, Rosemary & Lemon Zest', 2, 'tbsp', 'Herbs & Spices', 'Rosemary', 0.4, 1.5, 0.2, 0.8, 10, 0.2),
  vietnameseHerbs: I('vietnameseHerbs', 'Thai Basil, Mint, Lemongrass & Star Anise', 1, 'cup', 'Herbs & Spices', 'Basil', 0.5, 2, 0.2, 0.8, 10, 0.3),
  andeanSpices: I('andeanSpices', 'Ají Amarillo, Cumin, Cilantro & Lime', 2, 'tbsp', 'Herbs & Spices', 'Paprika', 0.5, 2, 0.4, 0.8, 20, 0.5),
  indonesianSpices: I('indonesianSpices', 'Turmeric, Candlenut-Style Ginger, Kaffir Lime & Lemongrass', 2, 'tbsp', 'Herbs & Spices', 'Turmeric', 0.5, 2.2, 0.5, 0.8, 25, 0.5),
  spanishSpices: I('spanishSpices', 'Smoked Pimentón de la Vera, Saffron & Sherry Vinegar', 1.5, 'tbsp', 'Herbs & Spices', 'Paprika', 0.4, 1.8, 0.4, 0.8, 15, 0.3),
  nordicHerbs: I('nordicHerbs', 'Fresh Dill, Caraway, Mustard Seed & Apple Cider Vinegar', 2, 'tbsp', 'Herbs & Spices', 'Dill', 0.5, 1.8, 0.4, 0.8, 15, 0.4),
  cinnamonMaple: I('cinnamonMaple', 'Ceylon Cinnamon, Cardamom & Pure Maple', 1.5, 'tbsp', 'Herbs & Spices', 'Cinnamon', 0.2, 5, 0.1, 0.5, 5, 4),

  // Additional Open-Commons Plant Proteins & Legumes
  adzukiBeans: I('adzukiBeans', 'Cooked Adzuki Beans', 2, 'cups', 'Pantry & Grains', 'Black Beans', 11, 28, 0.4, 8.5, 20, 2),
  navyBeans: I('navyBeans', 'Tender Navy White Beans', 2, 'cups', 'Pantry & Grains', 'White Beans', 10, 25, 0.6, 9.5, 30, 1),
  yellowSplitPeas: I('yellowSplitPeas', 'Yellow Split Peas', 1.25, 'cups', 'Pantry & Grains', 'Lentils', 12, 26, 0.6, 8, 15, 1.5),
  greenSplitPeas: I('greenSplitPeas', 'Green Split Peas', 1.25, 'cups', 'Pantry & Grains', 'Lentils', 12, 25, 0.6, 8.5, 15, 1.5),
  brownLentils: I('brownLentils', 'Whole Brown Lentils', 1.25, 'cups', 'Pantry & Grains', 'Lentils', 12.5, 25, 0.7, 8, 15, 1),
  pintoBeans: I('pintoBeans', 'Cooked Pinto Beans', 2, 'cups', 'Pantry & Grains', 'Black Beans', 10, 26, 0.8, 8, 30, 1),
  lupiniBeans: I('lupiniBeans', 'Tender Lupini Beans', 1.5, 'cups', 'Pantry & Grains', 'Chickpeas', 15, 12, 2.5, 6, 85, 1),
  soyaChunks: I('soyaChunks', 'Braised Textured Soy Chunks', 2, 'cups', 'Proteins', 'Tofu', 18, 9, 1, 4.5, 25, 1),
  chickpeaTofu: I('chickpeaTofu', 'Burmese Chickpea Tofu', 12, 'oz', 'Proteins', 'Chickpeas', 11, 20, 2.5, 5, 35, 1),

  // Additional Seasonal Produce & Heritage Roots
  fennel: I('fennel', 'Sliced Fresh Fennel Bulb', 2, 'bulbs', 'Produce', 'Celery', 1.2, 6, 0.2, 3, 40, 2.5),
  leeks: I('leeks', 'Tender Sliced Leeks', 3, 'medium', 'Produce', 'Garlic', 1.2, 8, 0.2, 1.8, 20, 2.5),
  parsnips: I('parsnips', 'Diced Sweet Parsnips', 3, 'medium', 'Produce', 'Carrots', 1.2, 14, 0.3, 4, 15, 4),
  turnips: I('turnips', 'Cubed Tender Turnips', 3, 'medium', 'Produce', 'Carrots', 1, 6, 0.1, 2.2, 40, 3),
  chayote: I('chayote', 'Diced Chayote Squash', 2, 'medium', 'Produce', 'Zucchini', 0.9, 5, 0.2, 2, 10, 2),
  lotusRoot: I('lotusRoot', 'Crisp Sliced Lotus Root', 10, 'oz', 'Produce', 'Carrots', 1.8, 12, 0.1, 3.5, 30, 1),
  taro: I('taro', 'Cubed Taro Root', 1.5, 'lb', 'Produce', 'Sweet Potato', 1.5, 24, 0.2, 4, 15, 1),
  yuca: I('yuca', 'Steamed Yuca (Cassava)', 1.5, 'lb', 'Produce', 'Potatoes', 1.4, 28, 0.3, 2, 15, 1.5),
  snapPeas: I('snapPeas', 'Crisp Sugar Snap Peas', 12, 'oz', 'Produce', 'Peas', 2.5, 6, 0.2, 2.5, 10, 3),
  napaCabbage: I('napaCabbage', 'Shredded Napa Cabbage', 4, 'cups', 'Produce', 'Cabbage', 1.5, 3.5, 0.2, 1.8, 15, 1.5),
  celeriac: I('celeriac', 'Diced Celery Root (Celeriac)', 1, 'medium', 'Produce', 'Carrots', 1.5, 8, 0.3, 2.5, 65, 1.5),
  driedApricots: I('driedApricots', 'Unsulfured Dried Apricots', 0.75, 'cup', 'Pantry & Grains', 'Berries', 1.2, 16, 0.2, 2.5, 5, 10),
  greenApples: I('greenApples', 'Tart Orchard Apples', 2, 'medium', 'Produce', 'Apples', 0.5, 12, 0.2, 2.5, 2, 8),

  // Additional Heritage Whole Grains & Noodles
  pearlBarley: I('pearlBarley', 'Whole Pearl Barley', 1.5, 'cups', 'Pantry & Grains', 'Oats', 5, 34, 1, 6, 10, 0.5, { gf: false }),
  freekeh: I('freekeh', 'Roasted Green Freekeh', 1.5, 'cups', 'Pantry & Grains', 'Farro', 7, 32, 1.2, 7, 10, 0.5, { gf: false }),
  kasha: I('kasha', 'Toasted Buckwheat Kasha', 1.5, 'cups', 'Pantry & Grains', 'Quinoa', 6, 30, 1.5, 4.5, 5, 0.5),
  sorghum: I('sorghum', 'Whole-Grain Sorghum', 1.5, 'cups', 'Pantry & Grains', 'Quinoa', 5.5, 34, 1.6, 4, 5, 1),
  brownRice: I('brownRice', 'Short-Grain Brown Rice', 1.5, 'cups', 'Pantry & Grains', 'Rice', 4.5, 34, 1.4, 3, 5, 0.5),
  riceVermicelli: I('riceVermicelli', 'Thin Rice Vermicelli', 8, 'oz', 'Pantry & Grains', 'Noodles', 3.5, 36, 0.5, 1.8, 20, 0.5),

  // Additional Regional Open-Commons Spice Blends & Seasonings
  sriLankanSpices: I('sriLankanSpices', 'Roasted Sri Lankan Curry Powder, Pandan & Cinnamon', 2, 'tbsp', 'Herbs & Spices', 'Turmeric', 0.5, 2.2, 0.5, 1, 15, 0.4),
  burmeseSpices: I('burmeseSpices', 'Turmeric, Toasted Chickpea Flour, Garlic & Tamarind', 2, 'tbsp', 'Herbs & Spices', 'Turmeric', 1.2, 4, 0.5, 1, 15, 0.5),
  khmerKroeung: I('khmerKroeung', 'Cambodian Lemongrass Kroeung, Galangal & Kaffir Lime', 2, 'tbsp', 'Herbs & Spices', 'Garlic', 0.5, 2.4, 0.4, 0.8, 20, 0.4),
  taiwaneseAromatics: I('taiwaneseAromatics', 'Thai Basil, Five-Spice, Ginger & Black Vinegar', 2, 'tbsp', 'Herbs & Spices', 'Basil', 0.5, 2.2, 0.3, 0.6, 45, 0.8),
  cantoneseAromatics: I('cantoneseAromatics', 'Ginger, Scallion, White Pepper & Fermented Black Bean', 2, 'tbsp', 'Herbs & Spices', 'Garlic', 0.8, 2, 0.3, 0.7, 95, 0.4),
  nepaliTimur: I('nepaliTimur', 'Himalayan Timur Pepper, Fenugreek, Cumin & Turmeric', 2, 'tbsp', 'Herbs & Spices', 'Turmeric', 0.5, 2, 0.5, 0.9, 15, 0.3),
  pakistaniSpices: I('pakistaniSpices', 'Black Cardamom, Roasted Cumin, Coriander & Kashmiri Chile', 2, 'tbsp', 'Herbs & Spices', 'Paprika', 0.6, 2.2, 0.5, 1, 15, 0.3),
  gujaratiSpices: I('gujaratiSpices', 'Mustard Seeds, Cumin, Ginger, Turmeric & Tamarind', 2, 'tbsp', 'Herbs & Spices', 'Turmeric', 0.5, 2.4, 0.5, 0.9, 15, 0.8),
  egyptianDukkah: I('egyptianDukkah', 'Egyptian Dukkah, Coriander, Cumin & Toasted Sesame', 2, 'tbsp', 'Herbs & Spices', 'Cinnamon', 1.2, 2.2, 2.2, 1.2, 20, 0.3),
  tunisianHarissa: I('tunisianHarissa', 'Rose Harissa, Caraway, Coriander & Preserved Lemon', 2, 'tbsp', 'Herbs & Spices', 'Paprika', 0.5, 2.5, 0.6, 1, 65, 0.6),
  yemeniHawaij: I('yemeniHawaij', 'Yemeni Hawaij (Turmeric, Cumin, Black Pepper & Cardamom)', 2, 'tbsp', 'Herbs & Spices', 'Turmeric', 0.5, 2, 0.4, 0.9, 15, 0.3),
  armenianHerbs: I('armenianHerbs', 'Summer Savory, Tarragon, Sumac & Pomegranate Molasses', 2, 'tbsp', 'Herbs & Spices', 'Parsley', 0.4, 3.5, 0.2, 0.7, 15, 2),
  silkRoadSpices: I('silkRoadSpices', 'Uzbek Zira Cumin, Barberry, Coriander & Fresh Dill', 2, 'tbsp', 'Herbs & Spices', 'Cinnamon', 0.5, 2.5, 0.4, 0.9, 15, 0.8),
  swahiliSpices: I('swahiliSpices', 'Swahili Pilau Masala (Cardamom, Clove, Cinnamon & Tamarind)', 2, 'tbsp', 'Herbs & Spices', 'Cinnamon', 0.5, 2.4, 0.4, 0.9, 15, 0.6),
  sahelSpices: I('sahelSpices', 'Senegalese Yassa Mustard, Lime, Thyme & Bay Leaf', 2, 'tbsp', 'Herbs & Spices', 'Paprika', 0.6, 2, 0.5, 0.8, 55, 0.4),
  capeMalaySpices: I('capeMalaySpices', 'Cape Malay Masala, Cardamom, Fennel Seed & Turmeric', 2, 'tbsp', 'Herbs & Spices', 'Turmeric', 0.5, 2.2, 0.4, 0.9, 15, 0.5),
  portugueseSpices: I('portugueseSpices', 'Portuguese Smoked Paprika, Bay Leaf, Garlic & White Wine Vinegar', 2, 'tbsp', 'Herbs & Spices', 'Paprika', 0.4, 1.8, 0.3, 0.8, 20, 0.4),
  provencalHerbs: I('provencalHerbs', 'Herbes de Provence, Thyme, Rosemary & Fennel Seed', 2, 'tbsp', 'Herbs & Spices', 'Rosemary', 0.4, 1.5, 0.2, 0.8, 10, 0.2),
  polishHerbs: I('polishHerbs', 'Marjoram, Caraway Seed, Allspice & Fresh Dill', 2, 'tbsp', 'Herbs & Spices', 'Dill', 0.4, 1.8, 0.3, 0.8, 10, 0.3),
  ukrainianHerbs: I('ukrainianHerbs', 'Fresh Dill, Bay Leaf, Black Pepper & Apple Cider Vinegar', 2, 'tbsp', 'Herbs & Spices', 'Dill', 0.4, 1.5, 0.2, 0.7, 15, 0.4),
  celticHerbs: I('celticHerbs', 'Fresh Thyme, Flat-Leaf Parsley, Sage & Whole-Grain Mustard', 2, 'tbsp', 'Herbs & Spices', 'Rosemary', 0.5, 1.8, 0.4, 0.8, 45, 0.4),
  sephardicSpices: I('sephardicSpices', 'Toasted Cumin, Saffron, Smoked Paprika, Mint & Lemon', 2, 'tbsp', 'Herbs & Spices', 'Turmeric', 0.4, 2, 0.3, 0.8, 15, 0.3),
  cubanMojo: I('cubanMojo', 'Cuban Citrus Mojo (Sour Orange, Garlic, Oregano & Cumin)', 2, 'tbsp', 'Herbs & Spices', 'Garlic', 0.4, 2.5, 0.2, 0.6, 20, 1),
  colombianHogao: I('colombianHogao', 'Colombian Hogao (Scallion, Tomato, Achiote & Cumin)', 2, 'tbsp', 'Herbs & Spices', 'Paprika', 0.5, 2.5, 0.3, 0.8, 25, 0.8),
  cajunSpices: I('cajunSpices', 'Creole Seasoning, Smoked Paprika, Thyme, Oregano & Bay Leaf', 2, 'tbsp', 'Herbs & Spices', 'Paprika', 0.5, 2, 0.3, 0.9, 55, 0.3),
};
