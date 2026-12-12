import React, { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChefHat,
  MessageSquarePlus,
  Plus,
  ShoppingBasket,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useKitchenData } from '../context/KitchenDataContext';
import { AiMealPlanModal } from './AiMealPlanModal';
import type { MealSlotType, Recipe } from '../types';

interface MealPlanViewProps {
  onSelectRecipe: (recipe: Recipe) => void;
  onGoToGroceries: () => void;
  onGoToFamily: () => void;
  onOpenPrepMode: (dayKey?: string) => void;
}

const WEEK_DAYS = [
  { key: 'mon', label: 'Monday', short: 'Mon' },
  { key: 'tue', label: 'Tuesday', short: 'Tue' },
  { key: 'wed', label: 'Wednesday', short: 'Wed' },
  { key: 'thu', label: 'Thursday', short: 'Thu' },
  { key: 'fri', label: 'Friday', short: 'Fri' },
  { key: 'sat', label: 'Saturday', short: 'Sat' },
  { key: 'sun', label: 'Sunday', short: 'Sun' },
];

const MEAL_SLOTS: MealSlotType[] = ['Breakfast', 'Lunch', 'Dinner'];

export const MealPlanView: React.FC<MealPlanViewProps> = ({
  onSelectRecipe,
  onGoToGroceries,
  onGoToFamily,
  onOpenPrepMode,
}) => {
  const {
    allRecipes,
    circles,
    activeCircleId,
    setActiveCircleId,
    activeCircle,
    activeCircleMembers,
    activeSlots,
    activeNotes,
    currentWeekStart,
    assignMealSlot,
    clearMealSlot,
    addFamilyNote,
    generateGroceriesFromRecipes,
  } = useKitchenData();

  const [pickingSlotKey, setPickingSlotKey] = useState<string | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [excludePantry, setExcludePantry] = useState(true);
  const [noteInput, setNoteInput] = useState('');
  const [aiPlanModalOpen, setAiPlanModalOpen] = useState(false);

  const recipeMap = useMemo(() => {
    const map = new Map<string, Recipe>();
    for (const r of allRecipes) map.set(r.id, r);
    return map;
  }, [allRecipes]);

  const plannedCount = Object.keys(activeSlots).length;

  const handleGenerateGroceries = async () => {
    const entries: Array<{ recipe: Recipe; servingsMultiplier: number }> = [];
    for (const entry of Object.values(activeSlots)) {
      const recipe = recipeMap.get(entry.recipeId);
      if (recipe) {
        entries.push({
          recipe,
          servingsMultiplier: entry.servings / recipe.servings,
        });
      }
    }
    const added = await generateGroceriesFromRecipes(entries, excludePantry);
    if (added > 0) {
      onGoToGroceries();
    }
  };

  const pickerRecipes = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return allRecipes;
    return allRecipes.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.course.toLowerCase().includes(q) ||
        r.cuisine.toLowerCase().includes(q) ||
        r.dietaryTags.some((t) => t.toLowerCase().includes(q))
    );
  }, [allRecipes, pickerSearch]);

  const handlePostNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    await addFamilyNote(noteInput);
    setNoteInput('');
  };

  return (
    <div className="space-y-8">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-[#CBD5E1] pb-6">
        <div className="space-y-2">
          <p className="text-sm font-medium text-[#047857]">
            Week of {currentWeekStart} · {plannedCount} meals scheduled
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-[#0F172A]">
            {activeCircle ? `${activeCircle.name} Meal Plan` : 'Weekly Meal Plan'}
          </h1>
          <p className="text-base text-[#334155] max-w-2xl">
            Plan breakfasts, lunches, and dinners for the week, then generate a merged grocery list with one click.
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
            <span>Skip pantry staples</span>
          </label>
          <button
            type="button"
            onClick={() => setAiPlanModalOpen(true)}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#0F172A] text-white text-sm font-medium hover:bg-[#047857] transition-colors whitespace-nowrap"
          >
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Generate Weekly Plan</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenPrepMode()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg border border-[#047857] bg-white text-[#047857] text-sm font-medium hover:bg-[#ECFDF5] transition-colors whitespace-nowrap"
          >
            <ChefHat className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Prep Mode</span>
          </button>
          <button
            type="button"
            disabled={plannedCount === 0}
            onClick={() => void handleGenerateGroceries()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] disabled:opacity-45 transition-colors whitespace-nowrap"
          >
            <ShoppingBasket className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Generate Grocery List ({plannedCount})</span>
          </button>
        </div>
      </div>

      {/* Personal vs Family Circle Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-[#CBD5E1] rounded-xl p-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveCircleId(null)}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activeCircleId === null
                ? 'bg-[#0F172A] text-white'
                : 'bg-[#F6F7FB] text-[#0F172A] border border-[#CBD5E1] hover:border-[#0F172A]'
            }`}
          >
            My Personal Week
          </button>

          {circles.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setActiveCircleId(c.id)}
              className={`inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                activeCircleId === c.id
                  ? 'bg-[#047857] text-white'
                  : 'bg-[#F6F7FB] text-[#0F172A] border border-[#CBD5E1] hover:border-[#047857]'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{c.name}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onGoToFamily}
          className="text-sm font-medium text-[#047857] hover:underline whitespace-nowrap"
        >
          Manage or join Family Circles →
        </button>
      </div>

      {/* 7-Day Schedule Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-4">
        {WEEK_DAYS.map((day) => {
          const dayMealCount = MEAL_SLOTS.filter((meal) =>
            Boolean(activeSlots[`${day.key}_${meal}`])
          ).length;
          const dayCalories = MEAL_SLOTS.reduce((acc, meal) => {
            const entry = activeSlots[`${day.key}_${meal}`];
            return acc + (entry ? entry.calories : 0);
          }, 0);

          return (
            <div
              key={day.key}
              className="bg-white border border-[#CBD5E1] rounded-xl p-4 flex flex-col justify-between space-y-4"
            >
              <div className="flex items-baseline justify-between border-b border-[#CBD5E1] pb-2.5">
                <h2 className="font-serif text-lg font-semibold text-[#0F172A]">{day.label}</h2>
                <span className="font-mono tabular-nums text-xs text-[#334155]">
                  {dayCalories > 0 ? `${dayCalories} kcal` : '—'}
                </span>
              </div>

              <div className="space-y-3 flex-1">
                {MEAL_SLOTS.map((meal) => {
                  const slotKey = `${day.key}_${meal}`;
                  const entry = activeSlots[slotKey];
                  const linkedRecipe = entry ? recipeMap.get(entry.recipeId) : undefined;

                  return (
                    <div key={slotKey} className="space-y-1">
                      <p className="text-xs font-medium text-[#334155]">{meal}</p>
                      {entry ? (
                        <div className="rounded-lg bg-[#F6F7FB] border border-[#CBD5E1] p-2.5 space-y-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (linkedRecipe) onSelectRecipe(linkedRecipe);
                            }}
                            className="text-left text-sm font-medium text-[#0F172A] hover:text-[#047857] leading-snug block w-full"
                          >
                            {entry.recipeTitle}
                          </button>
                          <div className="flex items-center justify-between gap-2 text-xs text-[#334155]">
                            <span className="font-mono tabular-nums">
                              {entry.servings} serv · {entry.calories} kcal
                            </span>
                            <button
                              type="button"
                              onClick={() => void clearMealSlot(slotKey)}
                              aria-label={`Remove ${entry.recipeTitle} from ${day.label} ${meal}`}
                              className="p-1 rounded text-[#334155] hover:text-[#BE123C]"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {activeCircle && (
                            <p className="text-[11px] text-[#334155]">Added by {entry.addedBy}</p>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setPickingSlotKey(slotKey);
                            setPickerSearch('');
                          }}
                          className="w-full min-h-[42px] rounded-lg border border-dashed border-[#CBD5E1] text-xs font-medium text-[#334155] hover:border-[#047857] hover:text-[#047857] flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Add {meal}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {dayMealCount > 0 && (
                <button
                  type="button"
                  onClick={() => onOpenPrepMode(day.key)}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#ECFDF5] text-xs font-medium text-[#047857] hover:border-[#047857] inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <ChefHat className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Prep {day.short} ({dayMealCount})</span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Collaborative Family Notes Section (shown when a Family Circle is active) */}
      {activeCircle && (
        <section className="bg-white border border-[#CBD5E1] rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#CBD5E1] pb-4">
            <div>
              <h2 className="font-serif text-xl font-semibold text-[#0F172A]">
                Family Table Notes — {activeCircle.name}
              </h2>
              <p className="text-sm text-[#334155]">
                Collaborators ({activeCircleMembers.length || activeCircle.memberIds.length}):{' '}
                {activeCircleMembers.map((m) => m.displayName).join(', ') || activeCircle.ownerName}
              </p>
            </div>
            <p className="text-sm text-[#334155]">
              Invite Code:{' '}
              <strong className="font-mono text-[#0F172A] tracking-wider">
                {activeCircle.inviteCode}
              </strong>
            </p>
          </div>

          <form onSubmit={handlePostNote} className="flex flex-wrap sm:flex-nowrap gap-3">
            <input
              type="text"
              maxLength={180}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Leave a note for the family (e.g., Grandma visits Thursday — let's make low-sodium stew)..."
              aria-label="Add family meal note"
              className="flex-1 min-h-[44px] rounded-lg border border-[#CBD5E1] px-4 text-sm text-[#0F172A]"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] whitespace-nowrap"
            >
              <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
              <span>Post Note</span>
            </button>
          </form>

          {activeNotes.length === 0 ? (
            <p className="text-sm text-[#334155]">
              No family notes yet for this week. Post dietary reminders, grocery requests, or dinner votes above.
            </p>
          ) : (
            <ul className="divide-y divide-[#CBD5E1]">
              {activeNotes.map((note) => (
                <li key={note.id} className="py-3 flex items-baseline justify-between gap-4">
                  <p className="text-sm text-[#0F172A]">
                    <strong className="font-semibold">{note.authorName}:</strong> {note.text}
                  </p>
                  <span className="text-xs text-[#334155] font-mono shrink-0">
                    {new Date(note.createdAtIso).toLocaleDateString(undefined, {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Recipe Slot Picker Modal */}
      {pickingSlotKey && (
        <div
          className="fixed inset-0 z-50 bg-[#0F172A]/55 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="slot-picker-heading"
        >
          <div className="w-full max-w-lg bg-white border border-[#CBD5E1] rounded-2xl shadow-2xl max-h-[82vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#CBD5E1] bg-[#F6F7FB]">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-[#047857]" aria-hidden="true" />
                <h3 id="slot-picker-heading" className="font-serif text-lg font-semibold text-[#0F172A]">
                  Choose a Recipe
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPickingSlotKey(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#334155] hover:bg-[#EAEFF7]"
                aria-label="Close recipe picker"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 border-b border-[#CBD5E1] space-y-2">
              <input
                type="search"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Search 10,000+ recipes by title, culture, course, or diet..."
                className="w-full min-h-[44px] rounded-lg border border-[#CBD5E1] px-3.5 text-sm"
              />
              <p className="text-xs text-[#334155] font-mono tabular-nums">
                Showing {Math.min(60, pickerRecipes.length)} of {pickerRecipes.length.toLocaleString()} matching recipes
              </p>
            </div>

            <ul className="divide-y divide-[#CBD5E1] overflow-y-auto flex-1">
              {pickerRecipes.slice(0, 60).map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={async () => {
                      await assignMealSlot(pickingSlotKey, r, r.servings);
                      setPickingSlotKey(null);
                    }}
                    className="w-full text-left px-6 py-3.5 hover:bg-[#F6F7FB] transition-colors flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#0F172A] truncate">{r.title}</p>
                      <p className="text-xs text-[#334155]">
                        {r.cuisine} · {r.course} · {r.prepMinutes + r.cookMinutes} min · {r.nutrition.calories} kcal
                      </p>
                    </div>
                    <span className="text-xs font-medium text-[#047857] shrink-0">Add</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* AI 7-Day Weekly Menu Generator Modal */}
      {aiPlanModalOpen && (
        <AiMealPlanModal
          isOpen={aiPlanModalOpen}
          onClose={() => setAiPlanModalOpen(false)}
          onSelectRecipe={onSelectRecipe}
        />
      )}
    </div>
  );
};
