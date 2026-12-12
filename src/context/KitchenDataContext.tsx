import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from '../firebase';
import { categorizeIngredientByAisle } from '../data/aisleCategorizer';
import { aggregateIngredientsForGrocery, BUILTIN_RECIPES } from '../data/recipes';
import {
  BLUEPRINT_LIMITS,
  type CircleMember,
  type DietaryTag,
  type FamilyMemberRating,
  type FamilyNote,
  type GroceryCategory,
  type GroceryItem,
  type MealCircle,
  type MealPlanSlotEntry,
  type NutritionLog,
  type NutritionMealType,
  type PersonalRecipeRating,
  type Recipe,
  type RecipeCollection,
  type UserProfile,
  type WeeklyMealPlan,
} from '../types';

const LOCAL_STORAGE_KEY = 'hearth_pantry_local_v1';

export function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentWeekStartString(): string {
  const now = new Date();
  const day = now.getDay(); // 0 = Sun
  const diffToMon = (day + 6) % 7;
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - diffToMon);
  const y = mon.getFullYear();
  const m = String(mon.getMonth() + 1).padStart(2, '0');
  const d = String(mon.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getWeekDocId(weekStart: string): string {
  return `week_${weekStart.replace(/-/g, '_')}`;
}

interface LocalSnapshot {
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
  dailyReminderTime: string;
  groceryItems: GroceryItem[];
  nutritionLogs: NutritionLog[];
  recipeCollections: RecipeCollection[];
  recipeRatings: Record<string, PersonalRecipeRating>;
  personalSlots: Record<string, MealPlanSlotEntry>;
}

const DEFAULT_LOCAL: LocalSnapshot = {
  favoriteRecipeIds: ['herb-crusted-salmon-asparagus', 'tuscan-chickpea-kale-stew'],
  pantryIngredients: ['Olive Oil', 'Garlic', 'Lemon', 'Spinach', 'Tomatoes'],
  dietaryPreferences: [],
  calorieGoal: 2000,
  proteinGoal: 110,
  carbsGoal: 220,
  fatGoal: 65,
  fiberGoal: 30,
  largeTextMode: false,
  dailyReminderEnabled: true,
  dailyReminderTime: '09:00',
  groceryItems: [],
  nutritionLogs: [],
  recipeCollections: [
    {
      id: 'col_weeknight_dinners',
      userId: 'guest',
      name: 'Quick Weeknight Dinners',
      description: 'Reliable, healthy meals ready in 30 minutes or less.',
      recipeIds: ['herb-crusted-salmon-asparagus', 'tuscan-chickpea-kale-stew'],
      createdAtMs: 1,
    },
    {
      id: 'col_holiday_favorites',
      userId: 'guest',
      name: 'Holiday Favorites',
      description: 'Crowd-pleasing dishes for family gatherings and celebrations.',
      recipeIds: ['mediterranean-quinoa-harvest-bowl'],
      createdAtMs: 2,
    },
  ],
  recipeRatings: {},
  personalSlots: {
    mon_Dinner: {
      recipeId: 'herb-crusted-salmon-asparagus',
      recipeTitle: 'Pan-Seared Dill Salmon & Roasted Asparagus',
      servings: 2,
      addedBy: 'You',
      calories: 465,
    },
    tue_Lunch: {
      recipeId: 'mediterranean-quinoa-harvest-bowl',
      recipeTitle: 'Mediterranean Quinoa & Roasted Sweet Potato Bowl',
      servings: 2,
      addedBy: 'You',
      calories: 490,
    },
    wed_Dinner: {
      recipeId: 'tuscan-chickpea-kale-stew',
      recipeTitle: 'Rustic Tuscan Chickpea & Kale Stew',
      servings: 4,
      addedBy: 'You',
      calories: 340,
    },
  },
};

function readLocalSnapshot(): LocalSnapshot {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return DEFAULT_LOCAL;
    const parsed = JSON.parse(raw) as Partial<LocalSnapshot>;
    return {
      ...DEFAULT_LOCAL,
      ...parsed,
    };
  } catch {
    return DEFAULT_LOCAL;
  }
}

function writeLocalSnapshot(snapshot: LocalSnapshot) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

interface KitchenDataContextValue {
  user: User | null;
  authReady: boolean;
  syncStatus: 'local' | 'syncing' | 'synced';
  toastMessage: string | null;
  showToast: (msg: string) => void;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;

  // Profile & Preferences
  profile: UserProfile;
  toggleFavorite: (recipeId: string) => Promise<void>;
  togglePantryIngredient: (ingredient: string) => Promise<void>;
  addCustomPantryIngredient: (ingredient: string) => Promise<void>;
  clearPantryIngredients: () => Promise<void>;
  toggleDietaryPreference: (tag: DietaryTag) => Promise<void>;
  clearDietaryPreferences: () => Promise<void>;
  updateNutritionGoals: (goals: {
    calorieGoal: number;
    proteinGoal: number;
    carbsGoal: number;
    fatGoal: number;
    fiberGoal: number;
  }) => Promise<void>;
  toggleLargeTextMode: () => Promise<void>;
  updateDailyReminder: (enabled: boolean, time: string) => Promise<void>;

  // Recipes (Built-in + Community/Family Shared)
  allRecipes: Recipe[];
  sharedRecipes: Recipe[];
  createSharedRecipe: (
    recipe: Omit<Recipe, 'id' | 'authorId' | 'authorName' | 'isUserCreated'>
  ) => Promise<string | null>;
  deleteSharedRecipe: (recipeId: string) => Promise<void>;

  // Grocery List
  groceryItems: GroceryItem[];
  addGroceryItem: (item: {
    name: string;
    quantity: number;
    unit: string;
    category?: GroceryCategory;
    recipeSource: string;
  }) => Promise<GroceryCategory | null>;
  addBulkGroceryItems: (
    items: Array<{
      name: string;
      quantity: number;
      unit: string;
      category?: GroceryCategory;
      recipeSource?: string;
    }>
  ) => Promise<number>;
  generateGroceriesFromRecipes: (
    entries: Array<{ recipe: Recipe; servingsMultiplier: number }>,
    excludePantry: boolean
  ) => Promise<number>;
  toggleGroceryChecked: (itemId: string) => Promise<void>;
  setAisleChecked: (category: GroceryCategory, checked: boolean) => Promise<void>;
  updateGroceryCategory: (itemId: string, category: GroceryCategory) => Promise<void>;
  autoCategorizeAllGroceries: () => Promise<number>;
  removeGroceryItem: (itemId: string) => Promise<void>;
  clearCheckedGroceries: () => Promise<void>;

  // Nutrition Tracker
  nutritionLogs: NutritionLog[];
  logNutritionEntry: (entry: Omit<NutritionLog, 'id' | 'userId'>) => Promise<void>;
  deleteNutritionLog: (logId: string) => Promise<void>;

  // Custom Recipe Collections
  recipeCollections: RecipeCollection[];
  createRecipeCollection: (
    name: string,
    description?: string,
    initialRecipeId?: string
  ) => Promise<RecipeCollection | null>;
  updateRecipeCollection: (
    collectionId: string,
    name: string,
    description?: string
  ) => Promise<boolean>;
  deleteRecipeCollection: (collectionId: string) => Promise<void>;
  toggleRecipeInCollection: (collectionId: string, recipeId: string) => Promise<void>;
  removeRecipeFromCollection: (collectionId: string, recipeId: string) => Promise<void>;

  // 5-Star Recipe Ratings (Personal + Collaborative Family Circle)
  recipeRatings: Record<string, PersonalRecipeRating>;
  rateRecipe: (
    recipeId: string,
    rating: number,
    options?: { cooked?: boolean; note?: string }
  ) => Promise<void>;
  removeRecipeRating: (recipeId: string) => Promise<void>;
  subscribeToCircleRecipeRatings: (
    circleId: string,
    recipeId: string,
    onUpdate: (ratings: FamilyMemberRating[]) => void
  ) => () => void;

  // Meal Plan (Personal or Active Collaborative Family Circle)
  currentWeekStart: string;
  circles: MealCircle[];
  activeCircleId: string | null;
  setActiveCircleId: (id: string | null) => void;
  activeCircle: MealCircle | null;
  activeCircleMembers: CircleMember[];
  activeSlots: Record<string, MealPlanSlotEntry>;
  activeNotes: FamilyNote[];
  assignMealSlot: (slotKey: string, recipe: Recipe, servings: number) => Promise<void>;
  applyMealPlanSlots: (
    entries: Array<{ slotKey: string; recipe: Recipe; servings: number }>,
    mode: 'replace' | 'fill_empty'
  ) => Promise<number>;
  clearMealSlot: (slotKey: string) => Promise<void>;
  addFamilyNote: (text: string) => Promise<void>;
  createMealCircle: (name: string) => Promise<MealCircle | null>;
  joinMealCircleByCode: (code: string) => Promise<{ ok: boolean; message: string }>;
  leaveMealCircle: (circleId: string) => Promise<void>;
}

const KitchenDataContext = createContext<KitchenDataContextValue | null>(null);

