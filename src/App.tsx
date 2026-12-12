import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, ChefHat, Mic, MicOff, Timer, Type, User } from 'lucide-react';
import { DailyReminderBanner, ReminderSettingsModal } from './components/DailyReminderBanner';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FamilyCirclesView } from './components/FamilyCirclesView';
import { GroceryListView } from './components/GroceryListView';
import { KitchenTimerDrawer } from './components/KitchenTimerBar';
import { MealPlanView } from './components/MealPlanView';
import { NutritionTrackerView } from './components/NutritionTrackerView';
import { PantryView } from './components/PantryView';
import { PrepModeModal } from './components/PrepModeModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ProfileDrawer } from './components/ProfileDrawer';
import { RecipeBrowser } from './components/RecipeBrowser';
import { RecipeDetailModal } from './components/RecipeDetailModal';
import { KitchenDataProvider, useKitchenData } from './context/KitchenDataContext';
import { RecipeThumbnailProvider } from './context/RecipeThumbnailContext';
import { formatReminderTime12h, useDailyReminder } from './hooks/useDailyReminder';
import { formatTimerSeconds, useKitchenTimers } from './hooks/useKitchenTimers';
import { speakText, useKitchenVoice } from './hooks/useKitchenVoice';
import { formatQuantity } from './data/recipes';
import type { ActiveTab, Recipe } from './types';

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'recipes', label: 'Recipes' },
  { id: 'pantry', label: 'Pantry' },
  { id: 'plan', label: 'Meal Plan' },
  { id: 'groceries', label: 'Groceries' },
  { id: 'nutrition', label: 'Nutrition' },
  { id: 'family', label: 'Family' },
];

