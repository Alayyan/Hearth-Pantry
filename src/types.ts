export type DietaryTag =
  | 'Vegetarian'
  | 'Vegan'
  | 'Gluten-Free'
  | 'Dairy-Free'
  | 'Low-Carb'
  | 'High-Protein'
  | 'Nut-Free'
  | 'Heart-Healthy';

export type GroceryCategory =
  | 'Produce'
  | 'Bakery & Bread'
  | 'Proteins'
  | 'Dairy & Eggs'
  | 'Pantry & Grains'
  | 'Oils, Sauces & Condiments'
  | 'Herbs & Spices'
  | 'Frozen & Beverages'
  | 'Other';

export type MealCourse = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack' | 'Soup & Stew';
export type MealSlotType = 'Breakfast' | 'Lunch' | 'Dinner';
export type NutritionMealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack';

export interface IngredientItem {
  name: string;
  quantity: number;
  unit: string;
  category: GroceryCategory;
  pantryKey?: string;
}

export interface RecipeStep {
  instruction: string;
  timerMinutes?: number;
  timerLabel?: string;
}

export interface NutritionFacts {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodium: number;
  sugar: number;
}

export interface Recipe {
  id: string;
  title: string;
  summary: string;
  cuisine: string;
  course: MealCourse;
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  dietaryTags: DietaryTag[];
  ingredients: IngredientItem[];
  steps: RecipeStep[];
  nutrition: NutritionFacts;
  imageUrl?: string;
  botanicalAccent?: 'sage' | 'ochre' | 'slate' | 'olive' | 'plum' | 'wheat';
  authorId?: string;
  authorName?: string;
  visibility?: 'public' | 'private';
  isUserCreated?: boolean;
  commonsSource?: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  favoriteRecipeIds: string[];
  pantryIngredients: string[];
  dietaryPreferences: DietaryTag[];
  calorieGoal: number;
  proteinGoal: number;
  carbsGoal: number;
  fatGoal: number;
  fiberGoal: number;
  largeTextMode: boolean;
  dailyReminderEnabled: boolean;
  dailyReminderTime: string; // HH:MM (24-hour)
}

export interface GroceryItem {
  id: string;
  userId: string;
  name: string;
  quantity: number;
  unit: string;
  category: GroceryCategory;
  checked: boolean;
  recipeSource: string;
}

export interface NutritionLog {
  id: string;
  userId: string;
  date: string; // YYYY-MM-DD
  mealType: NutritionMealType;
  recipeId: string;
  title: string;
  servings: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sodium: number;
}

export interface RecipeCollection {
  id: string;
  userId: string;
  name: string;
  description: string;
  recipeIds: string[];
  createdAtMs?: number;
}

export interface PersonalRecipeRating {
  recipeId: string;
  userId: string;
  rating: number;
  cooked: boolean;
  note: string;
  updatedAtMs?: number;
}

export interface FamilyMemberRating {
  userId: string;
  displayName: string;
  rating: number;
  cooked: boolean;
  note: string;
  updatedAtIso: string;
}

export interface MealPlanSlotEntry {
  recipeId: string;
  recipeTitle: string;
  servings: number;
  addedBy: string;
  calories: number;
}

export interface FamilyNote {
  id: string;
  authorName: string;
  text: string;
  createdAtIso: string;
}

export interface MealCircle {
  id: string;
  ownerId: string;
  ownerName: string;
  name: string;
  inviteCode: string;
  inviteOpen: boolean;
  memberIds: string[];
}

export interface CircleMember {
  uid: string;
  circleId: string;
  displayName: string;
  role: 'owner' | 'member';
}

export interface WeeklyMealPlan {
  circleId: string;
  weekStart: string;
  slots: Record<string, MealPlanSlotEntry>; // e.g. "mon_Dinner"
  notes: FamilyNote[];
  updatedBy: string;
}

export interface KitchenTimer {
  id: string;
  label: string;
  totalSeconds: number;
  remainingSeconds: number;
  running: boolean;
  completed: boolean;
}

export type ActiveTab = 'recipes' | 'pantry' | 'plan' | 'groceries' | 'nutrition' | 'family';

export const BLUEPRINT_LIMITS = {
  DISPLAY_NAME_MAX: 80,
  RECIPE_TITLE_MAX: 120,
  RECIPE_SUMMARY_MAX: 400,
  CUISINE_MAX: 40,
  GROCERY_NAME_MAX: 100,
  GROCERY_UNIT_MAX: 32,
  RECIPE_SOURCE_MAX: 120,
  CIRCLE_NAME_MAX: 80,
  MAX_FAVORITES: 100,
  MAX_PANTRY: 80,
  MAX_DIETARY: 20,
  MAX_CIRCLE_MEMBERS: 12,
  MAX_PLAN_NOTES: 25,
  MAX_PLAN_SLOTS: 21,
  COLLECTION_NAME_MAX: 60,
  COLLECTION_DESC_MAX: 160,
  MAX_COLLECTION_RECIPES: 100,
  MAX_COLLECTIONS: 40,
  RATING_NOTE_MAX: 200,
} as const;
