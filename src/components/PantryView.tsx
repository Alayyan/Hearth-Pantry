import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  Plus,
  Search,
  ShoppingBasket,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useKitchenData } from '../context/KitchenDataContext';
import { matchRecipeToPantry } from '../data/recipes';
import {
  buildRestockSuggestions,
  type RestockIngredientSuggestion,
} from '../data/restockSuggestions';
import { getRecipeSubstitutions } from '../data/substitutions';
import { BLUEPRINT_LIMITS, type GroceryCategory, type Recipe } from '../types';

interface PantryViewProps {
  onSelectRecipe: (recipe: Recipe, openCookMode?: boolean) => void;
  onBrowseReadyRecipes: () => void;
  onGoToGroceries: () => void;
}

const QUICK_STAPLES_BY_GROUP: Array<{ group: string; items: string[] }> = [
  {
    group: 'Produce',
    items: [
      'Garlic',
      'Lemon',
      'Spinach',
      'Tomatoes',
      'Kale',
      'Avocado',
      'Broccoli',
      'Mushrooms',
      'Carrots',
      'Sweet Potato',
      'Potatoes',
      'Cucumber',
      'Asparagus',
      'Blueberries',
    ],
  },
  {
    group: 'Proteins & Dairy',
    items: ['Eggs', 'Chicken', 'Salmon', 'Greek Yogurt', 'Milk'],
  },
  {
    group: 'Pantry & Grains',
    items: [
      'Olive Oil',
      'Chickpeas',
      'Oats',
      'Quinoa',
      'Lentils',
      'Black Beans',
      'Rice',
      'Broth',
      'Walnuts',
      'Chia Seeds',
      'Maple Syrup',
    ],
  },
  {
    group: 'Herbs & Spices',
    items: ['Salt', 'Dill', 'Basil', 'Rosemary', 'Parsley', 'Cinnamon', 'Turmeric', 'Paprika'],
  },
];