const HearthAndPantryApp: React.FC = () => {
  const {
    user,
    profile,
    allRecipes,
    recipeCollections,
    activeSlots,
    toastMessage,
    signIn,
    toggleDietaryPreference,
    toggleLargeTextMode,
    updateDailyReminder,
    setActiveCircleId,
    showToast,
  } = useKitchenData();

  const [activeTab, setActiveTab] = useState<ActiveTab>('recipes');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyReadyToCook, setOnlyReadyToCook] = useState(false);
  const [selectedCollectionId, setSelectedCollectionId] = useState<string | null>(null);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [cookingMode, setCookingMode] = useState(false);
  const [cookingStepIndex, setCookingStepIndex] = useState(0);
  const [timerDrawerOpen, setTimerDrawerOpen] = useState(false);
  const [profileDrawerOpen, setProfileDrawerOpen] = useState(false);
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [prepModeState, setPrepModeState] = useState<{ open: boolean; dayKey?: string }>({
    open: false,
  });

  const todayPlannedCount = useMemo(() => {
    const dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const todayKey = dayKeys[new Date().getDay()];
    return ['Breakfast', 'Lunch', 'Dinner'].filter(
      (meal) => Boolean(activeSlots[`${todayKey}_${meal}`])
    ).length;
  }, [activeSlots]);

  const dailyReminder = useDailyReminder({
    enabled: profile.dailyReminderEnabled,
    reminderTime: profile.dailyReminderTime,
    pantryCount: profile.pantryIngredients.length,
    todayPlannedMealsCount: todayPlannedCount,
  });

  const {
    timers,
    addTimer,
    toggleTimer,
    addOneMinute,
    resetTimer,
    removeTimer,
    pauseAllTimers,
    resumeLatestTimer,
  } = useKitchenTimers();

  // Open deep-linked shared recipe (?recipe=<id>) automatically
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sharedId = params.get('recipe');
    if (sharedId && allRecipes.length > 0 && !selectedRecipe) {
      const found = allRecipes.find((r) => r.id === sharedId);
      if (found) {
        setSelectedRecipe(found);
      }
    }
  }, [allRecipes, selectedRecipe]);

  // Clear selected collection filter if that folder is deleted
  useEffect(() => {
    if (
      selectedCollectionId &&
      !recipeCollections.some((c) => c.id === selectedCollectionId)
    ) {
      setSelectedCollectionId(null);
    }
  }, [selectedCollectionId, recipeCollections]);

  const handleOpenRecipe = useCallback((recipe: Recipe, openCookMode = false) => {
    setSelectedRecipe(recipe);
    setCookingStepIndex(0);
    setCookingMode(openCookMode);
  }, []);

  // Voice Command Callbacks
  const voice = useKitchenVoice({
    onNextStep: () => {
      if (!selectedRecipe) return;
      setCookingMode(true);
      setCookingStepIndex((prev) => {
        const next = Math.min(selectedRecipe.steps.length - 1, prev + 1);
        const step = selectedRecipe.steps[next];
        if (step) speakText(`Step ${next + 1}. ${step.instruction}`);
        return next;
      });
    },
    onPrevStep: () => {
      if (!selectedRecipe) return;
      setCookingMode(true);
      setCookingStepIndex((prev) => {
        const next = Math.max(0, prev - 1);
        const step = selectedRecipe.steps[next];
        if (step) speakText(`Step ${next + 1}. ${step.instruction}`);
        return next;
      });
    },
    onRepeatStep: () => {
      if (!selectedRecipe) return;
      const step = selectedRecipe.steps[cookingStepIndex];
      if (step) speakText(`Step ${cookingStepIndex + 1}. ${step.instruction}`);
    },
    onReadIngredients: () => {
      if (!selectedRecipe) return;
      const list = selectedRecipe.ingredients
        .map((ing) => `${formatQuantity(ing.quantity)} ${ing.unit} ${ing.name}`)
        .join('. ');
      speakText(`Ingredients for ${selectedRecipe.title}: ${list}`);
    },
    onStartTimer: (seconds, label) => {
      addTimer(seconds, label);
    },
    onPauseTimer: pauseAllTimers,
    onResumeTimer: resumeLatestTimer,
    onNavigate: (tab) => {
      setSelectedRecipe(null);
      setActiveTab(tab);
    },
    onSearch: (query) => {
      setSelectedRecipe(null);
      setActiveTab('recipes');
      setSearchQuery(query);
    },
    onToggleDiet: (tag) => {
      setActiveTab('recipes');
      void toggleDietaryPreference(tag);
    },
  });

  const primaryRunningTimer = timers.find((t) => t.running || t.completed) || timers[0];

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7FB] text-[#0F172A]">
      {/* Real Offline Connectivity Banner (only renders when offline) */}
      <OfflineIndicator />

      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-t-[3px] border-t-[#047857] border-b border-[#CBD5E1] shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              setSelectedRecipe(null);
              setActiveTab('recipes');
            }}
            className="font-serif text-xl font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 hover:text-[#047857] transition-colors"
          >
            Hearth &amp; Pantry
          </button>

          {/* Zone 2: Clean Single-Line Text Nav Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#047857] text-[#047857] font-semibold'
                      : 'border-transparent text-[#334155] hover:text-[#0F172A]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action Button */}
          <div className="shrink-0">
            {user ? (
              <button
                type="button"
                onClick={() => setProfileDrawerOpen(true)}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg bg-[#047857] text-white text-sm font-semibold hover:bg-[#065F46] shadow-xs transition-colors whitespace-nowrap shrink-0"
              >
                <User className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="max-w-[120px] truncate">{profile.displayName.split(' ')[0]}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signIn()}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-[#047857] text-white text-sm font-semibold hover:bg-[#065F46] shadow-xs transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        {/* Mobile Compact Horizontal Navigation Row */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden flex items-center gap-1 overflow-x-auto px-4 border-t border-[#CBD5E1] bg-white"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`min-h-[44px] px-3 text-sm font-medium border-b-2 whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#047857] text-[#047857] font-semibold'
                    : 'border-transparent text-[#334155]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Workspace Kitchen Toolbar (Timers, Hands-Free Voice, Large Print, PWA Install) */}
      <div className="border-b border-[#CBD5E1] bg-[#EEF2F7]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={voice.toggleListening}
              className={`inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
                voice.isListening
                  ? 'bg-[#BE123C] border-[#BE123C] text-white'
                  : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:border-[#047857]'
              }`}
            >
              {voice.isListening ? (
                <>
                  <MicOff className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Listening (Stop)</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4 shrink-0 text-[#047857]" aria-hidden="true" />
                  <span>Voice Control</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setPrepModeState({ open: true })}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-semibold border bg-[#ECFDF5] border-[#047857]/45 text-[#065F46] hover:border-[#047857] hover:bg-[#D1FAE5]/70 transition-colors whitespace-nowrap shrink-0"
            >
              <ChefHat className="w-4 h-4 shrink-0 text-[#047857]" aria-hidden="true" />
              <span>
                Prep Mode
                {todayPlannedCount > 0 ? ` (${todayPlannedCount})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTimerDrawerOpen(true)}
              className={`inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
                primaryRunningTimer?.completed
                  ? 'bg-[#FFF1F2] border-[#BE123C] text-[#BE123C]'
                  : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:border-[#047857]'
              }`}
            >
              <Timer className="w-4 h-4 shrink-0 text-[#2563EB]" aria-hidden="true" />
              {primaryRunningTimer ? (
                <span className="font-mono tabular-nums">
                  {primaryRunningTimer.completed
                    ? 'Timer Done!'
                    : formatTimerSeconds(primaryRunningTimer.remainingSeconds)}
                </span>
              ) : (
                <span>Kitchen Timer</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => void toggleLargeTextMode()}
              aria-pressed={profile.largeTextMode}
              className={`inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
                profile.largeTextMode
                  ? 'bg-[#0F172A] border-[#0F172A] text-white'
                  : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:border-[#047857]'
              }`}
            >
              <Type className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{profile.largeTextMode ? 'Large Print: On' : 'Large Print'}</span>
            </button>

            <button
              type="button"
              onClick={() => setReminderModalOpen(true)}
              className={`inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors whitespace-nowrap shrink-0 ${
                dailyReminder.isPromptVisible
                  ? 'bg-[#FFFBEB] border-[#D97706] text-[#92400E]'
                  : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:border-[#047857]'
              }`}
            >
              <Bell className="w-4 h-4 shrink-0 text-[#D97706]" aria-hidden="true" />
              <span className="tabular-nums">
                {profile.dailyReminderEnabled
                  ? `Daily ${formatReminderTime12h(profile.dailyReminderTime)}`
                  : 'Reminders Off'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {voice.lastFeedback && (
              <p className="text-xs text-[#047857] font-semibold hidden lg:block max-w-md truncate">
                {voice.lastFeedback}
              </p>
            )}
            <PWAInstallButton />
            {!user && (
              <button
                type="button"
                onClick={() => setProfileDrawerOpen(true)}
                className="text-sm font-medium text-[#334155] hover:text-[#047857] whitespace-nowrap transition-colors"
              >
                Collections ({recipeCollections.length}) · Favorites ({profile.favoriteRecipeIds.length})
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {dailyReminder.isPromptVisible && (
          <DailyReminderBanner
            pantryCount={profile.pantryIngredients.length}
            todayPlannedCount={todayPlannedCount}
            reminderTime={profile.dailyReminderTime}
            streakDays={dailyReminder.streakDays}
            onCheckPantry={() => {
              dailyReminder.markCheckedInToday();
              setActiveTab('pantry');
              showToast('Daily check-in complete — reviewing your pantry.');
            }}
            onPlanToday={() => {
              dailyReminder.markCheckedInToday();
              setActiveTab('plan');
              showToast("Daily check-in complete — planning today's meals.");
            }}
            onSnooze={() => {
              dailyReminder.snoozeOneHour();
              showToast('Daily reminder snoozed for 1 hour.');
            }}
            onDismiss={dailyReminder.dismissForToday}
          />
        )}

        {activeTab === 'recipes' && (
          <RecipeBrowser
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            onlyReadyToCook={onlyReadyToCook}
            setOnlyReadyToCook={setOnlyReadyToCook}
            selectedCollectionId={selectedCollectionId}
            setSelectedCollectionId={setSelectedCollectionId}
            onOpenPantry={() => setActiveTab('pantry')}
            onOpenProfileCollections={() => setProfileDrawerOpen(true)}
            onSelectRecipe={handleOpenRecipe}
          />
        )}

        {activeTab === 'pantry' && (
          <PantryView
            onSelectRecipe={handleOpenRecipe}
            onBrowseReadyRecipes={() => {
              setOnlyReadyToCook(true);
              setActiveTab('recipes');
            }}
            onGoToGroceries={() => setActiveTab('groceries')}
          />
        )}

        {activeTab === 'plan' && (
          <MealPlanView
            onSelectRecipe={(recipe) => handleOpenRecipe(recipe, false)}
            onGoToGroceries={() => setActiveTab('groceries')}
            onGoToFamily={() => setActiveTab('family')}
            onOpenPrepMode={(dayKey) => setPrepModeState({ open: true, dayKey })}
          />
        )}

        {activeTab === 'groceries' && <GroceryListView />}

        {activeTab === 'nutrition' && <NutritionTrackerView />}

        {activeTab === 'family' && (
          <FamilyCirclesView
            onOpenCirclePlan={(circleId) => {
              setActiveCircleId(circleId);
              setActiveTab('plan');
            }}
            onSelectRecipe={(recipe) => handleOpenRecipe(recipe, false)}
          />
        )}
      </main>

      {/* Clean Quiet Footer */}
      <footer className="border-t border-[#CBD5E1] bg-white mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-sm text-[#334155]">
          <p>
            <strong className="font-serif text-[#0F172A]">Hearth &amp; Pantry</strong> — Built for clear, offline-ready everyday cooking.
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setTimerDrawerOpen(true)}
              className="hover:text-[#047857] transition-colors"
            >
              Voice &amp; Timers
            </button>
            <button
              type="button"
              onClick={() => setProfileDrawerOpen(true)}
              className="hover:text-[#047857] transition-colors"
            >
              Profile &amp; Sync
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('family')}
              className="hover:text-[#047857] transition-colors"
            >
              Family Circles
            </button>
          </div>
        </div>
      </footer>

      {/* Recipe Detail & Guided Cooking Modal */}
      {selectedRecipe && (
        <RecipeDetailModal
          recipe={selectedRecipe}
          cookingStepIndex={cookingStepIndex}
          setCookingStepIndex={setCookingStepIndex}
          cookingMode={cookingMode}
          setCookingMode={setCookingMode}
          onStartTimer={addTimer}
          onClose={() => {
            setSelectedRecipe(null);
            setCookingMode(false);
          }}
        />
      )}

      {/* Multi-Timer & Hands-Free Voice Drawer */}
      <KitchenTimerDrawer
        isOpen={timerDrawerOpen}
        onClose={() => setTimerDrawerOpen(false)}
        timers={timers}
        onAddTimer={addTimer}
        onToggleTimer={toggleTimer}
        onAddOneMinute={addOneMinute}
        onResetTimer={resetTimer}
        onRemoveTimer={removeTimer}
        voiceListening={voice.isListening}
        voiceSupported={voice.isSupported}
        lastTranscript={voice.lastTranscript}
        lastFeedback={voice.lastFeedback}
        onToggleVoice={voice.toggleListening}
        onQuickVoiceCommand={voice.triggerSimulatedCommand}
      />

      {/* Profile, Sync, Collections & Saved Favorites Drawer */}
      <ProfileDrawer
        isOpen={profileDrawerOpen}
        onClose={() => setProfileDrawerOpen(false)}
        onSelectRecipe={(recipe) => handleOpenRecipe(recipe, false)}
        onOpenCollectionInBrowser={(collectionId) => {
          setSelectedCollectionId(collectionId);
          setOnlyReadyToCook(false);
          setActiveTab('recipes');
        }}
        onOpenReminders={() => {
          setProfileDrawerOpen(false);
          setReminderModalOpen(true);
        }}
        checkedInToday={dailyReminder.checkedInToday}
        streakDays={dailyReminder.streakDays}
      />

      {/* Recurring Daily Reminder Settings Modal */}
      {reminderModalOpen && (
        <ReminderSettingsModal
          isOpen={reminderModalOpen}
          onClose={() => setReminderModalOpen(false)}
          enabled={profile.dailyReminderEnabled}
          reminderTime={profile.dailyReminderTime}
          permission={dailyReminder.permission}
          checkedInToday={dailyReminder.checkedInToday}
          streakDays={dailyReminder.streakDays}
          onSaveSettings={updateDailyReminder}
          onRequestPermission={dailyReminder.requestNotificationPermission}
          onTestReminder={dailyReminder.triggerTestReminder}
        />
      )}

      {/* Batch Prep Mode Modal */}
      {prepModeState.open && (
        <PrepModeModal
          isOpen={prepModeState.open}
          initialDayKey={prepModeState.dayKey}
          onClose={() => setPrepModeState({ open: false })}
          onStartTimer={addTimer}
          onGoToGroceries={() => {
            setPrepModeState({ open: false });
            setActiveTab('groceries');
          }}
        />
      )}

      {/* Clean Non-Intrusive Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#0F172A] text-white px-4 py-3 rounded-xl shadow-lg border border-white/10 text-sm font-medium"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <KitchenDataProvider>
        <RecipeThumbnailProvider>
          <HearthAndPantryApp />
        </RecipeThumbnailProvider>
      </KitchenDataProvider>
    </ErrorBoundary>
  );
}
