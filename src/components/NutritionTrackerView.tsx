import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { getTodayDateString, useKitchenData } from '../context/KitchenDataContext';
import { PantryConsumptionChart } from './PantryConsumptionChart';
import type { NutritionMealType, Recipe } from '../types';

function shiftDate(dateStr: string, daysDelta: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + daysDelta);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

function formatDateLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export const NutritionTrackerView: React.FC = () => {
  const {
    profile,
    allRecipes,
    nutritionLogs,
    logNutritionEntry,
    deleteNutritionLog,
    updateNutritionGoals,
  } = useKitchenData();

  const [selectedDate, setSelectedDate] = useState(() => getTodayDateString());
  const [showGoalEditor, setShowGoalEditor] = useState(false);
  const mealLoggerRef = useRef<HTMLFormElement | null>(null);

  // Goal editor state
  const [calGoal, setCalGoal] = useState(profile.calorieGoal);
  const [proGoal, setProGoal] = useState(profile.proteinGoal);
  const [carbGoal, setCarbGoal] = useState(profile.carbsGoal);
  const [fatGoal, setFatGoal] = useState(profile.fatGoal);
  const [fibGoal, setFibGoal] = useState(profile.fiberGoal);

  // Quick log recipe state
  const [recipeSearch, setRecipeSearch] = useState('');
  const [selectedRecipeId, setSelectedRecipeId] = useState(allRecipes[0]?.id || '');
  const [mealType, setMealType] = useState<NutritionMealType>('Lunch');
  const [servings, setServings] = useState(1);

  const filteredLogRecipes = useMemo(() => {
    const q = recipeSearch.trim().toLowerCase();
    const list = q
      ? allRecipes.filter(
          (r) =>
            r.title.toLowerCase().includes(q) ||
            r.cuisine.toLowerCase().includes(q) ||
            r.dietaryTags.some((t) => t.toLowerCase().includes(q))
        )
      : allRecipes;
    const capped = list.slice(0, 60);
    if (selectedRecipeId && !capped.some((r) => r.id === selectedRecipeId)) {
      const current = allRecipes.find((r) => r.id === selectedRecipeId);
      if (current) return [current, ...capped];
    }
    return capped;
  }, [allRecipes, recipeSearch, selectedRecipeId]);

  // Custom entry state
  const [customMode, setCustomMode] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customCal, setCustomCal] = useState(250);
  const [customPro, setCustomPro] = useState(12);
  const [customCarbs, setCustomCarbs] = useState(28);
  const [customFat, setCustomFat] = useState(8);
  const [customFiber, setCustomFiber] = useState(4);

  const dayLogs = useMemo(
    () => nutritionLogs.filter((l) => l.date === selectedDate),
    [nutritionLogs, selectedDate]
  );

  const totals = useMemo(() => {
    return dayLogs.reduce(
      (acc, l) => ({
        calories: acc.calories + l.calories,
        protein: acc.protein + l.protein,
        carbs: acc.carbs + l.carbs,
        fat: acc.fat + l.fat,
        fiber: acc.fiber + l.fiber,
        sodium: acc.sodium + l.sodium,
      }),
      { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sodium: 0 }
    );
  }, [dayLogs]);

  // 7-day trailing calories overview
  const trailingWeek = useMemo(() => {
    const days: Array<{ date: string; label: string; calories: number; protein: number }> = [];
    for (let offset = -6; offset <= 0; offset++) {
      const d = shiftDate(selectedDate, offset);
      const logs = nutritionLogs.filter((l) => l.date === d);
      const cals = logs.reduce((s, l) => s + l.calories, 0);
      const pro = logs.reduce((s, l) => s + l.protein, 0);
      const [yy, mm, dd] = d.split('-').map(Number);
      const short = new Date(yy, mm - 1, dd).toLocaleDateString(undefined, { weekday: 'short' });
      days.push({ date: d, label: short, calories: cals, protein: pro });
    }
    return days;
  }, [selectedDate, nutritionLogs]);

  const maxWeekCal = Math.max(profile.calorieGoal, ...trailingWeek.map((d) => d.calories), 1200);

  const handleLogQuick = async (e: React.FormEvent) => {
    e.preventDefault();
    if (customMode) {
      if (!customTitle.trim()) return;
      await logNutritionEntry({
        date: selectedDate,
        mealType,
        recipeId: 'custom',
        title: customTitle.trim(),
        servings: 1,
        calories: Number(customCal) || 0,
        protein: Number(customPro) || 0,
        carbs: Number(customCarbs) || 0,
        fat: Number(customFat) || 0,
        fiber: Number(customFiber) || 0,
        sodium: 200,
      });
      setCustomTitle('');
      return;
    }

    const recipe = allRecipes.find((r) => r.id === selectedRecipeId);
    if (!recipe) return;
    const mult = Math.max(0.25, Number(servings) || 1);
    await logNutritionEntry({
      date: selectedDate,
      mealType,
      recipeId: recipe.id,
      title: recipe.title,
      servings: mult,
      calories: Math.round(recipe.nutrition.calories * mult),
      protein: Math.round(recipe.nutrition.protein * mult),
      carbs: Math.round(recipe.nutrition.carbs * mult),
      fat: Math.round(recipe.nutrition.fat * mult),
      fiber: Math.round(recipe.nutrition.fiber * mult),
      sodium: Math.round(recipe.nutrition.sodium * mult),
    });
  };

  const handleQuickLogPantryMeal = async (recipe: Recipe) => {
    await logNutritionEntry({
      date: selectedDate,
      mealType: 'Lunch',
      recipeId: recipe.id,
      title: recipe.title,
      servings: 1,
      calories: Math.round(recipe.nutrition.calories),
      protein: Math.round(recipe.nutrition.protein),
      carbs: Math.round(recipe.nutrition.carbs),
      fat: Math.round(recipe.nutrition.fat),
      fiber: Math.round(recipe.nutrition.fiber),
      sodium: Math.round(recipe.nutrition.sodium),
    });
  };

  const handleFocusMealLogger = () => {
    mealLoggerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const input = mealLoggerRef.current?.querySelector<HTMLElement>('input, select');
    input?.focus();
  };

  const handleSaveGoals = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateNutritionGoals({
      calorieGoal: Number(calGoal),
      proteinGoal: Number(proGoal),
      carbsGoal: Number(carbGoal),
      fatGoal: Number(fatGoal),
      fiberGoal: Number(fibGoal),
    });
    setShowGoalEditor(false);
  };

  const metrics = [
    {
      label: 'Calories',
      value: totals.calories,
      goal: profile.calorieGoal,
      unit: 'kcal',
      color: 'bg-[#047857]',
    },
    {
      label: 'Protein',
      value: totals.protein,
      goal: profile.proteinGoal,
      unit: 'g',
      color: 'bg-[#2563EB]',
    },
    {
      label: 'Carbohydrates',
      value: totals.carbs,
      goal: profile.carbsGoal,
      unit: 'g',
      color: 'bg-[#D97706]',
    },
    {
      label: 'Healthy Fat',
      value: totals.fat,
      goal: profile.fatGoal,
      unit: 'g',
      color: 'bg-[#BE123C]',
    },
    {
      label: 'Dietary Fiber',
      value: totals.fiber,
      goal: profile.fiberGoal,
      unit: 'g',
      color: 'bg-[#7C3AED]',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header + Date Switcher */}
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#CBD5E1] pb-6">
        <div className="space-y-2">
          <p className="text-sm font-medium text-[#047857]">
            Daily balance, 7-day history &amp; 30-day pantry patterns
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F172A]">
            Nutrition Tracker
          </h1>
          <p className="text-base text-[#334155] max-w-2xl">
            Track daily calories, protein, carbs, fats, fiber, and sodium across every device with personalized daily goals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center border border-[#CBD5E1] bg-white rounded-lg">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDate(d, -1))}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-[#F6F7FB] rounded-l-lg"
              aria-label="Previous day"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="px-4 text-sm font-medium text-[#0F172A] whitespace-nowrap">
              {selectedDate === getTodayDateString() ? `Today (${formatDateLabel(selectedDate)})` : formatDateLabel(selectedDate)}
            </span>
            <button
              type="button"
              onClick={() => setSelectedDate((d) => shiftDate(d, 1))}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center hover:bg-[#F6F7FB] rounded-r-lg"
              aria-label="Next day"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setCalGoal(profile.calorieGoal);
              setProGoal(profile.proteinGoal);
              setCarbGoal(profile.carbsGoal);
              setFatGoal(profile.fatGoal);
              setFibGoal(profile.fiberGoal);
              setShowGoalEditor((prev) => !prev);
            }}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] text-sm font-medium hover:border-[#047857] whitespace-nowrap"
          >
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            <span>Edit Goals</span>
          </button>
        </div>
      </div>

      {/* Optional Daily Goals Editor */}
      {showGoalEditor && (
        <form
          onSubmit={handleSaveGoals}
          className="bg-white border border-[#CBD5E1] rounded-2xl p-6 space-y-4"
        >
          <h2 className="font-serif text-lg font-semibold text-[#0F172A]">Daily Nutrition Targets</h2>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div>
              <label htmlFor="goal-cal" className="block text-xs font-medium text-[#334155] mb-1">
                Calories (kcal)
              </label>
              <input
                id="goal-cal"
                type="number"
                min={800}
                max={8000}
                value={calGoal}
                onChange={(e) => setCalGoal(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="goal-pro" className="block text-xs font-medium text-[#334155] mb-1">
                Protein (g)
              </label>
              <input
                id="goal-pro"
                type="number"
                min={20}
                max={500}
                value={proGoal}
                onChange={(e) => setProGoal(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="goal-carb" className="block text-xs font-medium text-[#334155] mb-1">
                Carbs (g)
              </label>
              <input
                id="goal-carb"
                type="number"
                min={20}
                max={800}
                value={carbGoal}
                onChange={(e) => setCarbGoal(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="goal-fat" className="block text-xs font-medium text-[#334155] mb-1">
                Fat (g)
              </label>
              <input
                id="goal-fat"
                type="number"
                min={15}
                max={300}
                value={fatGoal}
                onChange={(e) => setFatGoal(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="goal-fib" className="block text-xs font-medium text-[#334155] mb-1">
                Fiber (g)
              </label>
              <input
                id="goal-fib"
                type="number"
                min={5}
                max={150}
                value={fibGoal}
                onChange={(e) => setFibGoal(Number(e.target.value))}
                className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm font-mono tabular-nums"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setShowGoalEditor(false)}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-[#CBD5E1] text-sm font-medium text-[#0F172A]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46]"
            >
              Save Targets
            </button>
          </div>
        </form>
      )}

      {/* Daily Progress Summary + 7-Day Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-7 bg-white border border-[#CBD5E1] rounded-2xl p-6 space-y-5">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-xl font-semibold text-[#0F172A]">Daily Progress</h2>
            <span className="text-xs text-[#334155] font-mono tabular-nums">
              Sodium: {totals.sodium} mg
            </span>
          </div>

          <div className="space-y-4">
            {metrics.map((m) => {
              const pct = Math.min(100, Math.round((m.value / Math.max(1, m.goal)) * 100));
              const over = m.value > m.goal * 1.15;
              return (
                <div key={m.label} className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="font-medium text-[#0F172A]">{m.label}</span>
                    <span className="font-mono tabular-nums text-[#334155]">
                      <strong className={over ? 'text-[#B45309]' : 'text-[#0F172A]'}>
                        {m.value}
                      </strong>{' '}
                      / {m.goal} {m.unit} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#EAEFF7] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        over ? 'bg-[#B45309]' : m.color
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 bg-white border border-[#CBD5E1] rounded-2xl p-6 flex flex-col justify-between space-y-5">
          <div>
            <h2 className="font-serif text-xl font-semibold text-[#0F172A]">7-Day Calorie Trend</h2>
            <p className="text-sm text-[#334155]">
              Target reference: <span className="font-mono tabular-nums">{profile.calorieGoal} kcal</span>/day
            </p>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4 border-b border-[#CBD5E1]">
            {trailingWeek.map((day) => {
              const heightPct = Math.max(4, Math.round((day.calories / maxWeekCal) * 100));
              const isSelected = day.date === selectedDate;
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setSelectedDate(day.date)}
                  className="flex flex-col items-center justify-end h-full group"
                  title={`${day.date}: ${day.calories} kcal · ${day.protein}g protein`}
                >
                  <span className="font-mono tabular-nums text-[11px] text-[#334155] mb-1">
                    {day.calories > 0 ? day.calories : ''}
                  </span>
                  <div
                    className={`w-full max-w-[34px] rounded-t-md transition-colors ${
                      isSelected
                        ? 'bg-[#047857]'
                        : day.calories > 0
                        ? 'bg-[#047857]/35 group-hover:bg-[#047857]/65'
                        : 'bg-[#EAEFF7]'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                  <span
                    className={`text-xs mt-2 pb-1 ${
                      isSelected ? 'font-semibold text-[#0F172A]' : 'text-[#334155]'
                    }`}
                  >
                    {day.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      </div>

      {/* 30-Day Pantry Ingredient Consumption Analytics (D3) */}
      <PantryConsumptionChart
        nutritionLogs={nutritionLogs}
        allRecipes={allRecipes}
        pantryIngredients={profile.pantryIngredients}
        selectedDate={selectedDate}
        onQuickLogPantryMeal={handleQuickLogPantryMeal}
        onFocusMealLogger={handleFocusMealLogger}
      />

      {/* Log a Meal Form + Logged Entries Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          ref={mealLoggerRef}
          onSubmit={handleLogQuick}
          className="lg:col-span-5 bg-white border border-[#CBD5E1] rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-serif text-xl font-semibold text-[#0F172A]">Log a Meal</h2>
            <div className="inline-flex p-0.5 bg-[#EAEFF7] rounded-lg">
              <button
                type="button"
                onClick={() => setCustomMode(false)}
                className={`px-3 py-1 text-xs font-medium rounded-md ${
                  !customMode ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#334155]'
                }`}
              >
                From Recipes
              </button>
              <button
                type="button"
                onClick={() => setCustomMode(true)}
                className={`px-3 py-1 text-xs font-medium rounded-md ${
                  customMode ? 'bg-white text-[#0F172A] shadow-sm' : 'text-[#334155]'
                }`}
              >
                Custom Food
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="log-meal-type" className="block text-xs font-medium text-[#334155] mb-1">
                Meal
              </label>
              <select
                id="log-meal-type"
                value={mealType}
                onChange={(e) => setMealType(e.target.value as NutritionMealType)}
                className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm bg-white"
              >
                <option value="Breakfast">Breakfast</option>
                <option value="Lunch">Lunch</option>
                <option value="Dinner">Dinner</option>
                <option value="Snack">Snack</option>
              </select>
            </div>

            {!customMode && (
              <div>
                <label htmlFor="log-servings" className="block text-xs font-medium text-[#334155] mb-1">
                  Servings
                </label>
                <input
                  id="log-servings"
                  type="number"
                  step="0.5"
                  min="0.5"
                  max="10"
                  value={servings}
                  onChange={(e) => setServings(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm font-mono tabular-nums"
                />
              </div>
            )}
          </div>

          {!customMode ? (
            <div className="space-y-2.5">
              <div>
                <label htmlFor="log-recipe-filter" className="block text-xs font-medium text-[#334155] mb-1">
                  Search Catalog ({allRecipes.length.toLocaleString()} recipes)
                </label>
                <input
                  id="log-recipe-filter"
                  type="search"
                  value={recipeSearch}
                  onChange={(e) => {
                    const nextQ = e.target.value;
                    setRecipeSearch(nextQ);
                    const qLower = nextQ.trim().toLowerCase();
                    if (qLower) {
                      const first = allRecipes.find(
                        (r) =>
                          r.title.toLowerCase().includes(qLower) ||
                          r.cuisine.toLowerCase().includes(qLower)
                      );
                      if (first) setSelectedRecipeId(first.id);
                    }
                  }}
                  placeholder="Type dish name or culture (e.g., Dal, Thai, Vegan)..."
                  className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] px-3 text-sm bg-white"
                />
              </div>
              <div>
                <label htmlFor="log-recipe-select" className="block text-xs font-medium text-[#334155] mb-1">
                  Select Recipe
                </label>
                <select
                  id="log-recipe-select"
                  value={selectedRecipeId}
                  onChange={(e) => setSelectedRecipeId(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm bg-white"
                >
                  {filteredLogRecipes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} ({r.nutrition.calories} kcal)
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label htmlFor="custom-food-title" className="block text-xs font-medium text-[#334155] mb-1">
                  Food or Meal Description
                </label>
                <input
                  id="custom-food-title"
                  type="text"
                  required
                  maxLength={120}
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g., Apple slices with almond butter"
                  className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="c-cal" className="block text-xs text-[#334155] mb-1">Calories</label>
                  <input id="c-cal" type="number" min={0} max={5000} value={customCal} onChange={(e) => setCustomCal(Number(e.target.value))} className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] px-2.5 text-sm font-mono tabular-nums" />
                </div>
                <div>
                  <label htmlFor="c-pro" className="block text-xs text-[#334155] mb-1">Protein (g)</label>
                  <input id="c-pro" type="number" min={0} max={500} value={customPro} onChange={(e) => setCustomPro(Number(e.target.value))} className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] px-2.5 text-sm font-mono tabular-nums" />
                </div>
                <div>
                  <label htmlFor="c-carb" className="block text-xs text-[#334155] mb-1">Carbs (g)</label>
                  <input id="c-carb" type="number" min={0} max={500} value={customCarbs} onChange={(e) => setCustomCarbs(Number(e.target.value))} className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] px-2.5 text-sm font-mono tabular-nums" />
                </div>
                <div>
                  <label htmlFor="c-fat" className="block text-xs text-[#334155] mb-1">Fat (g)</label>
                  <input id="c-fat" type="number" min={0} max={500} value={customFat} onChange={(e) => setCustomFat(Number(e.target.value))} className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] px-2.5 text-sm font-mono tabular-nums" />
                </div>
                <div>
                  <label htmlFor="c-fib" className="block text-xs text-[#334155] mb-1">Fiber (g)</label>
                  <input id="c-fib" type="number" min={0} max={200} value={customFiber} onChange={(e) => setCustomFiber(Number(e.target.value))} className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] px-2.5 text-sm font-mono tabular-nums" />
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Add to {formatDateLabel(selectedDate)}</span>
          </button>
        </form>

        <section className="lg:col-span-7 bg-white border border-[#CBD5E1] rounded-2xl p-6 space-y-4">
          <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
            Meals Logged on {formatDateLabel(selectedDate)}
          </h2>

          {dayLogs.length === 0 ? (
            <p className="text-base text-[#334155] py-8 text-center">
              No meals logged for this day yet. Choose a recipe on the left or tap &ldquo;Log to Today&apos;s Nutrition&rdquo; inside any recipe.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#CBD5E1] text-xs font-medium text-[#334155]">
                    <th className="py-2.5 pr-3">Meal</th>
                    <th className="py-2.5 px-2 text-right">Cal</th>
                    <th className="py-2.5 px-2 text-right">Pro</th>
                    <th className="py-2.5 px-2 text-right">Carb</th>
                    <th className="py-2.5 px-2 text-right">Fat</th>
                    <th className="py-2.5 pl-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#CBD5E1] text-sm">
                  {dayLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#F6F7FB]">
                      <td className="py-3 pr-3">
                        <p className="font-medium text-[#0F172A]">{log.title}</p>
                        <p className="text-xs text-[#334155]">
                          {log.mealType} · {log.servings} serv
                        </p>
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums font-medium text-[#0F172A]">
                        {log.calories}
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums text-[#334155]">
                        {log.protein}g
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums text-[#334155]">
                        {log.carbs}g
                      </td>
                      <td className="py-3 px-2 text-right font-mono tabular-nums text-[#334155]">
                        {log.fat}g
                      </td>
                      <td className="py-3 pl-2 text-right">
                        <button
                          type="button"
                          onClick={() => void deleteNutritionLog(log.id)}
                          aria-label={`Remove ${log.title}`}
                          className="p-2 rounded-lg text-[#334155] hover:text-[#BE123C]"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