export const PantryView: React.FC<PantryViewProps> = ({
  onSelectRecipe,
  onBrowseReadyRecipes,
  onGoToGroceries,
}) => {
  const {
    profile,
    allRecipes,
    nutritionLogs,
    groceryItems,
    activeSlots,
    addGroceryItem,
    addCustomPantryIngredient,
    togglePantryIngredient,
    clearPantryIngredients,
    showToast,
  } = useKitchenData();

  const [newIngredient, setNewIngredient] = useState('');
  const [inventorySearch, setInventorySearch] = useState('');
  const [includeFavoritesAndPlan, setIncludeFavoritesAndPlan] = useState(false);
  const [restockCategory, setRestockCategory] = useState<'All' | GroceryCategory>('All');
  const [showAllRestock, setShowAllRestock] = useState(false);

  const pantryCount = profile.pantryIngredients.length;
  const atLimit = pantryCount >= BLUEPRINT_LIMITS.MAX_PANTRY;

  const restockData = useMemo(
    () =>
      buildRestockSuggestions({
        allRecipes,
        nutritionLogs,
        pantryIngredients: profile.pantryIngredients,
        groceryItems,
        favoriteRecipeIds: profile.favoriteRecipeIds,
        activeSlots,
        includeFavoritesAndPlan,
      }),
    [
      allRecipes,
      nutritionLogs,
      profile.pantryIngredients,
      groceryItems,
      profile.favoriteRecipeIds,
      activeSlots,
      includeFavoritesAndPlan,
    ]
  );

  const restockCategories = useMemo(() => {
    const set = new Set<GroceryCategory>();
    for (const s of restockData.suggestions) set.add(s.category);
    return Array.from(set);
  }, [restockData.suggestions]);

  const filteredRestock = useMemo(() => {
    if (restockCategory === 'All') return restockData.suggestions;
    return restockData.suggestions.filter((s) => s.category === restockCategory);
  }, [restockData.suggestions, restockCategory]);

  const visibleRestock = showAllRestock ? filteredRestock : filteredRestock.slice(0, 6);
  const unaddedRestockCount = useMemo(
    () => filteredRestock.filter((s) => !s.alreadyOnGroceryList).length,
    [filteredRestock]
  );

  const filteredInventory = useMemo(() => {
    const q = inventorySearch.trim().toLowerCase();
    if (!q) return profile.pantryIngredients;
    return profile.pantryIngredients.filter((item) => item.toLowerCase().includes(q));
  }, [profile.pantryIngredients, inventorySearch]);

  const recipeReadiness = useMemo(() => {
    const scored = allRecipes.map((recipe) => {
      const match = matchRecipeToPantry(recipe, profile.pantryIngredients);
      const subs = getRecipeSubstitutions(
        recipe,
        profile.pantryIngredients,
        profile.dietaryPreferences,
        match
      );
      return { recipe, match, subs };
    });

    const cookNow = scored.filter(
      ({ match }) => match.totalCount > 0 && match.missingIngredients.length === 0
    );
    const withSwaps = scored.filter(
      ({ match, subs }) => match.missingIngredients.length > 0 && subs.completableWithSwaps
    );
    const almostReady = scored
      .filter(
        ({ match, subs }) =>
          match.missingIngredients.length > 0 &&
          !subs.completableWithSwaps &&
          subs.unmatchedMissing.length <= 2
      )
      .sort((a, b) => a.subs.unmatchedMissing.length - b.subs.unmatchedMissing.length);

    return { cookNow, withSwaps, almostReady };
  }, [allRecipes, profile.pantryIngredients, profile.dietaryPreferences]);

  const handleManualAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = newIngredient.trim();
    if (!raw) return;

    // Support comma-separated quick entry (e.g. "garlic, eggs, spinach")
    const entries = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    let addedCount = 0;
    for (const item of entries) {
      const exists = profile.pantryIngredients.some(
        (p) => p.toLowerCase() === item.toLowerCase()
      );
      if (!exists && pantryCount + addedCount < BLUEPRINT_LIMITS.MAX_PANTRY) {
        await addCustomPantryIngredient(item);
        addedCount += 1;
      }
    }

    if (addedCount > 0) {
      showToast(
        addedCount === 1
          ? `Added "${entries[0]}" to your pantry.`
          : `Added ${addedCount} ingredients to your pantry.`
      );
    } else if (atLimit) {
      showToast(`Pantry limit of ${BLUEPRINT_LIMITS.MAX_PANTRY} items reached.`);
    } else {
      showToast(`"${raw}" is already in your pantry.`);
    }
    setNewIngredient('');
  };

  const handleAddAllForRecipe = async (recipe: Recipe) => {
    const missing = matchRecipeToPantry(recipe, profile.pantryIngredients).missingIngredients;
    if (missing.length === 0) return;
    for (const ing of recipe.ingredients) {
      const label = ing.pantryKey || ing.name;
      const alreadyIn = profile.pantryIngredients.some(
        (p) => p.toLowerCase() === label.toLowerCase()
      );
      if (!alreadyIn) {
        await addCustomPantryIngredient(label);
      }
    }
    showToast(`Updated pantry with ingredients for ${recipe.title}.`);
  };

  const handleAddRestockToGroceries = async (item: RestockIngredientSuggestion) => {
    const sourceTitles = item.neededBy
      .slice(0, 2)
      .map((u) => u.recipe.title)
      .join(', ');
    await addGroceryItem({
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      category: item.category,
      recipeSource: sourceTitles || 'Frequent recipes',
    });
    showToast(`Added ${item.name} (${item.quantityLabel}) to your grocery list.`);
  };

  const handleAddAllRestockToGroceries = async () => {
    const toAdd = filteredRestock.filter((s) => !s.alreadyOnGroceryList).slice(0, 12);
    if (toAdd.length === 0) return;
    for (const item of toAdd) {
      const sourceTitles = item.neededBy
        .slice(0, 2)
        .map((u) => u.recipe.title)
        .join(', ');
      await addGroceryItem({
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        category: item.category,
        recipeSource: sourceTitles || 'Frequent recipes',
      });
    }
    showToast(`Added ${toAdd.length} restock ingredients to your grocery list.`);
  };

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#CBD5E1] pb-6">
        <div className="space-y-2">
          <p className="text-sm font-medium text-[#047857] font-mono tabular-nums">
            {pantryCount} / {BLUEPRINT_LIMITS.MAX_PANTRY} ingredients stocked ·{' '}
            {recipeReadiness.cookNow.length} ready to cook now
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F172A]">
            Kitchen Pantry Inventory
          </h1>
          <p className="text-base text-[#334155] max-w-2xl">
            Add what is in your refrigerator, freezer, or cupboards. The recipe browser automatically highlights dishes you can cook right away and skips stocked items on your grocery list.
          </p>
        </div>

        <button
          type="button"
          onClick={onBrowseReadyRecipes}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] transition-colors whitespace-nowrap"
        >
          <span>See Matching Recipes</span>
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      </div>

      {/* Suggested Ingredients to Buy (Based on Frequently Cooked / Go-To Recipes) */}
      <section
        aria-labelledby="restock-suggestions-heading"
        className="bg-white border border-[#CBD5E1] rounded-2xl p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#CBD5E1] pb-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#334155]">
              <span className="font-medium text-[#047857]">Smart Restock</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {restockData.cookedIncompleteRecipeCount > 0 && !includeFavoritesAndPlan
                  ? `From ${restockData.cookedIncompleteRecipeCount} frequently cooked ${
                      restockData.cookedIncompleteRecipeCount === 1 ? 'recipe' : 'recipes'
                    } missing items`
                  : restockData.usedFallbackSource
                    ? `From ${restockData.totalIncompleteTrackedRecipes} planned & favorite ${
                        restockData.totalIncompleteTrackedRecipes === 1 ? 'recipe' : 'recipes'
                      }`
                    : `From ${restockData.totalIncompleteTrackedRecipes} cooked, planned & favorite recipes`}
              </span>
            </div>
            <h2
              id="restock-suggestions-heading"
              className="font-serif text-xl sm:text-2xl font-semibold text-[#0F172A]"
            >
              Suggested Ingredients to Buy
            </h2>
            <p className="text-sm text-[#334155] max-w-2xl">
              {restockData.usedFallbackSource
                ? 'Showing missing items for your planned and favorite meals. Log cooked meals in the Nutrition tab to rank restocks by your exact cooking frequency.'
                : 'Prioritized by how often you cook each recipe and how many meals a single restock unlocks right away.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {restockData.cookedIncompleteRecipeCount > 0 && (
              <div
                className="inline-flex p-1 bg-[#EAEFF7] rounded-lg"
                role="group"
                aria-label="Restock suggestion source"
              >
                <button
                  type="button"
                  onClick={() => setIncludeFavoritesAndPlan(false)}
                  className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    !includeFavoritesAndPlan
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-[#334155] hover:text-[#0F172A]'
                  }`}
                >
                  Most Cooked
                </button>
                <button
                  type="button"
                  onClick={() => setIncludeFavoritesAndPlan(true)}
                  className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    includeFavoritesAndPlan
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-[#334155] hover:text-[#0F172A]'
                  }`}
                >
                  Include Plan &amp; Favorites
                </button>
              </div>
            )}

            {unaddedRestockCount > 0 && (
              <button
                type="button"
                onClick={() => void handleAddAllRestockToGroceries()}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] transition-colors whitespace-nowrap"
              >
                <ShoppingBasket className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Add {Math.min(12, unaddedRestockCount)} to Grocery List</span>
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Tabs (only when multiple categories exist) */}
        {restockCategories.length > 1 && (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter restock by category">
            <button
              type="button"
              onClick={() => setRestockCategory('All')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                restockCategory === 'All'
                  ? 'bg-[#0F172A] border-[#0F172A] text-white'
                  : 'bg-[#F6F7FB] border-[#CBD5E1] text-[#0F172A] hover:border-[#0F172A]'
              }`}
            >
              All ({restockData.suggestions.length})
            </button>
            {restockCategories.map((cat) => {
              const count = restockData.suggestions.filter((s) => s.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setRestockCategory(cat)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                    restockCategory === cat
                      ? 'bg-[#0F172A] border-[#0F172A] text-white'
                      : 'bg-[#F6F7FB] border-[#CBD5E1] text-[#0F172A] hover:border-[#0F172A]'
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        )}

        {filteredRestock.length === 0 ? (
          <div className="py-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-base font-medium text-[#0F172A]">
                {restockData.hasCookedHistory ||
                profile.favoriteRecipeIds.length > 0 ||
                Object.keys(activeSlots).length > 0
                  ? 'You are fully stocked for all your frequent and planned recipes.'
                  : 'No restock suggestions yet.'}
              </p>
              <p className="text-sm text-[#334155]">
                {restockData.hasCookedHistory ||
                profile.favoriteRecipeIds.length > 0 ||
                Object.keys(activeSlots).length > 0
                  ? 'Everything needed for your most-cooked dishes is already in your pantry.'
                  : 'Log meals as you cook them, save favorites, or schedule meals in your weekly plan to surface smart buy suggestions here.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onBrowseReadyRecipes}
              className="min-h-[42px] px-4 py-2 rounded-lg border border-[#CBD5E1] text-sm font-medium text-[#0F172A] hover:border-[#047857] whitespace-nowrap"
            >
              Explore Recipes
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <ul className="divide-y divide-[#CBD5E1]">
              {visibleRestock.map((item) => (
                <li
                  key={item.key}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                      <span className="text-base font-semibold text-[#0F172A]">{item.name}</span>
                      <span className="text-xs font-mono tabular-nums text-[#334155]">
                        {item.quantityLabel}
                      </span>
                      <span className="text-xs text-[#334155]" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs text-[#334155]">{item.category}</span>
                      {item.totalCookCount > 0 && (
                        <>
                          <span className="text-xs text-[#334155]" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs font-mono tabular-nums font-medium text-[#047857]">
                            Cooked {item.totalCookCount}×
                          </span>
                        </>
                      )}
                      {item.unlocksCount > 0 && (
                        <>
                          <span className="text-xs text-[#334155]" aria-hidden="true">
                            ·
                          </span>
                          <span className="text-xs font-semibold text-[#047857]">
                            Unlocks {item.unlocksCount}{' '}
                            {item.unlocksCount === 1 ? 'recipe' : 'recipes'} now
                          </span>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#334155]">
                      <span>Missing from:</span>
                      {item.neededBy.slice(0, 3).map((usage, idx) => (
                        <React.Fragment key={usage.recipe.id}>
                          {idx > 0 && <span aria-hidden="true">·</span>}
                          <button
                            type="button"
                            onClick={() => onSelectRecipe(usage.recipe, false)}
                            className="text-left text-[#0F172A] hover:text-[#047857] hover:underline font-medium"
                          >
                            {usage.recipe.title}
                            <span className="text-[#334155] font-normal font-mono tabular-nums ml-1">
                              {usage.cookedCount > 0
                                ? `(${usage.cookedCount}×)`
                                : usage.inMealPlan
                                  ? '(planned)'
                                  : '(favorite)'}
                            </span>
                          </button>
                        </React.Fragment>
                      ))}
                      {item.neededBy.length > 3 && (
                        <span className="font-mono tabular-nums">
                          +{item.neededBy.length - 3} more
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.alreadyOnGroceryList ? (
                      <button
                        type="button"
                        onClick={onGoToGroceries}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg bg-[#ECFDF5] border border-[#047857]/30 text-xs font-medium text-[#047857] hover:border-[#047857] transition-colors whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>On Grocery List</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleAddRestockToGroceries(item)}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-[#047857] bg-white text-xs font-medium text-[#047857] hover:bg-[#047857] hover:text-white transition-colors whitespace-nowrap"
                      >
                        <ShoppingBasket className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Add to Groceries</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={atLimit}
                      onClick={async () => {
                        await addCustomPantryIngredient(item.name);
                        showToast(`Marked "${item.name}" as stocked in your pantry.`);
                      }}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F6F7FB] text-xs font-medium text-[#0F172A] hover:border-[#0F172A] disabled:opacity-45 transition-colors whitespace-nowrap"
                    >
                      I Have It
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {filteredRestock.length > 6 ? (
                <button
                  type="button"
                  onClick={() => setShowAllRestock((prev) => !prev)}
                  className="text-xs font-semibold text-[#047857] hover:underline"
                >
                  {showAllRestock
                    ? 'Show top 6 suggestions'
                    : `Show all ${filteredRestock.length} suggested ingredients →`}
                </button>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={onGoToGroceries}
                className="text-xs font-medium text-[#334155] hover:text-[#047857] whitespace-nowrap"
              >
                Open Grocery List →
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Main 2-Column Pantry Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Manual Add + Your Stocked Inventory */}
        <div className="lg:col-span-7 space-y-6">
          {/* Manual Add Form */}
          <form
            onSubmit={handleManualAdd}
            className="bg-white border border-[#CBD5E1] rounded-2xl p-6 space-y-4"
          >
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
                Add Ingredients to Your Pantry
              </h2>
              <p className="text-sm text-[#334155] mt-1">
                Type an ingredient name—or separate several with commas (for example: <span className="text-[#0F172A]">Salmon, Asparagus, Dill</span>).
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <label htmlFor="pantry-add-input" className="sr-only">
                Ingredient name
              </label>
              <input
                id="pantry-add-input"
                type="text"
                maxLength={120}
                disabled={atLimit}
                value={newIngredient}
                onChange={(e) => setNewIngredient(e.target.value)}
                placeholder="Enter ingredient (e.g., Chicken, Garlic, Spinach)..."
                className="flex-1 min-h-[48px] rounded-xl border border-[#CBD5E1] bg-[#F6F7FB] px-4 text-base text-[#0F172A] placeholder:text-[#334155]/75 focus:bg-white focus:border-[#047857]"
              />
              <button
                type="submit"
                disabled={atLimit || !newIngredient.trim()}
                className="inline-flex items-center justify-center gap-2 min-h-[48px] px-5 py-2.5 rounded-xl bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] disabled:opacity-45 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Add to Pantry</span>
              </button>
            </div>
          </form>

          {/* Current Inventory List */}
          <section className="bg-white border border-[#CBD5E1] rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#CBD5E1] pb-4">
              <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
                Your Stocked Ingredients ({pantryCount})
              </h2>
              {pantryCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    void clearPantryIngredients();
                    showToast('Cleared all pantry items.');
                  }}
                  className="text-sm font-medium text-[#BE123C] hover:underline whitespace-nowrap"
                >
                  Clear All
                </button>
              )}
            </div>

            {pantryCount > 6 && (
              <div className="relative">
                <Search
                  className="w-4 h-4 text-[#334155] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={inventorySearch}
                  onChange={(e) => setInventorySearch(e.target.value)}
                  placeholder="Filter your stocked ingredients..."
                  aria-label="Filter pantry inventory"
                  className="w-full min-h-[42px] pl-10 pr-10 rounded-lg border border-[#CBD5E1] text-sm text-[#0F172A]"
                />
                {inventorySearch && (
                  <button
                    type="button"
                    onClick={() => setInventorySearch('')}
                    aria-label="Clear pantry search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#334155] hover:text-[#0F172A]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}

            {pantryCount === 0 ? (
              <div className="py-8 text-center space-y-2">
                <p className="text-base font-medium text-[#0F172A]">
                  Your pantry inventory is currently empty.
                </p>
                <p className="text-sm text-[#334155] max-w-md mx-auto">
                  Add ingredients above or tap common kitchen staples on the right to instantly see which recipes you can cook today.
                </p>
              </div>
            ) : filteredInventory.length === 0 ? (
              <p className="text-sm text-[#334155] py-6 text-center">
                No stocked ingredients match &ldquo;{inventorySearch}&rdquo;.
              </p>
            ) : (
              <ul className="divide-y divide-[#CBD5E1]">
                {filteredInventory.map((ingredient) => (
                  <li
                    key={ingredient}
                    className="py-2.5 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Check className="w-4 h-4 text-[#047857] shrink-0" aria-hidden="true" />
                      <span className="text-base font-medium text-[#0F172A] truncate">
                        {ingredient}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void togglePantryIngredient(ingredient);
                        showToast(`Removed "${ingredient}" from pantry.`);
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-medium text-[#334155] hover:text-[#BE123C] hover:bg-[#FFF1F2] transition-colors whitespace-nowrap shrink-0"
                      aria-label={`Remove ${ingredient} from pantry`}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right Column: Quick-Tap Kitchen Staples + Live Ready-to-Cook Recipes */}
        <div className="lg:col-span-5 space-y-6">
          {/* Live Ready-to-Cook Spotlight */}
          <section className="bg-white border border-[#CBD5E1] rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-3 border-b border-[#CBD5E1] pb-3.5">
              <div className="flex items-center gap-2">
                <UtensilsCrossed className="w-5 h-5 text-[#047857]" aria-hidden="true" />
                <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
                  What You Can Cook Now
                </h2>
              </div>
              <span className="font-mono tabular-nums text-xs font-medium text-[#047857]">
                {recipeReadiness.cookNow.length} exact · {recipeReadiness.withSwaps.length} with swaps
              </span>
            </div>

            {recipeReadiness.cookNow.length === 0 &&
            recipeReadiness.withSwaps.length === 0 &&
            recipeReadiness.almostReady.length === 0 ? (
              <p className="text-sm text-[#334155] leading-relaxed">
                Stock a few more staples below to unlock instant recipe matches and pantry substitution suggestions.
              </p>
            ) : (
              <div className="space-y-4">
                {recipeReadiness.cookNow.length > 0 && (
                  <div className="space-y-2.5">
                    <p className="text-xs font-semibold text-[#047857]">
                      All ingredients on hand ({recipeReadiness.cookNow.length})
                    </p>
                    <ul className="divide-y divide-[#CBD5E1]">
                      {recipeReadiness.cookNow.slice(0, 6).map(({ recipe }) => (
                        <li key={recipe.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onSelectRecipe(recipe, false)}
                              className="text-left text-sm font-semibold text-[#0F172A] hover:text-[#047857] truncate block w-full"
                            >
                              {recipe.title}
                            </button>
                            <p className="text-xs text-[#334155] font-mono tabular-nums">
                              {recipe.cuisine} · {recipe.prepMinutes + recipe.cookMinutes} min · {recipe.nutrition.calories} kcal
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectRecipe(recipe, true)}
                            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#047857] text-white text-xs font-medium hover:bg-[#065F46] whitespace-nowrap shrink-0"
                          >
                            Cook Now
                          </button>
                        </li>
                      ))}
                    </ul>
                    {recipeReadiness.cookNow.length > 6 && (
                      <button
                        type="button"
                        onClick={onBrowseReadyRecipes}
                        className="text-xs font-semibold text-[#047857] hover:underline"
                      >
                        Browse all {recipeReadiness.cookNow.length.toLocaleString()} exact-match recipes →
                      </button>
                    )}
                  </div>
                )}

                {recipeReadiness.withSwaps.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-[#CBD5E1]">
                    <p className="text-xs font-semibold text-[#047857] flex items-center gap-1.5">
                      <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Completable with pantry swaps ({recipeReadiness.withSwaps.length})</span>
                    </p>
                    <ul className="divide-y divide-[#CBD5E1]">
                      {recipeReadiness.withSwaps.slice(0, 6).map(({ recipe, subs }) => (
                        <li key={recipe.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onSelectRecipe(recipe, false)}
                              className="text-left text-sm font-semibold text-[#0F172A] hover:text-[#047857] truncate block w-full"
                            >
                              {recipe.title}
                            </button>
                            <p className="text-xs text-[#334155] truncate">
                              Use{' '}
                              {subs.swaps
                                .map(
                                  (s) =>
                                    `${s.pantrySubstitute} for ${
                                      s.originalIngredient.pantryKey || s.originalIngredient.name
                                    }`
                                )
                                .join(', ')}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectRecipe(recipe, false)}
                            className="min-h-[36px] px-3 py-1 rounded-lg border border-[#047857] text-xs font-medium text-[#047857] hover:bg-[#047857] hover:text-white transition-colors whitespace-nowrap shrink-0"
                          >
                            View Swaps
                          </button>
                        </li>
                      ))}
                    </ul>
                    {recipeReadiness.withSwaps.length > 6 && (
                      <button
                        type="button"
                        onClick={onBrowseReadyRecipes}
                        className="text-xs font-semibold text-[#047857] hover:underline"
                      >
                        Browse all {recipeReadiness.withSwaps.length.toLocaleString()} swap-ready recipes →
                      </button>
                    )}
                  </div>
                )}

                {recipeReadiness.almostReady.length > 0 && (
                  <div className="space-y-2.5 pt-2 border-t border-[#CBD5E1]">
                    <p className="text-xs font-semibold text-[#334155]">
                      Missing 1–2 ingredients ({recipeReadiness.almostReady.length})
                    </p>
                    <ul className="divide-y divide-[#CBD5E1]">
                      {recipeReadiness.almostReady.slice(0, 4).map(({ recipe, subs }) => (
                        <li key={recipe.id} className="py-2.5 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => onSelectRecipe(recipe, false)}
                              className="text-left text-sm font-medium text-[#0F172A] hover:text-[#047857] truncate block w-full"
                            >
                              {recipe.title}
                            </button>
                            <p className="text-xs text-[#334155] truncate">
                              Missing: {subs.unmatchedMissing.join(', ')}
                              {subs.swaps.length > 0
                                ? ` · Can swap ${subs.swaps[0].pantrySubstitute}`
                                : ''}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleAddAllForRecipe(recipe)}
                            className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#0F172A] hover:border-[#047857] whitespace-nowrap shrink-0"
                          >
                            I have these
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Quick-Add Staples Checklist */}
          <section className="bg-white border border-[#CBD5E1] rounded-2xl p-6 space-y-5">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
                Quick-Add Common Staples
              </h2>
              <p className="text-sm text-[#334155]">
                Tap any ingredient to toggle it in or out of your kitchen inventory.
              </p>
            </div>

            <div className="space-y-4">
              {QUICK_STAPLES_BY_GROUP.map((section) => (
                <div key={section.group} className="space-y-2">
                  <h3 className="text-xs font-semibold text-[#334155]">{section.group}</h3>
                  <div className="flex flex-wrap gap-2">
                    {section.items.map((item) => {
                      const stocked = profile.pantryIngredients.some(
                        (p) => p.toLowerCase() === item.toLowerCase()
                      );
                      return (
                        <button
                          key={item}
                          type="button"
                          aria-pressed={stocked}
                          onClick={() => void togglePantryIngredient(item)}
                          className={`min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap ${
                            stocked
                              ? 'bg-[#047857] border-[#047857] text-white'
                              : 'bg-[#F6F7FB] border-[#CBD5E1] text-[#0F172A] hover:border-[#047857]'
                          }`}
                        >
                          {stocked ? `✓ ${item}` : `+ ${item}`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
