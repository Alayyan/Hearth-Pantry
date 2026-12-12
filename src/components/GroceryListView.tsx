import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  Check,
  Heart,
  Layers,
  List,
  ListPlus,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useKitchenData } from '../context/KitchenDataContext';
import {
  AISLE_METADATA,
  AISLE_ORDER,
  categorizeIngredientByAisle,
  parseQuickGroceryLine,
} from '../data/aisleCategorizer';
import { formatQuantity } from '../data/recipes';
import type { GroceryCategory, GroceryItem, Recipe } from '../types';

type AisleSelection = 'auto' | GroceryCategory;
type ViewMode = 'aisle' | 'all';
type AddMode = 'single' | 'paste';

export const GroceryListView: React.FC = () => {
  const {
    groceryItems,
    allRecipes,
    activeSlots,
    profile,
    addGroceryItem,
    addBulkGroceryItems,
    generateGroceriesFromRecipes,
    toggleGroceryChecked,
    setAisleChecked,
    updateGroceryCategory,
    autoCategorizeAllGroceries,
    removeGroceryItem,
    clearCheckedGroceries,
    showToast,
  } = useKitchenData();

  const [addMode, setAddMode] = useState<AddMode>('single');
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState('item');
  const [aisleSelection, setAisleSelection] = useState<AisleSelection>('auto');

  const [pasteInput, setPasteInput] = useState('');
  const [excludePantry, setExcludePantry] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('aisle');
  const [selectedAisleFilter, setSelectedAisleFilter] = useState<'all' | GroceryCategory>('all');
  const [hideChecked, setHideChecked] = useState(false);

  // Live automatic aisle detection as the user types an ingredient
  const liveDetection = useMemo(() => categorizeIngredientByAisle(name), [name]);
  const effectiveAisle: GroceryCategory =
    aisleSelection === 'auto' ? liveDetection.aisle : aisleSelection;

  // Live parsed preview for multi-line quick paste
  const parsedPasteItems = useMemo(() => {
    return pasteInput
      .split('\n')
      .map((line) => parseQuickGroceryLine(line))
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .slice(0, 100);
  }, [pasteInput]);

  // Count how many existing items could be moved to a better-fitting aisle
  const misplacedCount = useMemo(() => {
    let count = 0;
    for (const item of groceryItems) {
      const { aisle } = categorizeIngredientByAisle(item.name, item.category);
      if (aisle !== item.category) count += 1;
    }
    return count;
  }, [groceryItems]);

  const grouped = useMemo(() => {
    const map = new Map<GroceryCategory, GroceryItem[]>();
    for (const aisle of AISLE_ORDER) {
      map.set(aisle, []);
    }
    for (const item of groceryItems) {
      const list = map.get(item.category) || map.get('Other')!;
      list.push(item);
    }
    for (const list of map.values()) {
      list.sort((a, b) => Number(a.checked) - Number(b.checked) || a.name.localeCompare(b.name));
    }
    return map;
  }, [groceryItems]);

  const populatedAisles = useMemo(
    () => AISLE_ORDER.filter((aisle) => (grouped.get(aisle)?.length || 0) > 0),
    [grouped]
  );

  // Reset active aisle filter if that aisle becomes empty
  const activeAisleFilter: 'all' | GroceryCategory =
    selectedAisleFilter !== 'all' && !populatedAisles.includes(selectedAisleFilter)
      ? 'all'
      : selectedAisleFilter;

  const visibleAisles = useMemo(() => {
    const base =
      activeAisleFilter === 'all'
        ? populatedAisles
        : populatedAisles.filter((a) => a === activeAisleFilter);
    if (!hideChecked) return base;
    return base.filter((aisle) => (grouped.get(aisle) || []).some((i) => !i.checked));
  }, [activeAisleFilter, populatedAisles, hideChecked, grouped]);

  const flatSortedItems = useMemo(() => {
    const aisleRank = new Map<GroceryCategory, number>(
      AISLE_ORDER.map((aisle, idx) => [aisle, idx])
    );
    return groceryItems
      .filter((item) => (!hideChecked || !item.checked))
      .sort((a, b) => {
        const checkedDiff = Number(a.checked) - Number(b.checked);
        if (checkedDiff !== 0) return checkedDiff;
        const aisleDiff = (aisleRank.get(a.category) ?? 99) - (aisleRank.get(b.category) ?? 99);
        if (aisleDiff !== 0) return aisleDiff;
        return a.name.localeCompare(b.name);
      });
  }, [groceryItems, hideChecked]);

  const remainingCount = groceryItems.filter((i) => !i.checked).length;
  const checkedCount = groceryItems.filter((i) => i.checked).length;

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const assigned = await addGroceryItem({
      name,
      quantity: Number(quantity) || 1,
      unit: unit.trim() || 'item',
      category: aisleSelection === 'auto' ? undefined : aisleSelection,
      recipeSource: 'Manual item',
    });
    if (assigned) {
      showToast(`Added "${name.trim()}" to ${assigned}.`);
    }
    setName('');
    setQuantity(1);
    setUnit('item');
    setAisleSelection('auto');
  };

  const handleAddPasted = async (e: React.FormEvent) => {
    e.preventDefault();
    if (parsedPasteItems.length === 0) return;
    await addBulkGroceryItems(
      parsedPasteItems.map((p) => ({
        name: p.name,
        quantity: p.quantity,
        unit: p.unit,
        category: p.category,
        recipeSource: 'Quick paste',
      }))
    );
    setPasteInput('');
    setAddMode('single');
  };

  const handleGenerateFromWeek = async () => {
    const recipeMap = new Map<string, Recipe>(allRecipes.map((r) => [r.id, r]));
    const entries: Array<{ recipe: Recipe; servingsMultiplier: number }> = [];
    for (const slot of Object.values(activeSlots)) {
      const recipe = recipeMap.get(slot.recipeId);
      if (recipe) {
        entries.push({ recipe, servingsMultiplier: slot.servings / recipe.servings });
      }
    }
    await generateGroceriesFromRecipes(entries, excludePantry);
  };

  const handleGenerateFromFavorites = async () => {
    const entries = allRecipes
      .filter((r) => profile.favoriteRecipeIds.includes(r.id))
      .map((recipe) => ({ recipe, servingsMultiplier: 1 }));
    await generateGroceriesFromRecipes(entries, excludePantry);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#CBD5E1] pb-6">
        <div className="space-y-2">
          <p className="text-sm font-medium text-[#047857] font-mono tabular-nums">
            {remainingCount} remaining · {checkedCount} in basket · {populatedAisles.length}{' '}
            {populatedAisles.length === 1 ? 'aisle' : 'aisles'}
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F172A]">
            Grocery List
          </h1>
          <p className="text-base text-[#334155] max-w-2xl">
            Ingredients are automatically categorized by supermarket aisle in walkthrough order and cached offline for zero-reception market trips.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm text-[#0F172A] cursor-pointer min-h-[44px]">
            <input
              type="checkbox"
              checked={excludePantry}
              onChange={(e) => setExcludePantry(e.target.checked)}
              className="w-4 h-4 accent-[#047857] rounded"
            />
            <span>Exclude pantry staples</span>
          </label>
          <button
            type="button"
            onClick={() => void handleGenerateFromWeek()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] transition-colors whitespace-nowrap"
          >
            <CalendarCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Add from Meal Plan</span>
          </button>
          <button
            type="button"
            onClick={() => void handleGenerateFromFavorites()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[#0F172A] text-sm font-medium hover:border-[#047857] transition-colors whitespace-nowrap"
          >
            <Heart className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Add from Favorites</span>
          </button>
          {groceryItems.length > 0 && (
            <button
              type="button"
              onClick={() => void autoCategorizeAllGroceries()}
              className={`inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border text-sm font-medium transition-colors whitespace-nowrap ${
                misplacedCount > 0
                  ? 'bg-[#ECFDF5] border-[#047857] text-[#047857] hover:bg-[#D1FAE5]'
                  : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:border-[#047857]'
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {misplacedCount > 0
                  ? `Auto-Sort by Aisle (${misplacedCount})`
                  : 'Auto-Sort by Aisle'}
              </span>
            </button>
          )}
          {checkedCount > 0 && (
            <button
              type="button"
              onClick={() => void clearCheckedGroceries()}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-[#CBD5E1] text-[#BE123C] text-sm font-medium hover:bg-[#FFF1F2] transition-colors whitespace-nowrap"
            >
              Clear Checked ({checkedCount})
            </button>
          )}
        </div>
      </div>

      {/* Add Item / Quick Paste Panel */}
      <div className="bg-white border border-[#CBD5E1] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#CBD5E1] pb-3">
          <div className="inline-flex rounded-lg border border-[#CBD5E1] bg-[#F6F7FB] p-0.5">
            <button
              type="button"
              onClick={() => setAddMode('single')}
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                addMode === 'single'
                  ? 'bg-white text-[#0F172A] border border-[#CBD5E1]'
                  : 'text-[#334155] hover:text-[#0F172A]'
              }`}
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Single Item</span>
            </button>
            <button
              type="button"
              onClick={() => setAddMode('paste')}
              className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                addMode === 'paste'
                  ? 'bg-white text-[#0F172A] border border-[#CBD5E1]'
                  : 'text-[#334155] hover:text-[#0F172A]'
              }`}
            >
              <ListPlus className="w-4 h-4" aria-hidden="true" />
              <span>Paste Shopping List</span>
            </button>
          </div>

          <p className="text-xs text-[#334155]">
            {addMode === 'single'
              ? 'Aisle updates automatically as you type, or pick one manually.'
              : 'Paste one item per line — quantities, units, and aisles are detected automatically.'}
          </p>
        </div>

        {addMode === 'single' ? (
          <form onSubmit={handleAddManual} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
              <div className="sm:col-span-5">
                <label htmlFor="grocery-name" className="block text-xs font-medium text-[#334155] mb-1">
                  Item Name
                </label>
                <input
                  id="grocery-name"
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Sourdough Bread, Greek Yogurt, Smoked Paprika"
                  className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3.5 text-sm text-[#0F172A] focus:outline-none focus:border-[#047857]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="grocery-qty" className="block text-xs font-medium text-[#334155] mb-1">
                  Qty
                </label>
                <input
                  id="grocery-qty"
                  type="number"
                  step="0.25"
                  min="0.25"
                  max="1000"
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm font-mono tabular-nums text-[#0F172A] focus:outline-none focus:border-[#047857]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="grocery-unit" className="block text-xs font-medium text-[#334155] mb-1">
                  Unit
                </label>
                <input
                  id="grocery-unit"
                  type="text"
                  maxLength={32}
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="lb, bunch, jar"
                  className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm text-[#0F172A] focus:outline-none focus:border-[#047857]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="grocery-aisle" className="block text-xs font-medium text-[#334155] mb-1">
                  Aisle
                </label>
                <select
                  id="grocery-aisle"
                  value={aisleSelection}
                  onChange={(e) => setAisleSelection(e.target.value as AisleSelection)}
                  className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-2.5 text-sm bg-white text-[#0F172A] focus:outline-none focus:border-[#047857]"
                >
                  <option value="auto">
                    {name.trim() ? `Auto: ${liveDetection.aisle}` : 'Auto-detect aisle'}
                  </option>
                  {AISLE_ORDER.map((a) => (
                    <option key={a} value={a}>
                      {AISLE_METADATA[a].aisleNumber}. {a}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-1">
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] flex items-center justify-center transition-colors"
                  aria-label="Add grocery item"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
            </div>

            {name.trim().length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#334155] pt-1">
                <span>
                  {aisleSelection === 'auto' ? (
                    <>
                      Detected aisle:{' '}
                      <strong className="font-medium text-[#047857]">
                        Aisle {AISLE_METADATA[effectiveAisle].aisleNumber} · {effectiveAisle}
                      </strong>
                      {liveDetection.confidence === 'fallback' &&
                        ' (no keyword matched yet — choose an aisle if needed)'}
                    </>
                  ) : (
                    <>
                      Manual aisle override:{' '}
                      <strong className="font-medium text-[#0F172A]">
                        Aisle {AISLE_METADATA[effectiveAisle].aisleNumber} · {effectiveAisle}
                      </strong>
                    </>
                  )}
                </span>
                {aisleSelection !== 'auto' && (
                  <button
                    type="button"
                    onClick={() => setAisleSelection('auto')}
                    className="text-[#047857] hover:underline font-medium"
                  >
                    Return to auto-detect
                  </button>
                )}
              </div>
            )}
          </form>
        ) : (
          <form onSubmit={handleAddPasted} className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-6 space-y-1.5">
                <label
                  htmlFor="grocery-paste-list"
                  className="block text-xs font-medium text-[#334155]"
                >
                  Items (one per line)
                </label>
                <textarea
                  id="grocery-paste-list"
                  rows={5}
                  value={pasteInput}
                  onChange={(e) => setPasteInput(e.target.value)}
                  placeholder={`2 lb honeycrisp apples\n1 loaf sourdough bread\n16 oz Greek yogurt\n2 tbsp tahini\nsmoked paprika\nfrozen peas`}
                  className="w-full rounded-lg border border-[#CBD5E1] p-3 text-sm text-[#0F172A] focus:outline-none focus:border-[#047857] resize-y"
                />
              </div>

              <div className="lg:col-span-6 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#334155]">
                    Live Aisle Categorization Preview
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[#047857]">
                    {parsedPasteItems.length} {parsedPasteItems.length === 1 ? 'item' : 'items'}
                  </span>
                </div>
                <div className="min-h-[124px] max-h-[180px] overflow-y-auto rounded-lg border border-[#CBD5E1] bg-[#F6F7FB] p-3">
                  {parsedPasteItems.length === 0 ? (
                    <p className="text-xs text-[#334155] py-6 text-center">
                      Start typing or pasting ingredients on the left to preview their assigned store aisles.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#CBD5E1] text-xs">
                      {parsedPasteItems.map((item, idx) => (
                        <li
                          key={`${item.name}-${idx}`}
                          className="py-1.5 flex items-center justify-between gap-3"
                        >
                          <span className="text-[#0F172A] truncate">
                            <span className="font-mono tabular-nums text-[#334155]">
                              {formatQuantity(item.quantity)} {item.unit}
                            </span>{' '}
                            {item.name}
                          </span>
                          <span className="font-mono text-[#047857] shrink-0">
                            {AISLE_METADATA[item.category].aisleNumber}.{' '}
                            {AISLE_METADATA[item.category].shortLabel}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              {pasteInput.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setPasteInput('')}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-[#CBD5E1] text-sm text-[#334155] hover:text-[#0F172A]"
                >
                  Clear
                </button>
              )}
              <button
                type="submit"
                disabled={parsedPasteItems.length === 0}
                className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>
                  Add & Categorize {parsedPasteItems.length > 0 ? `${parsedPasteItems.length} ` : ''}
                  {parsedPasteItems.length === 1 ? 'Item' : 'Items'}
                </span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Walkthrough Controls & Aisle Filter Tabs */}
      {groceryItems.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="inline-flex rounded-lg border border-[#CBD5E1] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('aisle')}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  viewMode === 'aisle'
                    ? 'bg-[#047857] text-white'
                    : 'text-[#334155] hover:text-[#0F172A]'
                }`}
              >
                <Layers className="w-4 h-4" aria-hidden="true" />
                <span>By Aisle</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('all')}
                className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  viewMode === 'all'
                    ? 'bg-[#047857] text-white'
                    : 'text-[#334155] hover:text-[#0F172A]'
                }`}
              >
                <List className="w-4 h-4" aria-hidden="true" />
                <span>All Items</span>
              </button>
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-[#0F172A] cursor-pointer min-h-[40px]">
              <input
                type="checkbox"
                checked={hideChecked}
                onChange={(e) => setHideChecked(e.target.checked)}
                className="w-4 h-4 accent-[#047857] rounded"
              />
              <span>Hide items in basket</span>
            </label>
          </div>

          {viewMode === 'aisle' && populatedAisles.length > 1 && (
            <div
              role="tablist"
              aria-label="Filter by supermarket aisle"
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeAisleFilter === 'all'}
                onClick={() => setSelectedAisleFilter('all')}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg border text-sm font-medium transition-colors ${
                  activeAisleFilter === 'all'
                    ? 'bg-[#047857] border-[#047857] text-white'
                    : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:border-[#047857]'
                }`}
              >
                All Aisles{' '}
                <span className="font-mono tabular-nums text-xs opacity-85 ml-1">
                  {remainingCount}
                </span>
              </button>

              {populatedAisles.map((aisle) => {
                const items = grouped.get(aisle) || [];
                const left = items.filter((i) => !i.checked).length;
                const meta = AISLE_METADATA[aisle];
                const isSelected = activeAisleFilter === aisle;

                return (
                  <button
                    key={aisle}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedAisleFilter(isSelected ? 'all' : aisle)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg border text-sm font-medium transition-colors ${
                      isSelected
                        ? 'bg-[#047857] border-[#047857] text-white'
                        : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:border-[#047857]'
                    }`}
                  >
                    <span className="font-mono tabular-nums text-xs opacity-75 mr-1.5">
                      {meta.aisleNumber}
                    </span>
                    {meta.shortLabel}
                    <span className="font-mono tabular-nums text-xs opacity-80 ml-1.5">
                      {left}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Grocery Items */}
      {groceryItems.length === 0 ? (
        <div className="bg-white border border-[#CBD5E1] rounded-2xl p-10 text-center space-y-4">
          <h2 className="font-serif text-2xl font-semibold text-[#0F172A]">
            Your grocery basket is empty
          </h2>
          <p className="text-base text-[#334155] max-w-md mx-auto">
            Generate an aisle-organized shopping list automatically from your Weekly Meal Plan or Saved Favorites, or paste a list above.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void handleGenerateFromWeek()}
              className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46]"
            >
              Generate from Weekly Meal Plan
            </button>
          </div>
        </div>
      ) : viewMode === 'all' ? (
        <section className="bg-white border border-[#CBD5E1] rounded-2xl p-5 space-y-3">
          <div className="flex items-baseline justify-between border-b border-[#CBD5E1] pb-2.5">
            <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
              All Grocery Items
            </h2>
            <span className="font-mono tabular-nums text-xs text-[#334155]">
              {flatSortedItems.filter((i) => !i.checked).length}/{flatSortedItems.length} left
            </span>
          </div>

          {flatSortedItems.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#334155]">
              Every item is already in your basket.
            </p>
          ) : (
            <ul className="divide-y divide-[#CBD5E1]">
              {flatSortedItems.map((item) => (
                <GroceryRow
                  key={item.id}
                  item={item}
                  onToggle={toggleGroceryChecked}
                  onChangeAisle={updateGroceryCategory}
                  onRemove={removeGroceryItem}
                />
              ))}
            </ul>
          )}
        </section>
      ) : visibleAisles.length === 0 ? (
        <div className="bg-white border border-[#CBD5E1] rounded-2xl p-10 text-center space-y-2">
          <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
            All items in this view are checked off
          </h2>
          <p className="text-sm text-[#334155]">
            Uncheck &ldquo;Hide items in basket&rdquo; or clear checked items to start fresh.
          </p>
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 gap-6 ${
            visibleAisles.length > 1 ? 'md:grid-cols-2' : ''
          }`}
        >
          {visibleAisles.map((aisle) => {
            const allAisleItems = grouped.get(aisle) || [];
            const displayedItems = hideChecked
              ? allAisleItems.filter((i) => !i.checked)
              : allAisleItems;
            if (displayedItems.length === 0) return null;

            const leftInAisle = allAisleItems.filter((i) => !i.checked).length;
            const meta = AISLE_METADATA[aisle];

            return (
              <section
                key={aisle}
                className="bg-white border border-[#CBD5E1] rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3 border-b border-[#CBD5E1] pb-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono tabular-nums text-xs font-medium text-[#047857]">
                        {meta.aisleNumber}
                      </span>
                      <h2 className="font-serif text-xl font-semibold text-[#0F172A] truncate">
                        {aisle}
                      </h2>
                    </div>
                    <p className="text-xs text-[#334155]">{meta.description}</p>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="font-mono tabular-nums text-xs text-[#334155]">
                      {leftInAisle}/{allAisleItems.length} left
                    </span>
                    <button
                      type="button"
                      onClick={() => void setAisleChecked(aisle, leftInAisle > 0)}
                      className="text-xs font-medium text-[#047857] hover:underline min-h-[28px] px-1"
                    >
                      {leftInAisle > 0 ? 'Check aisle' : 'Uncheck aisle'}
                    </button>
                  </div>
                </div>

                <ul className="divide-y divide-[#CBD5E1]">
                  {displayedItems.map((item) => (
                    <GroceryRow
                      key={item.id}
                      item={item}
                      onToggle={toggleGroceryChecked}
                      onChangeAisle={updateGroceryCategory}
                      onRemove={removeGroceryItem}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface GroceryRowProps {
  item: GroceryItem;
  onToggle: (itemId: string) => Promise<void>;
  onChangeAisle: (itemId: string, category: GroceryCategory) => Promise<void>;
  onRemove: (itemId: string) => Promise<void>;
}

const GroceryRow: React.FC<GroceryRowProps> = ({
  item,
  onToggle,
  onChangeAisle,
  onRemove,
}) => {
  return (
    <li className="py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
      <button
        type="button"
        onClick={() => void onToggle(item.id)}
        className="flex items-start gap-3.5 text-left flex-1 min-w-[180px] min-h-[44px] py-1.5"
      >
        <span
          className={`mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
            item.checked
              ? 'bg-[#047857] border-[#047857] text-white'
              : 'border-[#334155]/40 bg-white'
          }`}
          aria-hidden="true"
        >
          {item.checked && <Check className="w-4 h-4" />}
        </span>
        <div className="min-w-0">
          <p
            className={`text-base font-medium leading-snug ${
              item.checked ? 'line-through text-[#334155]/70' : 'text-[#0F172A]'
            }`}
          >
            <span className="font-mono tabular-nums">
              {formatQuantity(item.quantity)} {item.unit}
            </span>{' '}
            {item.name}
          </p>
          {item.recipeSource && (
            <p className="text-xs text-[#334155] truncate">{item.recipeSource}</p>
          )}
        </div>
      </button>

      <div className="flex items-center gap-1.5 shrink-0 ml-9 sm:ml-0">
        <select
          aria-label={`Change aisle for ${item.name}`}
          value={item.category}
          onChange={(e) => void onChangeAisle(item.id, e.target.value as GroceryCategory)}
          className="min-h-[36px] max-w-[152px] rounded-md border border-[#CBD5E1] bg-[#F6F7FB] px-2 text-xs text-[#334155] hover:border-[#047857] focus:outline-none focus:border-[#047857]"
        >
          {AISLE_ORDER.map((aisle) => (
            <option key={aisle} value={aisle}>
              {AISLE_METADATA[aisle].aisleNumber}. {AISLE_METADATA[aisle].shortLabel}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => void onRemove(item.id)}
          aria-label={`Delete ${item.name}`}
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#334155] hover:text-[#BE123C] hover:bg-[#FFF1F2] shrink-0"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </li>
  );
};