function makeCleanId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function makeInviteCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function sanitizeRecipeDocId(recipeId: string): string {
  const cleaned = recipeId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || 'recipe';
}

export const KitchenDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'local' | 'syncing' | 'synced'>('local');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [localData, setLocalData] = useState<LocalSnapshot>(() => readLocalSnapshot());
  const [cloudProfile, setCloudProfile] = useState<UserProfile | null>(null);
  const [cloudGroceries, setCloudGroceries] = useState<GroceryItem[]>([]);
  const [cloudNutrition, setCloudNutrition] = useState<NutritionLog[]>([]);
  const [cloudCollections, setCloudCollections] = useState<RecipeCollection[]>([]);
  const [cloudRecipeRatings, setCloudRecipeRatings] = useState<
    Record<string, PersonalRecipeRating>
  >({});
  const [publicSharedRecipes, setPublicSharedRecipes] = useState<Recipe[]>([]);
  const [mySharedRecipes, setMySharedRecipes] = useState<Recipe[]>([]);

  const [circles, setCircles] = useState<MealCircle[]>([]);
  const [activeCircleId, setActiveCircleId] = useState<string | null>(null);
  const [activeCircleMembers, setActiveCircleMembers] = useState<CircleMember[]>([]);
  const [activeCirclePlan, setActiveCirclePlan] = useState<WeeklyMealPlan | null>(null);

  const currentWeekStart = useMemo(() => getCurrentWeekStartString(), []);
  const currentWeekDocId = useMemo(() => getWeekDocId(currentWeekStart), [currentWeekStart]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3600);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Persist local guest snapshot
  useEffect(() => {
    writeLocalSnapshot(localData);
  }, [localData]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setCloudProfile(null);
        setCloudGroceries([]);
        setCloudNutrition([]);
        setCloudCollections([]);
        setCloudRecipeRatings({});
        setPublicSharedRecipes([]);
        setMySharedRecipes([]);
        setCircles([]);
        setActiveCircleId(null);
        setActiveCirclePlan(null);
        setActiveCircleMembers([]);
        setSyncStatus('local');
      }
    });
    return () => unsub();
  }, []);

  // Bootstrap and subscribe to user's Firestore profile & private subcollections
  useEffect(() => {
    if (!authReady || !user) return;
    setSyncStatus('syncing');

    const userRef = doc(db, 'users', user.uid);
    let cancelled = false;

    const ensureProfile = async () => {
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists() && !cancelled && user.email) {
          const initial = readLocalSnapshot();
          const safeDisplayName =
            (user.displayName || '').trim().slice(0, BLUEPRINT_LIMITS.DISPLAY_NAME_MAX) ||
            'Home Cook';
          const safeReminderTime =
            typeof initial.dailyReminderTime === 'string' &&
            /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(initial.dailyReminderTime)
              ? initial.dailyReminderTime
              : '09:00';
          await setDoc(userRef, {
            uid: user.uid,
            displayName: safeDisplayName,
            email: user.email.slice(0, 160),
            favoriteRecipeIds: Array.isArray(initial.favoriteRecipeIds)
              ? initial.favoriteRecipeIds
                  .filter((id): id is string => typeof id === 'string' && id.length <= 64)
                  .slice(0, BLUEPRINT_LIMITS.MAX_FAVORITES)
              : [],
            pantryIngredients: Array.isArray(initial.pantryIngredients)
              ? initial.pantryIngredients
                  .filter((p): p is string => typeof p === 'string' && p.length <= 64)
                  .slice(0, BLUEPRINT_LIMITS.MAX_PANTRY)
              : [],
            dietaryPreferences: Array.isArray(initial.dietaryPreferences)
              ? initial.dietaryPreferences
                  .filter((d): d is DietaryTag => typeof d === 'string' && d.length <= 64)
                  .slice(0, BLUEPRINT_LIMITS.MAX_DIETARY)
              : [],
            calorieGoal: Math.max(800, Math.min(8000, Math.round(Number(initial.calorieGoal) || 2000))),
            proteinGoal: Math.max(20, Math.min(500, Math.round(Number(initial.proteinGoal) || 110))),
            carbsGoal: Math.max(20, Math.min(800, Math.round(Number(initial.carbsGoal) || 220))),
            fatGoal: Math.max(15, Math.min(300, Math.round(Number(initial.fatGoal) || 65))),
            fiberGoal: Math.max(5, Math.min(150, Math.round(Number(initial.fiberGoal) || 30))),
            largeTextMode: Boolean(initial.largeTextMode),
            dailyReminderEnabled:
              typeof initial.dailyReminderEnabled === 'boolean'
                ? initial.dailyReminderEnabled
                : true,
            dailyReminderTime: safeReminderTime,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
      }
    };

    void ensureProfile();

    const unsubProfile = onSnapshot(
      userRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setCloudProfile({
            uid: d.uid,
            displayName: d.displayName || user.displayName || 'Home Cook',
            email: d.email || user.email || '',
            favoriteRecipeIds: Array.isArray(d.favoriteRecipeIds) ? d.favoriteRecipeIds : [],
            pantryIngredients: Array.isArray(d.pantryIngredients) ? d.pantryIngredients : [],
            dietaryPreferences: Array.isArray(d.dietaryPreferences) ? d.dietaryPreferences : [],
            calorieGoal: typeof d.calorieGoal === 'number' ? d.calorieGoal : 2000,
            proteinGoal: typeof d.proteinGoal === 'number' ? d.proteinGoal : 110,
            carbsGoal: typeof d.carbsGoal === 'number' ? d.carbsGoal : 220,
            fatGoal: typeof d.fatGoal === 'number' ? d.fatGoal : 65,
            fiberGoal: typeof d.fiberGoal === 'number' ? d.fiberGoal : 30,
            largeTextMode: Boolean(d.largeTextMode),
            dailyReminderEnabled:
              typeof d.dailyReminderEnabled === 'boolean' ? d.dailyReminderEnabled : true,
            dailyReminderTime:
              typeof d.dailyReminderTime === 'string' &&
              /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(d.dailyReminderTime)
                ? d.dailyReminderTime
                : '09:00',
          });
          setSyncStatus('synced');
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${user.uid}`)
    );

    const groceryQuery = query(
      collection(db, 'users', user.uid, 'groceryItems'),
      where('userId', '==', user.uid)
    );
    const unsubGrocery = onSnapshot(
      groceryQuery,
      (snap) => {
        const list: GroceryItem[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            userId: d.userId,
            name: d.name,
            quantity: d.quantity,
            unit: d.unit,
            category: d.category,
            checked: Boolean(d.checked),
            recipeSource: d.recipeSource || '',
          };
        });
        setCloudGroceries(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/groceryItems`)
    );

    const nutritionQuery = query(
      collection(db, 'users', user.uid, 'nutritionLogs'),
      where('userId', '==', user.uid)
    );
    const unsubNutrition = onSnapshot(
      nutritionQuery,
      (snap) => {
        const list: NutritionLog[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            userId: d.userId,
            date: d.date,
            mealType: d.mealType,
            recipeId: d.recipeId,
            title: d.title,
            servings: d.servings,
            calories: d.calories,
            protein: d.protein,
            carbs: d.carbs,
            fat: d.fat,
            fiber: d.fiber,
            sodium: d.sodium,
          };
        });
        setCloudNutrition(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/nutritionLogs`)
    );

    const collectionsQuery = query(
      collection(db, 'users', user.uid, 'recipeCollections'),
      where('userId', '==', user.uid)
    );
    const unsubCollections = onSnapshot(
      collectionsQuery,
      (snap) => {
        const list: RecipeCollection[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            const createdTs =
              d.createdAt && typeof d.createdAt.toMillis === 'function'
                ? (d.createdAt.toMillis() as number)
                : 0;
            return {
              id: docSnap.id,
              userId: d.userId,
              name: typeof d.name === 'string' ? d.name : 'Untitled Collection',
              description: typeof d.description === 'string' ? d.description : '',
              recipeIds: Array.isArray(d.recipeIds)
                ? d.recipeIds.filter((id): id is string => typeof id === 'string')
                : [],
              createdAtMs: createdTs,
            };
          })
          .sort((a, b) => (a.createdAtMs || 0) - (b.createdAtMs || 0) || a.name.localeCompare(b.name));
        setCloudCollections(list);
      },
      (err) =>
        handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/recipeCollections`)
    );

    const ratingsQuery = query(
      collection(db, 'users', user.uid, 'recipeRatings'),
      where('userId', '==', user.uid)
    );
    const unsubRatings = onSnapshot(
      ratingsQuery,
      (snap) => {
        const next: Record<string, PersonalRecipeRating> = {};
        for (const docSnap of snap.docs) {
          const d = docSnap.data();
          const updatedTs =
            d.updatedAt && typeof d.updatedAt.toMillis === 'function'
              ? (d.updatedAt.toMillis() as number)
              : undefined;
          const ratingVal =
            typeof d.rating === 'number' ? Math.max(1, Math.min(5, Math.round(d.rating))) : 0;
          if (ratingVal >= 1 && ratingVal <= 5) {
            const key = typeof d.recipeId === 'string' ? d.recipeId : docSnap.id;
            next[key] = {
              recipeId: key,
              userId: d.userId,
              rating: ratingVal,
              cooked: Boolean(d.cooked),
              note: typeof d.note === 'string' ? d.note : '',
              updatedAtMs: updatedTs,
            };
          }
        }
        setCloudRecipeRatings(next);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${user.uid}/recipeRatings`)
    );

    const publicRecipesQuery = query(
      collection(db, 'sharedRecipes'),
      where('visibility', '==', 'public')
    );
    const unsubPublicRecipes = onSnapshot(
      publicRecipesQuery,
      (snap) => {
        const list: Recipe[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: d.title,
            summary: d.summary,
            cuisine: d.cuisine,
            course: d.course,
            prepMinutes: d.prepMinutes,
            cookMinutes: d.cookMinutes,
            servings: d.servings,
            dietaryTags: d.dietaryTags || [],
            ingredients: d.ingredients || [],
            steps: d.steps || [],
            nutrition: d.nutrition,
            authorId: d.authorId,
            authorName: d.authorName,
            visibility: d.visibility,
            isUserCreated: true,
            botanicalAccent: 'sage',
          };
        });
        setPublicSharedRecipes(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sharedRecipes')
    );

    const myRecipesQuery = query(
      collection(db, 'sharedRecipes'),
      where('authorId', '==', user.uid)
    );
    const unsubMyRecipes = onSnapshot(
      myRecipesQuery,
      (snap) => {
        const list: Recipe[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: d.title,
            summary: d.summary,
            cuisine: d.cuisine,
            course: d.course,
            prepMinutes: d.prepMinutes,
            cookMinutes: d.cookMinutes,
            servings: d.servings,
            dietaryTags: d.dietaryTags || [],
            ingredients: d.ingredients || [],
            steps: d.steps || [],
            nutrition: d.nutrition,
            authorId: d.authorId,
            authorName: d.authorName,
            visibility: d.visibility,
            isUserCreated: true,
            botanicalAccent: 'olive',
          };
        });
        setMySharedRecipes(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'sharedRecipes')
    );

    const circlesQuery = query(
      collection(db, 'mealCircles'),
      where('memberIds', 'array-contains', user.uid)
    );
    const unsubCircles = onSnapshot(
      circlesQuery,
      (snap) => {
        const list: MealCircle[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            ownerName: d.ownerName,
            name: d.name,
            inviteCode: d.inviteCode,
            inviteOpen: Boolean(d.inviteOpen),
            memberIds: Array.isArray(d.memberIds) ? d.memberIds : [],
          };
        });
        setCircles(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'mealCircles')
    );

    return () => {
      cancelled = true;
      unsubProfile();
      unsubGrocery();
      unsubNutrition();
      unsubCollections();
      unsubRatings();
      unsubPublicRecipes();
      unsubMyRecipes();
      unsubCircles();
    };
  }, [authReady, user]);

  // Subscribe to active collaborative circle's current week plan + member display names
  const activeCircle = useMemo(
    () => circles.find((c) => c.id === activeCircleId) || null,
    [circles, activeCircleId]
  );

  useEffect(() => {
    if (!user || !activeCircle) {
      setActiveCirclePlan(null);
      setActiveCircleMembers([]);
      return;
    }

    const planPath = `mealCircles/${activeCircle.id}/plans/${currentWeekDocId}`;
    const planRef = doc(db, 'mealCircles', activeCircle.id, 'plans', currentWeekDocId);

    const unsubPlan = onSnapshot(
      planRef,
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setActiveCirclePlan({
            circleId: d.circleId,
            weekStart: d.weekStart,
            slots: d.slots || {},
            notes: Array.isArray(d.notes) ? d.notes : [],
            updatedBy: d.updatedBy,
          });
        } else {
          setActiveCirclePlan({
            circleId: activeCircle.id,
            weekStart: currentWeekStart,
            slots: {},
            notes: [],
            updatedBy: user.uid,
          });
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, planPath)
    );

    let cancelled = false;
    const loadMembers = async () => {
      try {
        const fetched: CircleMember[] = [];
        for (const memberUid of activeCircle.memberIds.slice(0, BLUEPRINT_LIMITS.MAX_CIRCLE_MEMBERS)) {
          const memSnap = await getDoc(
            doc(db, 'mealCircles', activeCircle.id, 'members', memberUid)
          );
          if (memSnap.exists()) {
            const md = memSnap.data();
            fetched.push({
              uid: md.uid,
              circleId: md.circleId,
              displayName: md.displayName,
              role: md.role,
            });
          }
        }
        if (!cancelled) {
          setActiveCircleMembers(fetched);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `mealCircles/${activeCircle.id}/members`);
      }
    };
    void loadMembers();

    return () => {
      cancelled = true;
      unsubPlan();
    };
  }, [user, activeCircle, currentWeekDocId, currentWeekStart]);

  // Derived active profile
  const profile: UserProfile = useMemo(() => {
    if (user && cloudProfile) return cloudProfile;
    return {
      uid: user?.uid || 'guest',
      displayName: user?.displayName || 'Guest Cook',
      email: user?.email || '',
      favoriteRecipeIds: localData.favoriteRecipeIds,
      pantryIngredients: localData.pantryIngredients,
      dietaryPreferences: localData.dietaryPreferences,
      calorieGoal: localData.calorieGoal,
      proteinGoal: localData.proteinGoal,
      carbsGoal: localData.carbsGoal,
      fatGoal: localData.fatGoal,
      fiberGoal: localData.fiberGoal,
      largeTextMode: localData.largeTextMode,
      dailyReminderEnabled: localData.dailyReminderEnabled,
      dailyReminderTime: localData.dailyReminderTime,
    };
  }, [user, cloudProfile, localData]);

  // Sync HTML large text mode class for all-age accessibility
  useEffect(() => {
    if (profile.largeTextMode) {
      document.documentElement.classList.add('text-size-large');
    } else {
      document.documentElement.classList.remove('text-size-large');
    }
  }, [profile.largeTextMode]);

  const sharedRecipes = useMemo(() => {
    const byId = new Map<string, Recipe>();
    for (const r of [...publicSharedRecipes, ...mySharedRecipes]) {
      byId.set(r.id, r);
    }
    return Array.from(byId.values());
  }, [publicSharedRecipes, mySharedRecipes]);

  const allRecipes = useMemo(() => [...sharedRecipes, ...BUILTIN_RECIPES], [sharedRecipes]);

  const groceryItems = user ? cloudGroceries : localData.groceryItems;
  const nutritionLogs = user ? cloudNutrition : localData.nutritionLogs;
  const recipeCollections = user ? cloudCollections : localData.recipeCollections;
  const recipeRatings = user ? cloudRecipeRatings : localData.recipeRatings;
  const activeSlots = activeCircle && activeCirclePlan ? activeCirclePlan.slots : localData.personalSlots;
  const activeNotes = activeCircle && activeCirclePlan ? activeCirclePlan.notes : [];

  // Helper to update profile fields in Firestore or localStorage
  const patchProfile = useCallback(
    async (partial: Partial<Omit<UserProfile, 'uid' | 'email'>>) => {
      setLocalData((prev) => ({ ...prev, ...partial }));
      if (!user) return;
      const userRef = doc(db, 'users', user.uid);
      try {
        await updateDoc(userRef, {
          ...partial,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
      }
    },
    [user]
  );

  const toggleFavorite = useCallback(
    async (recipeId: string) => {
      const current = profile.favoriteRecipeIds;
      const exists = current.includes(recipeId);
      const next = exists
        ? current.filter((id) => id !== recipeId)
        : [recipeId, ...current].slice(0, BLUEPRINT_LIMITS.MAX_FAVORITES);
      await patchProfile({ favoriteRecipeIds: next });
      showToast(exists ? 'Removed from saved recipes.' : 'Saved to your favorites.');
    },
    [profile.favoriteRecipeIds, patchProfile, showToast]
  );

  const togglePantryIngredient = useCallback(
    async (ingredient: string) => {
      const trimmed = ingredient.trim().slice(0, 60);
      if (!trimmed) return;
      const lower = trimmed.toLowerCase();
      const exists = profile.pantryIngredients.some((p) => p.toLowerCase() === lower);
      const next = exists
        ? profile.pantryIngredients.filter((p) => p.toLowerCase() !== lower)
        : [trimmed, ...profile.pantryIngredients].slice(0, BLUEPRINT_LIMITS.MAX_PANTRY);
      await patchProfile({ pantryIngredients: next });
    },
    [profile.pantryIngredients, patchProfile]
  );

  const addCustomPantryIngredient = useCallback(
    async (ingredient: string) => {
      const trimmed = ingredient.trim().slice(0, 60);
      if (!trimmed) return;
      const exists = profile.pantryIngredients.some(
        (p) => p.toLowerCase() === trimmed.toLowerCase()
      );
      if (exists) return;
      const next = [trimmed, ...profile.pantryIngredients].slice(0, BLUEPRINT_LIMITS.MAX_PANTRY);
      await patchProfile({ pantryIngredients: next });
    },
    [profile.pantryIngredients, patchProfile]
  );

  const clearPantryIngredients = useCallback(async () => {
    await patchProfile({ pantryIngredients: [] });
  }, [patchProfile]);

  const toggleDietaryPreference = useCallback(
    async (tag: DietaryTag) => {
      const exists = profile.dietaryPreferences.includes(tag);
      const next = exists
        ? profile.dietaryPreferences.filter((t) => t !== tag)
        : [...profile.dietaryPreferences, tag].slice(0, BLUEPRINT_LIMITS.MAX_DIETARY);
      await patchProfile({ dietaryPreferences: next });
    },
    [profile.dietaryPreferences, patchProfile]
  );

  const clearDietaryPreferences = useCallback(async () => {
    await patchProfile({ dietaryPreferences: [] });
  }, [patchProfile]);

  const updateNutritionGoals = useCallback(
    async (goals: {
      calorieGoal: number;
      proteinGoal: number;
      carbsGoal: number;
      fatGoal: number;
      fiberGoal: number;
    }) => {
      const clamped = {
        calorieGoal: Math.max(800, Math.min(8000, Math.round(goals.calorieGoal))),
        proteinGoal: Math.max(20, Math.min(500, Math.round(goals.proteinGoal))),
        carbsGoal: Math.max(20, Math.min(800, Math.round(goals.carbsGoal))),
        fatGoal: Math.max(15, Math.min(300, Math.round(goals.fatGoal))),
        fiberGoal: Math.max(5, Math.min(150, Math.round(goals.fiberGoal))),
      };
      await patchProfile(clamped);
      showToast('Daily nutrition goals updated.');
    },
    [patchProfile, showToast]
  );

  const toggleLargeTextMode = useCallback(async () => {
    await patchProfile({ largeTextMode: !profile.largeTextMode });
  }, [profile.largeTextMode, patchProfile]);

  const updateDailyReminder = useCallback(
    async (enabled: boolean, time: string) => {
      const safeTime = /^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(time) ? time : '09:00';
      await patchProfile({
        dailyReminderEnabled: enabled,
        dailyReminderTime: safeTime,
      });
      showToast(
        enabled
          ? `Daily kitchen reminder set for ${safeTime}.`
          : 'Daily kitchen reminder paused.'
      );
    },
    [patchProfile, showToast]
  );

  // Grocery Actions
  const addGroceryItem = useCallback(
    async (item: {
      name: string;
      quantity: number;
      unit: string;
      category?: GroceryCategory;
      recipeSource: string;
    }): Promise<GroceryCategory | null> => {
      const cleanName = item.name.trim().slice(0, BLUEPRINT_LIMITS.GROCERY_NAME_MAX);
      if (!cleanName) return null;
      const cleanUnit = (item.unit.trim() || 'item').slice(0, BLUEPRINT_LIMITS.GROCERY_UNIT_MAX);
      const cleanQty = Math.max(0.1, Math.min(10000, Number(item.quantity) || 1));
      const cleanSource = item.recipeSource.trim().slice(0, BLUEPRINT_LIMITS.RECIPE_SOURCE_MAX);
      const resolvedCategory = item.category ?? categorizeIngredientByAisle(cleanName).aisle;

      if (!user) {
        const newItem: GroceryItem = {
          id: makeCleanId('groc'),
          userId: 'guest',
          name: cleanName,
          quantity: cleanQty,
          unit: cleanUnit,
          category: resolvedCategory,
          checked: false,
          recipeSource: cleanSource,
        };
        setLocalData((prev) => ({
          ...prev,
          groceryItems: [newItem, ...prev.groceryItems],
        }));
        return resolvedCategory;
      }

      const itemId = makeCleanId('groc');
      const path = `users/${user.uid}/groceryItems/${itemId}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'groceryItems', itemId), {
          userId: user.uid,
          name: cleanName,
          quantity: cleanQty,
          unit: cleanUnit,
          category: resolvedCategory,
          checked: false,
          recipeSource: cleanSource,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return resolvedCategory;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user]
  );

  const addBulkGroceryItems = useCallback(
    async (
      items: Array<{
        name: string;
        quantity: number;
        unit: string;
        category?: GroceryCategory;
        recipeSource?: string;
      }>
    ): Promise<number> => {
      const prepared = items
        .map((item) => {
          const cleanName = item.name.trim().slice(0, BLUEPRINT_LIMITS.GROCERY_NAME_MAX);
          if (!cleanName) return null;
          const cleanUnit = (item.unit.trim() || 'item').slice(
            0,
            BLUEPRINT_LIMITS.GROCERY_UNIT_MAX
          );
          const cleanQty = Math.max(0.1, Math.min(10000, Number(item.quantity) || 1));
          const cleanSource = (item.recipeSource || 'Quick paste')
            .trim()
            .slice(0, BLUEPRINT_LIMITS.RECIPE_SOURCE_MAX);
          const resolvedCategory = item.category ?? categorizeIngredientByAisle(cleanName).aisle;
          return {
            name: cleanName,
            quantity: cleanQty,
            unit: cleanUnit,
            category: resolvedCategory,
            recipeSource: cleanSource,
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
        .slice(0, 100);

      if (prepared.length === 0) return 0;

      // Consolidate duplicate lines within the pasted batch first
      const consolidated = new Map<string, (typeof prepared)[number]>();
      for (const entry of prepared) {
        const key = `${entry.name.toLowerCase()}__${entry.unit.toLowerCase()}`;
        const prev = consolidated.get(key);
        if (prev) {
          prev.quantity = Math.min(10000, Math.round((prev.quantity + entry.quantity) * 100) / 100);
        } else {
          consolidated.set(key, { ...entry });
        }
      }
      const entries = Array.from(consolidated.values());

      if (!user) {
        setLocalData((prev) => {
          const updated = [...prev.groceryItems];
          for (const entry of entries) {
            const key = `${entry.name.toLowerCase()}__${entry.unit.toLowerCase()}`;
            const idx = updated.findIndex(
              (u) => `${u.name.toLowerCase()}__${u.unit.toLowerCase()}` === key
            );
            if (idx >= 0) {
              updated[idx] = {
                ...updated[idx],
                quantity: Math.min(
                  10000,
                  Math.round((updated[idx].quantity + entry.quantity) * 100) / 100
                ),
                category: entry.category,
                checked: false,
              };
            } else {
              updated.unshift({
                id: makeCleanId('groc'),
                userId: 'guest',
                ...entry,
                checked: false,
              });
            }
          }
          return { ...prev, groceryItems: updated };
        });
        showToast(
          `Added & categorized ${entries.length} ${entries.length === 1 ? 'item' : 'items'} by aisle.`
        );
        return entries.length;
      }

      const existingMap = new Map<string, GroceryItem>();
      for (const existing of groceryItems) {
        existingMap.set(
          `${existing.name.trim().toLowerCase()}__${existing.unit.trim().toLowerCase()}`,
          existing
        );
      }

      const batch = writeBatch(db);
      for (const entry of entries) {
        const key = `${entry.name.toLowerCase()}__${entry.unit.toLowerCase()}`;
        const existing = existingMap.get(key);
        if (existing) {
          batch.update(doc(db, 'users', user.uid, 'groceryItems', existing.id), {
            quantity: Math.min(
              10000,
              Math.round((existing.quantity + entry.quantity) * 100) / 100
            ),
            category: entry.category,
            checked: false,
            updatedAt: serverTimestamp(),
          });
        } else {
          const newId = makeCleanId('groc');
          batch.set(doc(db, 'users', user.uid, 'groceryItems', newId), {
            userId: user.uid,
            name: entry.name,
            quantity: entry.quantity,
            unit: entry.unit,
            category: entry.category,
            checked: false,
            recipeSource: entry.recipeSource,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      try {
        await batch.commit();
        showToast(
          `Added & categorized ${entries.length} ${entries.length === 1 ? 'item' : 'items'} by aisle.`
        );
        return entries.length;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/groceryItems`);
      }
    },
    [user, groceryItems, showToast]
  );

  const generateGroceriesFromRecipes = useCallback(
    async (
      entries: Array<{ recipe: Recipe; servingsMultiplier: number }>,
      excludePantry: boolean
    ) => {
      const aggregated = aggregateIngredientsForGrocery(
        entries,
        excludePantry ? profile.pantryIngredients : []
      );
      if (aggregated.length === 0) {
        showToast('All needed ingredients are already in your pantry.');
        return 0;
      }

      const existingMap = new Map<string, GroceryItem>();
      for (const item of groceryItems) {
        existingMap.set(
          `${item.name.trim().toLowerCase()}__${item.unit.trim().toLowerCase()}`,
          item
        );
      }

      if (!user) {
        setLocalData((prev) => {
          const updated = [...prev.groceryItems];
          for (const ing of aggregated) {
            const key = `${ing.name.toLowerCase()}__${ing.unit.toLowerCase()}`;
            const idx = updated.findIndex(
              (u) => `${u.name.toLowerCase()}__${u.unit.toLowerCase()}` === key
            );
            if (idx >= 0) {
              updated[idx] = {
                ...updated[idx],
                quantity: Math.round((updated[idx].quantity + ing.quantity) * 100) / 100,
                checked: false,
              };
            } else {
              updated.unshift({
                id: makeCleanId('groc'),
                userId: 'guest',
                ...ing,
              });
            }
          }
          return { ...prev, groceryItems: updated };
        });
        showToast(`Added ${aggregated.length} grocery items to your list.`);
        return aggregated.length;
      }

      const batch = writeBatch(db);
      for (const ing of aggregated) {
        const key = `${ing.name.toLowerCase()}__${ing.unit.toLowerCase()}`;
        const existing = existingMap.get(key);
        if (existing) {
          const ref = doc(db, 'users', user.uid, 'groceryItems', existing.id);
          batch.update(ref, {
            quantity: Math.min(10000, Math.round((existing.quantity + ing.quantity) * 100) / 100),
            checked: false,
            recipeSource: existing.recipeSource.includes(ing.recipeSource)
              ? existing.recipeSource
              : `${existing.recipeSource}, ${ing.recipeSource}`.slice(
                  0,
                  BLUEPRINT_LIMITS.RECIPE_SOURCE_MAX
                ),
            updatedAt: serverTimestamp(),
          });
        } else {
          const newId = makeCleanId('groc');
          const ref = doc(db, 'users', user.uid, 'groceryItems', newId);
          batch.set(ref, {
            userId: user.uid,
            name: ing.name.slice(0, BLUEPRINT_LIMITS.GROCERY_NAME_MAX),
            quantity: Math.max(0.1, Math.min(10000, ing.quantity)),
            unit: ing.unit.slice(0, BLUEPRINT_LIMITS.GROCERY_UNIT_MAX),
            category: ing.category,
            checked: false,
            recipeSource: ing.recipeSource.slice(0, BLUEPRINT_LIMITS.RECIPE_SOURCE_MAX),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }

      try {
        await batch.commit();
        showToast(`Synced ${aggregated.length} grocery items to your list.`);
        return aggregated.length;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/groceryItems`);
      }
    },
    [user, groceryItems, profile.pantryIngredients, showToast]
  );

  const toggleGroceryChecked = useCallback(
    async (itemId: string) => {
      const target = groceryItems.find((i) => i.id === itemId);
      if (!target) return;
      if (!user) {
        setLocalData((prev) => ({
          ...prev,
          groceryItems: prev.groceryItems.map((i) =>
            i.id === itemId ? { ...i, checked: !i.checked } : i
          ),
        }));
        return;
      }
      const path = `users/${user.uid}/groceryItems/${itemId}`;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'groceryItems', itemId), {
          checked: !target.checked,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user, groceryItems]
  );

  const setAisleChecked = useCallback(
    async (category: GroceryCategory, checked: boolean) => {
      const targets = groceryItems.filter(
        (i) => i.category === category && i.checked !== checked
      );
      if (targets.length === 0) return;

      if (!user) {
        setLocalData((prev) => ({
          ...prev,
          groceryItems: prev.groceryItems.map((i) =>
            i.category === category ? { ...i, checked } : i
          ),
        }));
        return;
      }

      try {
        for (let i = 0; i < targets.length; i += 400) {
          const batch = writeBatch(db);
          for (const item of targets.slice(i, i + 400)) {
            batch.update(doc(db, 'users', user.uid, 'groceryItems', item.id), {
              checked,
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/groceryItems`);
      }
    },
    [user, groceryItems]
  );

  const updateGroceryCategory = useCallback(
    async (itemId: string, category: GroceryCategory) => {
      const target = groceryItems.find((i) => i.id === itemId);
      if (!target || target.category === category) return;

      if (!user) {
        setLocalData((prev) => ({
          ...prev,
          groceryItems: prev.groceryItems.map((i) =>
            i.id === itemId ? { ...i, category } : i
          ),
        }));
        showToast(`Moved "${target.name}" to ${category}.`);
        return;
      }

      const path = `users/${user.uid}/groceryItems/${itemId}`;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'groceryItems', itemId), {
          category,
          updatedAt: serverTimestamp(),
        });
        showToast(`Moved "${target.name}" to ${category}.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user, groceryItems, showToast]
  );

  const autoCategorizeAllGroceries = useCallback(async (): Promise<number> => {
    const updates: Array<{ id: string; nextCategory: GroceryCategory }> = [];
    for (const item of groceryItems) {
      const { aisle } = categorizeIngredientByAisle(item.name, item.category);
      if (aisle !== item.category) {
        updates.push({ id: item.id, nextCategory: aisle });
      }
    }

    if (updates.length === 0) {
      showToast('Every item is already in its recommended supermarket aisle.');
      return 0;
    }

    if (!user) {
      const map = new Map(updates.map((u) => [u.id, u.nextCategory]));
      setLocalData((prev) => ({
        ...prev,
        groceryItems: prev.groceryItems.map((item) => {
          const next = map.get(item.id);
          return next ? { ...item, category: next } : item;
        }),
      }));
      showToast(
        `Auto-sorted ${updates.length} ${updates.length === 1 ? 'item' : 'items'} into updated aisles.`
      );
      return updates.length;
    }

    try {
      for (let i = 0; i < updates.length; i += 400) {
        const batch = writeBatch(db);
        for (const u of updates.slice(i, i + 400)) {
          batch.update(doc(db, 'users', user.uid, 'groceryItems', u.id), {
            category: u.nextCategory,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }
      showToast(
        `Auto-sorted ${updates.length} ${updates.length === 1 ? 'item' : 'items'} into updated aisles.`
      );
      return updates.length;
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}/groceryItems`);
    }
  }, [user, groceryItems, showToast]);

  const removeGroceryItem = useCallback(
    async (itemId: string) => {
      if (!user) {
        setLocalData((prev) => ({
          ...prev,
          groceryItems: prev.groceryItems.filter((i) => i.id !== itemId),
        }));
        return;
      }
      const path = `users/${user.uid}/groceryItems/${itemId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'groceryItems', itemId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user]
  );

  const clearCheckedGroceries = useCallback(async () => {
    const checked = groceryItems.filter((i) => i.checked);
    if (checked.length === 0) return;
    if (!user) {
      setLocalData((prev) => ({
        ...prev,
        groceryItems: prev.groceryItems.filter((i) => !i.checked),
      }));
      showToast(`Cleared ${checked.length} checked items.`);
      return;
    }
    const batch = writeBatch(db);
    for (const item of checked) {
      batch.delete(doc(db, 'users', user.uid, 'groceryItems', item.id));
    }
    try {
      await batch.commit();
      showToast(`Cleared ${checked.length} checked items.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/groceryItems`);
    }
  }, [user, groceryItems, showToast]);

  // Nutrition Log Actions
  const logNutritionEntry = useCallback(
    async (entry: Omit<NutritionLog, 'id' | 'userId'>) => {
      const cleanTitle = entry.title.trim().slice(0, 120) || 'Logged Meal';
      const payload = {
        date: entry.date,
        mealType: entry.mealType as NutritionMealType,
        recipeId: (entry.recipeId || 'custom').slice(0, 128),
        title: cleanTitle,
        servings: Math.max(0.25, Math.min(20, Number(entry.servings) || 1)),
        calories: Math.max(0, Math.min(10000, Math.round(entry.calories))),
        protein: Math.max(0, Math.min(1000, Math.round(entry.protein))),
        carbs: Math.max(0, Math.min(1000, Math.round(entry.carbs))),
        fat: Math.max(0, Math.min(1000, Math.round(entry.fat))),
        fiber: Math.max(0, Math.min(500, Math.round(entry.fiber))),
        sodium: Math.max(0, Math.min(20000, Math.round(entry.sodium))),
      };

      if (!user) {
        const newLog: NutritionLog = {
          id: makeCleanId('nutr'),
          userId: 'guest',
          ...payload,
        };
        setLocalData((prev) => ({
          ...prev,
          nutritionLogs: [newLog, ...prev.nutritionLogs],
        }));
        showToast(`Logged ${cleanTitle} (${payload.calories} kcal).`);
        return;
      }

      const logId = makeCleanId('nutr');
      const path = `users/${user.uid}/nutritionLogs/${logId}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'nutritionLogs', logId), {
          userId: user.uid,
          ...payload,
          createdAt: serverTimestamp(),
        });
        showToast(`Logged ${cleanTitle} (${payload.calories} kcal).`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user, showToast]
  );

  const deleteNutritionLog = useCallback(
    async (logId: string) => {
      if (!user) {
        setLocalData((prev) => ({
          ...prev,
          nutritionLogs: prev.nutritionLogs.filter((l) => l.id !== logId),
        }));
        return;
      }
      const path = `users/${user.uid}/nutritionLogs/${logId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'nutritionLogs', logId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user]
  );

  // Custom Recipe Collection Actions
  const createRecipeCollection = useCallback(
    async (
      rawName: string,
      rawDescription = '',
      initialRecipeId?: string
    ): Promise<RecipeCollection | null> => {
      const cleanName = rawName.trim().slice(0, BLUEPRINT_LIMITS.COLLECTION_NAME_MAX);
      if (!cleanName) return null;
      if (recipeCollections.length >= BLUEPRINT_LIMITS.MAX_COLLECTIONS) {
        showToast(`You can create up to ${BLUEPRINT_LIMITS.MAX_COLLECTIONS} custom collections.`);
        return null;
      }

      const duplicate = recipeCollections.some(
        (c) => c.name.trim().toLowerCase() === cleanName.toLowerCase()
      );
      if (duplicate) {
        showToast(`A collection named "${cleanName}" already exists.`);
        return null;
      }

      const cleanDesc = rawDescription.trim().slice(0, BLUEPRINT_LIMITS.COLLECTION_DESC_MAX);
      const cleanInitialIds =
        initialRecipeId && initialRecipeId.trim().length > 0
          ? [initialRecipeId.trim().slice(0, 128)]
          : [];
      const colId = makeCleanId('col');

      if (!user) {
        const created: RecipeCollection = {
          id: colId,
          userId: 'guest',
          name: cleanName,
          description: cleanDesc,
          recipeIds: cleanInitialIds,
          createdAtMs: Date.now(),
        };
        setLocalData((prev) => ({
          ...prev,
          recipeCollections: [...prev.recipeCollections, created],
        }));
        showToast(
          cleanInitialIds.length > 0
            ? `Created "${cleanName}" and saved recipe.`
            : `Created collection "${cleanName}".`
        );
        return created;
      }

      const path = `users/${user.uid}/recipeCollections/${colId}`;
      try {
        await setDoc(doc(db, 'users', user.uid, 'recipeCollections', colId), {
          userId: user.uid,
          name: cleanName,
          description: cleanDesc,
          recipeIds: cleanInitialIds,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast(
          cleanInitialIds.length > 0
            ? `Created "${cleanName}" and saved recipe.`
            : `Created collection "${cleanName}".`
        );
        return {
          id: colId,
          userId: user.uid,
          name: cleanName,
          description: cleanDesc,
          recipeIds: cleanInitialIds,
          createdAtMs: Date.now(),
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user, recipeCollections, showToast]
  );

  const updateRecipeCollection = useCallback(
    async (collectionId: string, rawName: string, rawDescription?: string): Promise<boolean> => {
      const target = recipeCollections.find((c) => c.id === collectionId);
      if (!target) return false;
      const cleanName = rawName.trim().slice(0, BLUEPRINT_LIMITS.COLLECTION_NAME_MAX);
      if (!cleanName) return false;

      const duplicate = recipeCollections.some(
        (c) => c.id !== collectionId && c.name.trim().toLowerCase() === cleanName.toLowerCase()
      );
      if (duplicate) {
        showToast(`Another collection is already named "${cleanName}".`);
        return false;
      }

      const cleanDesc =
        rawDescription !== undefined
          ? rawDescription.trim().slice(0, BLUEPRINT_LIMITS.COLLECTION_DESC_MAX)
          : target.description.slice(0, BLUEPRINT_LIMITS.COLLECTION_DESC_MAX);

      if (!user) {
        setLocalData((prev) => ({
          ...prev,
          recipeCollections: prev.recipeCollections.map((c) =>
            c.id === collectionId ? { ...c, name: cleanName, description: cleanDesc } : c
          ),
        }));
        showToast(`Updated collection "${cleanName}".`);
        return true;
      }

      const path = `users/${user.uid}/recipeCollections/${collectionId}`;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'recipeCollections', collectionId), {
          name: cleanName,
          description: cleanDesc,
          updatedAt: serverTimestamp(),
        });
        showToast(`Updated collection "${cleanName}".`);
        return true;
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user, recipeCollections, showToast]
  );

  const deleteRecipeCollection = useCallback(
    async (collectionId: string) => {
      const target = recipeCollections.find((c) => c.id === collectionId);
      if (!target) return;

      if (!user) {
        setLocalData((prev) => ({
          ...prev,
          recipeCollections: prev.recipeCollections.filter((c) => c.id !== collectionId),
        }));
        showToast(`Deleted collection "${target.name}".`);
        return;
      }

      const path = `users/${user.uid}/recipeCollections/${collectionId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'recipeCollections', collectionId));
        showToast(`Deleted collection "${target.name}".`);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user, recipeCollections, showToast]
  );

  const toggleRecipeInCollection = useCallback(
    async (collectionId: string, recipeId: string) => {
      const target = recipeCollections.find((c) => c.id === collectionId);
      const cleanRecipeId = recipeId.trim().slice(0, 128);
      if (!target || !cleanRecipeId) return;

      const exists = target.recipeIds.includes(cleanRecipeId);
      if (!exists && target.recipeIds.length >= BLUEPRINT_LIMITS.MAX_COLLECTION_RECIPES) {
        showToast(
          `"${target.name}" has reached the ${BLUEPRINT_LIMITS.MAX_COLLECTION_RECIPES}-recipe limit.`
        );
        return;
      }

      const nextIds = exists
        ? target.recipeIds.filter((id) => id !== cleanRecipeId)
        : [cleanRecipeId, ...target.recipeIds].slice(0, BLUEPRINT_LIMITS.MAX_COLLECTION_RECIPES);

      if (!user) {
        setLocalData((prev) => ({
          ...prev,
          recipeCollections: prev.recipeCollections.map((c) =>
            c.id === collectionId ? { ...c, recipeIds: nextIds } : c
          ),
        }));
        showToast(
          exists
            ? `Removed from "${target.name}".`
            : `Saved to "${target.name}".`
        );
        return;
      }

      const path = `users/${user.uid}/recipeCollections/${collectionId}`;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'recipeCollections', collectionId), {
          recipeIds: nextIds,
          updatedAt: serverTimestamp(),
        });
        showToast(
          exists
            ? `Removed from "${target.name}".`
            : `Saved to "${target.name}".`
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user, recipeCollections, showToast]
  );

  const removeRecipeFromCollection = useCallback(
    async (collectionId: string, recipeId: string) => {
      const target = recipeCollections.find((c) => c.id === collectionId);
      if (!target || !target.recipeIds.includes(recipeId)) return;
      const nextIds = target.recipeIds.filter((id) => id !== recipeId);

      if (!user) {
        setLocalData((prev) => ({
          ...prev,
          recipeCollections: prev.recipeCollections.map((c) =>
            c.id === collectionId ? { ...c, recipeIds: nextIds } : c
          ),
        }));
        showToast(`Removed from "${target.name}".`);
        return;
      }

      const path = `users/${user.uid}/recipeCollections/${collectionId}`;
      try {
        await updateDoc(doc(db, 'users', user.uid, 'recipeCollections', collectionId), {
          recipeIds: nextIds,
          updatedAt: serverTimestamp(),
        });
        showToast(`Removed from "${target.name}".`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user, recipeCollections, showToast]
  );

  // User-Created Shared Recipes
  const createSharedRecipe = useCallback(
    async (recipe: Omit<Recipe, 'id' | 'authorId' | 'authorName' | 'isUserCreated'>) => {
      if (!user) {
        showToast('Sign in to publish and share family recipes across devices.');
        return null;
      }
      const recipeId = makeCleanId('rec');
      const path = `sharedRecipes/${recipeId}`;
      try {
        await setDoc(doc(db, 'sharedRecipes', recipeId), {
          authorId: user.uid,
          authorName: (profile.displayName || 'Home Cook').slice(
            0,
            BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
          ),
          visibility: recipe.visibility || 'public',
          title: recipe.title.trim().slice(0, BLUEPRINT_LIMITS.RECIPE_TITLE_MAX),
          summary: recipe.summary.trim().slice(0, BLUEPRINT_LIMITS.RECIPE_SUMMARY_MAX),
          cuisine: (recipe.cuisine.trim() || 'Home Kitchen').slice(0, BLUEPRINT_LIMITS.CUISINE_MAX),
          course: recipe.course,
          prepMinutes: Math.max(0, Math.min(360, Math.round(recipe.prepMinutes))),
          cookMinutes: Math.max(0, Math.min(480, Math.round(recipe.cookMinutes))),
          servings: Math.max(1, Math.min(24, Math.round(recipe.servings))),
          dietaryTags: recipe.dietaryTags.slice(0, 12),
          ingredients: recipe.ingredients.slice(0, 40),
          steps: recipe.steps.slice(0, 30),
          nutrition: {
            calories: Math.max(0, Math.min(5000, Math.round(recipe.nutrition.calories))),
            protein: Math.max(0, Math.min(500, Math.round(recipe.nutrition.protein))),
            carbs: Math.max(0, Math.min(500, Math.round(recipe.nutrition.carbs))),
            fat: Math.max(0, Math.min(500, Math.round(recipe.nutrition.fat))),
            fiber: Math.max(0, Math.min(200, Math.round(recipe.nutrition.fiber))),
            sodium: Math.max(0, Math.min(10000, Math.round(recipe.nutrition.sodium))),
            sugar: Math.max(0, Math.min(500, Math.round(recipe.nutrition.sugar))),
          },
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        showToast('Family recipe saved and shared.');
        return recipeId;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [user, profile.displayName, showToast]
  );

  const deleteSharedRecipe = useCallback(
    async (recipeId: string) => {
      if (!user) return;
      const path = `sharedRecipes/${recipeId}`;
      try {
        await deleteDoc(doc(db, 'sharedRecipes', recipeId));
        showToast('Shared recipe deleted.');
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [user, showToast]
  );

  // Meal Plan & Collaborative Family Circle Actions
  const saveCirclePlan = useCallback(
    async (
      circleId: string,
      nextSlots: Record<string, MealPlanSlotEntry>,
      nextNotes: FamilyNote[]
    ) => {
      if (!user) return;
      const planRef = doc(db, 'mealCircles', circleId, 'plans', currentWeekDocId);
      const path = `mealCircles/${circleId}/plans/${currentWeekDocId}`;
      try {
        const snap = await getDoc(planRef);
        if (snap.exists()) {
          await updateDoc(planRef, {
            slots: nextSlots,
            notes: nextNotes.slice(0, BLUEPRINT_LIMITS.MAX_PLAN_NOTES),
            updatedBy: user.uid,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(planRef, {
            circleId,
            weekStart: currentWeekStart,
            slots: nextSlots,
            notes: nextNotes.slice(0, BLUEPRINT_LIMITS.MAX_PLAN_NOTES),
            updatedBy: user.uid,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [user, currentWeekDocId, currentWeekStart]
  );

  const assignMealSlot = useCallback(
    async (slotKey: string, recipe: Recipe, servings: number) => {
      const entry: MealPlanSlotEntry = {
        recipeId: recipe.id,
        recipeTitle: recipe.title.slice(0, 120),
        servings: Math.max(1, Math.min(20, servings)),
        addedBy: profile.displayName.slice(0, 80),
        calories: recipe.nutrition.calories,
      };

      if (activeCircle && user) {
        const nextSlots = { ...activeSlots, [slotKey]: entry };
        await saveCirclePlan(activeCircle.id, nextSlots, activeNotes);
        showToast(`Added "${recipe.title}" to ${activeCircle.name}.`);
      } else {
        setLocalData((prev) => ({
          ...prev,
          personalSlots: { ...prev.personalSlots, [slotKey]: entry },
        }));
        showToast(`Added "${recipe.title}" to your weekly meal plan.`);
      }
    },
    [activeCircle, user, activeSlots, activeNotes, profile.displayName, saveCirclePlan, showToast]
  );

  const applyMealPlanSlots = useCallback(
    async (
      entries: Array<{ slotKey: string; recipe: Recipe; servings: number }>,
      mode: 'replace' | 'fill_empty'
    ): Promise<number> => {
      const baseSlots: Record<string, MealPlanSlotEntry> =
        mode === 'replace' ? {} : { ...activeSlots };

      let appliedCount = 0;
      const authorLabel = profile.displayName.slice(0, 80);

      for (const item of entries) {
        if (Object.keys(baseSlots).length >= BLUEPRINT_LIMITS.MAX_PLAN_SLOTS && !baseSlots[item.slotKey]) {
          break;
        }
        if (mode === 'fill_empty' && baseSlots[item.slotKey]) {
          continue;
        }
        baseSlots[item.slotKey] = {
          recipeId: item.recipe.id,
          recipeTitle: item.recipe.title.slice(0, 120),
          servings: Math.max(1, Math.min(20, Math.round(item.servings || item.recipe.servings))),
          addedBy: authorLabel,
          calories: item.recipe.nutrition.calories,
        };
        appliedCount += 1;
      }

      if (appliedCount === 0) {
        showToast('All 21 meal slots for this week are already filled.');
        return 0;
      }

      if (activeCircle && user) {
        await saveCirclePlan(activeCircle.id, baseSlots, activeNotes);
        showToast(`Applied ${appliedCount} meals to ${activeCircle.name}'s weekly plan.`);
      } else {
        setLocalData((prev) => ({
          ...prev,
          personalSlots: baseSlots,
        }));
        showToast(`Applied ${appliedCount} meals to your weekly meal plan.`);
      }

      return appliedCount;
    },
    [activeCircle, user, activeSlots, activeNotes, profile.displayName, saveCirclePlan, showToast]
  );

  const clearMealSlot = useCallback(
    async (slotKey: string) => {
      if (activeCircle && user) {
        const nextSlots = { ...activeSlots };
        delete nextSlots[slotKey];
        await saveCirclePlan(activeCircle.id, nextSlots, activeNotes);
      } else {
        setLocalData((prev) => {
          const next = { ...prev.personalSlots };
          delete next[slotKey];
          return { ...prev, personalSlots: next };
        });
      }
    },
    [activeCircle, user, activeSlots, activeNotes, saveCirclePlan]
  );

  const addFamilyNote = useCallback(
    async (text: string) => {
      const trimmed = text.trim().slice(0, 180);
      if (!trimmed || !activeCircle || !user) return;
      const note: FamilyNote = {
        id: makeCleanId('note'),
        authorName: profile.displayName.slice(0, 60),
        text: trimmed,
        createdAtIso: new Date().toISOString(),
      };
      const nextNotes = [note, ...activeNotes].slice(0, BLUEPRINT_LIMITS.MAX_PLAN_NOTES);
      await saveCirclePlan(activeCircle.id, activeSlots, nextNotes);
    },
    [activeCircle, user, profile.displayName, activeNotes, activeSlots, saveCirclePlan]
  );

  const createMealCircle = useCallback(
    async (name: string): Promise<MealCircle | null> => {
      if (!user) {
        showToast('Please sign in to create a shared family meal circle.');
        return null;
      }
      const cleanName = name.trim().slice(0, BLUEPRINT_LIMITS.CIRCLE_NAME_MAX);
      if (cleanName.length < 2) return null;

      const inviteCode = makeInviteCode();
      const circleId = `circle_${inviteCode}`;
      const ownerName = (profile.displayName || 'Home Cook').slice(
        0,
        BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
      );

      const batch = writeBatch(db);
      batch.set(doc(db, 'mealCircles', circleId), {
        ownerId: user.uid,
        ownerName,
        name: cleanName,
        inviteCode,
        inviteOpen: true,
        memberIds: [user.uid],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'mealCircles', circleId, 'members', user.uid), {
        uid: user.uid,
        circleId,
        displayName: ownerName,
        role: 'owner',
        joinedAt: serverTimestamp(),
      });

      try {
        await batch.commit();
        // Initialize current week's meal plan document after atomic circle creation
        await setDoc(doc(db, 'mealCircles', circleId, 'plans', currentWeekDocId), {
          circleId,
          weekStart: currentWeekStart,
          slots: {},
          notes: [],
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
        setActiveCircleId(circleId);
        showToast(`Created "${cleanName}" — share invite code ${inviteCode} with family.`);
        return {
          id: circleId,
          ownerId: user.uid,
          ownerName,
          name: cleanName,
          inviteCode,
          inviteOpen: true,
          memberIds: [user.uid],
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `mealCircles/${circleId}`);
      }
    },
    [user, profile.displayName, currentWeekDocId, currentWeekStart, showToast]
  );

  const joinMealCircleByCode = useCallback(
    async (rawCode: string): Promise<{ ok: boolean; message: string }> => {
      if (!user) {
        return { ok: false, message: 'Please sign in first to join a family meal circle.' };
      }
      const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (code.length < 6) {
        return { ok: false, message: 'Enter a valid 6-character invite code.' };
      }
      const circleId = `circle_${code}`;
      const circleRef = doc(db, 'mealCircles', circleId);

      try {
        const snap = await getDoc(circleRef);
        if (!snap.exists()) {
          return { ok: false, message: `No family circle found for code ${code}.` };
        }
        const d = snap.data();
        const existingMembers: string[] = Array.isArray(d.memberIds) ? d.memberIds : [];
        if (existingMembers.includes(user.uid)) {
          setActiveCircleId(circleId);
          return { ok: true, message: `You are already a member of "${d.name}".` };
        }
        if (!d.inviteOpen) {
          return { ok: false, message: 'This family circle is currently closed to new invites.' };
        }
        if (existingMembers.length >= BLUEPRINT_LIMITS.MAX_CIRCLE_MEMBERS) {
          return { ok: false, message: 'This family circle has reached its 12-member limit.' };
        }

        const batch = writeBatch(db);
        batch.update(circleRef, {
          memberIds: [...existingMembers, user.uid],
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'mealCircles', circleId, 'members', user.uid), {
          uid: user.uid,
          circleId,
          displayName: (profile.displayName || 'Family Member').slice(
            0,
            BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
          ),
          role: 'member',
          joinedAt: serverTimestamp(),
        });
        await batch.commit();
        setActiveCircleId(circleId);
        showToast(`Joined "${d.name}"!`);
        return { ok: true, message: `Joined "${d.name}"!` };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `mealCircles/${circleId}`);
      }
    },
    [user, profile.displayName, showToast]
  );

  const leaveMealCircle = useCallback(
    async (circleId: string) => {
      if (!user) return;
      const circle = circles.find((c) => c.id === circleId);
      if (!circle || circle.ownerId === user.uid) return;

      const batch = writeBatch(db);
      batch.update(doc(db, 'mealCircles', circleId), {
        memberIds: circle.memberIds.filter((id) => id !== user.uid),
        updatedAt: serverTimestamp(),
      });
      batch.delete(doc(db, 'mealCircles', circleId, 'members', user.uid));

      try {
        await batch.commit();
        if (activeCircleId === circleId) {
          setActiveCircleId(null);
        }
        showToast(`Left "${circle.name}".`);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `mealCircles/${circleId}`);
      }
    },
    [user, circles, activeCircleId, showToast]
  );

  // 5-Star Recipe Rating Actions (Personal + Family Circle Sync)
  const rateRecipe = useCallback(
    async (
      recipeId: string,
      rawRating: number,
      options?: { cooked?: boolean; note?: string }
    ) => {
      const cleanRecipeId = sanitizeRecipeDocId(recipeId);
      const cleanRating = Math.max(1, Math.min(5, Math.round(rawRating)));
      const existingPersonal = recipeRatings[cleanRecipeId];
      const cooked = options?.cooked ?? existingPersonal?.cooked ?? true;
      const cleanNote = (options?.note ?? existingPersonal?.note ?? '')
        .trim()
        .slice(0, BLUEPRINT_LIMITS.RATING_NOTE_MAX);

      if (!user) {
        setLocalData((prev) => ({
          ...prev,
          recipeRatings: {
            ...prev.recipeRatings,
            [cleanRecipeId]: {
              recipeId: cleanRecipeId,
              userId: 'guest',
              rating: cleanRating,
              cooked,
              note: cleanNote,
              updatedAtMs: Date.now(),
            },
          },
        }));
        showToast(`Saved your ${cleanRating}-star rating.`);
        return;
      }

      const personalPath = `users/${user.uid}/recipeRatings/${cleanRecipeId}`;
      const personalRef = doc(db, 'users', user.uid, 'recipeRatings', cleanRecipeId);
      try {
        const personalSnap = await getDoc(personalRef);
        if (personalSnap.exists()) {
          await updateDoc(personalRef, {
            rating: cleanRating,
            cooked,
            note: cleanNote,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(personalRef, {
            userId: user.uid,
            recipeId: cleanRecipeId,
            rating: cleanRating,
            cooked,
            note: cleanNote,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, personalPath);
      }

      // Sync rating to each Family Circle the user belongs to so family members see live averages
      const displayName = (profile.displayName || user.displayName || 'Family Cook').slice(
        0,
        BLUEPRINT_LIMITS.DISPLAY_NAME_MAX
      );
      const memberEntry: FamilyMemberRating = {
        userId: user.uid,
        displayName,
        rating: cleanRating,
        cooked,
        note: cleanNote,
        updatedAtIso: new Date().toISOString().slice(0, 40),
      };

      for (const circle of circles) {
        const circleRatingPath = `mealCircles/${circle.id}/recipeRatings/${cleanRecipeId}`;
        const circleRatingRef = doc(db, 'mealCircles', circle.id, 'recipeRatings', cleanRecipeId);
        try {
          const snap = await getDoc(circleRatingRef);
          if (snap.exists()) {
            await updateDoc(circleRatingRef, {
              [`ratingsByUser.${user.uid}`]: memberEntry,
              updatedBy: user.uid,
              updatedAt: serverTimestamp(),
            });
          } else {
            await setDoc(circleRatingRef, {
              circleId: circle.id,
              recipeId: cleanRecipeId,
              ratingsByUser: {
                [user.uid]: memberEntry,
              },
              updatedBy: user.uid,
              updatedAt: serverTimestamp(),
            });
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, circleRatingPath);
        }
      }

      showToast(
        circles.length > 0
          ? `Shared your ${cleanRating}-star rating with family.`
          : `Saved your ${cleanRating}-star rating.`
      );
    },
    [user, profile.displayName, circles, recipeRatings, showToast]
  );

  const removeRecipeRating = useCallback(
    async (recipeId: string) => {
      const cleanRecipeId = sanitizeRecipeDocId(recipeId);
      if (!user) {
        setLocalData((prev) => {
          const next = { ...prev.recipeRatings };
          delete next[cleanRecipeId];
          return { ...prev, recipeRatings: next };
        });
        showToast('Removed your recipe rating.');
        return;
      }

      const personalPath = `users/${user.uid}/recipeRatings/${cleanRecipeId}`;
      try {
        await deleteDoc(doc(db, 'users', user.uid, 'recipeRatings', cleanRecipeId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, personalPath);
      }

      for (const circle of circles) {
        const circleRatingPath = `mealCircles/${circle.id}/recipeRatings/${cleanRecipeId}`;
        const circleRatingRef = doc(db, 'mealCircles', circle.id, 'recipeRatings', cleanRecipeId);
        try {
          const snap = await getDoc(circleRatingRef);
          if (snap.exists()) {
            const data = snap.data();
            if (data.ratingsByUser && Object.prototype.hasOwnProperty.call(data.ratingsByUser, user.uid)) {
              await updateDoc(circleRatingRef, {
                [`ratingsByUser.${user.uid}`]: deleteField(),
                updatedBy: user.uid,
                updatedAt: serverTimestamp(),
              });
            }
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, circleRatingPath);
        }
      }

      showToast('Removed your recipe rating.');
    },
    [user, circles, showToast]
  );

  const subscribeToCircleRecipeRatings = useCallback(
    (
      circleId: string,
      recipeId: string,
      onUpdate: (ratings: FamilyMemberRating[]) => void
    ): (() => void) => {
      if (!user || !circleId) {
        onUpdate([]);
        return () => {};
      }
      const cleanRecipeId = sanitizeRecipeDocId(recipeId);
      const path = `mealCircles/${circleId}/recipeRatings/${cleanRecipeId}`;
      const ratingRef = doc(db, 'mealCircles', circleId, 'recipeRatings', cleanRecipeId);

      return onSnapshot(
        ratingRef,
        (snap) => {
          if (!snap.exists()) {
            onUpdate([]);
            return;
          }
          const data = snap.data();
          const map = data.ratingsByUser;
          if (!map || typeof map !== 'object') {
            onUpdate([]);
            return;
          }
          const entries: FamilyMemberRating[] = Object.values(map)
            .filter(
              (item): item is FamilyMemberRating =>
                Boolean(item) &&
                typeof item === 'object' &&
                typeof (item as FamilyMemberRating).rating === 'number' &&
                (item as FamilyMemberRating).rating >= 1 &&
                (item as FamilyMemberRating).rating <= 5
            )
            .sort((a, b) => (b.updatedAtIso || '').localeCompare(a.updatedAtIso || ''));
          onUpdate(entries);
        },
        (err) => handleFirestoreError(err, OperationType.GET, path)
      );
    },
    [user]
  );

  const signIn = useCallback(async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in — syncing recipes, groceries, and meal plans across devices.');
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (!message.includes('popup-closed-by-user')) {
        showToast('Could not complete Google sign-in. Please try again.');
      }
    }
  }, [showToast]);

  const signOut = useCallback(async () => {
    await signOutUser();
    showToast('Signed out. Offline local kitchen mode remains ready.');
  }, [showToast]);

  const value: KitchenDataContextValue = {
    user,
    authReady,
    syncStatus,
    toastMessage,
    showToast,
    signIn,
    signOut,
    profile,
    toggleFavorite,
    togglePantryIngredient,
    addCustomPantryIngredient,
    clearPantryIngredients,
    toggleDietaryPreference,
    clearDietaryPreferences,
    updateNutritionGoals,
    toggleLargeTextMode,
    updateDailyReminder,
    allRecipes,
    sharedRecipes,
    createSharedRecipe,
    deleteSharedRecipe,
    groceryItems,
    addGroceryItem,
    addBulkGroceryItems,
    generateGroceriesFromRecipes,
    toggleGroceryChecked,
    setAisleChecked,
    updateGroceryCategory,
    autoCategorizeAllGroceries,
    removeGroceryItem,
    clearCheckedGroceries,
    nutritionLogs,
    logNutritionEntry,
    deleteNutritionLog,
    recipeCollections,
    createRecipeCollection,
    updateRecipeCollection,
    deleteRecipeCollection,
    toggleRecipeInCollection,
    removeRecipeFromCollection,
    recipeRatings,
    rateRecipe,
    removeRecipeRating,
    subscribeToCircleRecipeRatings,
    currentWeekStart,
    circles,
    activeCircleId,
    setActiveCircleId,
    activeCircle,
    activeCircleMembers,
    activeSlots,
    activeNotes,
    assignMealSlot,
    applyMealPlanSlots,
    clearMealSlot,
    addFamilyNote,
    createMealCircle,
    joinMealCircleByCode,
    leaveMealCircle,
  };

  return <KitchenDataContext.Provider value={value}>{children}</KitchenDataContext.Provider>;
};

export function useKitchenData() {
  const ctx = useContext(KitchenDataContext);
  if (!ctx) {
    throw new Error('useKitchenData must be used inside KitchenDataProvider');
  }
  return ctx;
}
