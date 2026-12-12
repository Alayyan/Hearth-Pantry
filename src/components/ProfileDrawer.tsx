import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Bell,
  ChevronDown,
  ChevronRight,
  Cloud,
  CloudOff,
  Folder,
  FolderPlus,
  Heart,
  LogOut,
  Pencil,
  Plus,
  Trash2,
  Type,
  X,
} from 'lucide-react';
import { useKitchenData } from '../context/KitchenDataContext';
import { formatReminderTime12h } from '../hooks/useDailyReminder';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { BLUEPRINT_LIMITS, type Recipe } from '../types';
import { CollectionPickerModal } from './CollectionPickerModal';

const STARTER_COLLECTION_IDEAS = [
  'Holiday Favorites',
  'Quick Weeknight Dinners',
  'Sunday Meal Prep',
  'Cozy Soups & Stews',
];

interface ProfileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectRecipe: (recipe: Recipe) => void;
  onOpenCollectionInBrowser: (collectionId: string) => void;
  onOpenReminders: () => void;
  checkedInToday: boolean;
  streakDays: number;
}

export const ProfileDrawer: React.FC<ProfileDrawerProps> = ({
  isOpen,
  onClose,
  onSelectRecipe,
  onOpenCollectionInBrowser,
  onOpenReminders,
  checkedInToday,
  streakDays,
}) => {
  const {
    user,
    profile,
    syncStatus,
    allRecipes,
    recipeCollections,
    createRecipeCollection,
    updateRecipeCollection,
    deleteRecipeCollection,
    removeRecipeFromCollection,
    signIn,
    signOut,
    toggleLargeTextMode,
  } = useKitchenData();
  const isOnline = useOnlineStatus();

  const [showNewForm, setShowNewForm] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [newColDesc, setNewColDesc] = useState('');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pickerRecipe, setPickerRecipe] = useState<Recipe | null>(null);

  const recipeById = useMemo(() => {
    const map = new Map<string, Recipe>();
    for (const r of allRecipes) {
      map.set(r.id, r);
    }
    return map;
  }, [allRecipes]);

  const favoriteRecipes = useMemo(() => {
    const result: Recipe[] = [];
    for (const id of profile.favoriteRecipeIds) {
      const found = recipeById.get(id);
      if (found) result.push(found);
    }
    return result;
  }, [profile.favoriteRecipeIds, recipeById]);

  if (!isOpen) return null;

  const existingNamesLower = new Set(
    recipeCollections.map((c) => c.name.trim().toLowerCase())
  );
  const availableIdeas = STARTER_COLLECTION_IDEAS.filter(
    (idea) => !existingNamesLower.has(idea.toLowerCase())
  );

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    const created = await createRecipeCollection(newColName, newColDesc);
    if (created) {
      setNewColName('');
      setNewColDesc('');
      setShowNewForm(false);
      setExpandedIds((prev) => ({ ...prev, [created.id]: true }));
    }
  };

  const handleStartEdit = (colId: string, name: string, description: string) => {
    setConfirmDeleteId(null);
    setEditingId(colId);
    setEditName(name);
    setEditDesc(description);
  };

  const handleSaveEdit = async (e: React.FormEvent, colId: string) => {
    e.preventDefault();
    if (!editName.trim()) return;
    const ok = await updateRecipeCollection(colId, editName, editDesc);
    if (ok) {
      setEditingId(null);
      setEditName('');
      setEditDesc('');
    }
  };

  const toggleExpanded = (colId: string) => {
    setExpandedIds((prev) => ({ ...prev, [colId]: !prev[colId] }));
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-[#0F172A]/45 flex justify-end"
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-drawer-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="w-full max-w-md bg-white h-full border-l border-[#CBD5E1] flex flex-col shadow-2xl">
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#CBD5E1] bg-[#F6F7FB]">
            <h2 id="profile-drawer-title" className="font-serif text-xl font-semibold text-[#0F172A]">
              Kitchen Profile &amp; Collections
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-[#334155] hover:bg-[#EAEFF7]"
              aria-label="Close profile drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-7">
            {/* Account & Sync Block */}
            <section className="space-y-4 border-b border-[#CBD5E1] pb-6">
              {user ? (
                <div className="space-y-3">
                  <div>
                    <p className="text-lg font-semibold text-[#0F172A]">{profile.displayName}</p>
                    <p className="text-sm text-[#334155]">{profile.email}</p>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-[#047857]">
                    {isOnline ? (
                      <>
                        <Cloud className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>
                          {syncStatus === 'synced'
                            ? 'Cloud & Offline Sync active across devices'
                            : 'Syncing with your devices...'}
                        </span>
                      </>
                    ) : (
                      <>
                        <CloudOff className="w-4 h-4 shrink-0 text-[#B45309]" aria-hidden="true" />
                        <span className="text-[#B45309]">
                          Offline — changes cached locally until signal returns
                        </span>
                      </>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-base font-medium text-[#0F172A]">Local Offline Kitchen Mode</p>
                  <p className="text-sm text-[#334155] leading-relaxed">
                    Sign in with Google to sync your custom collections, favorites, pantry, nutrition logs, and grocery lists across devices.
                  </p>
                  <button
                    type="button"
                    onClick={() => void signIn()}
                    className="w-full min-h-[44px] rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46]"
                  >
                    Sign In with Google
                  </button>
                </div>
              )}
            </section>

            {/* Custom Recipe Collections */}
            <section className="space-y-4 border-b border-[#CBD5E1] pb-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-serif text-lg font-semibold text-[#0F172A]">
                    Recipe Collections{' '}
                    <span className="font-mono tabular-nums text-base font-normal text-[#334155]">
                      ({recipeCollections.length})
                    </span>
                  </h3>
                  <p className="text-xs text-[#334155] mt-0.5">
                    Curate custom folders for holidays, weeknights, or meal prep.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewForm((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-[#047857] text-[#047857] text-xs font-medium hover:bg-[#ECFDF5] transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>New Folder</span>
                </button>
              </div>

              {showNewForm && (
                <form
                  onSubmit={handleCreateCollection}
                  className="bg-[#F6F7FB] border border-[#CBD5E1] rounded-xl p-4 space-y-3"
                >
                  <div>
                    <label
                      htmlFor="profile-new-col-name"
                      className="block text-xs font-medium text-[#334155] mb-1"
                    >
                      Collection Name
                    </label>
                    <input
                      id="profile-new-col-name"
                      type="text"
                      required
                      maxLength={BLUEPRINT_LIMITS.COLLECTION_NAME_MAX}
                      value={newColName}
                      onChange={(e) => setNewColName(e.target.value)}
                      placeholder="e.g., Holiday Favorites, Quick Weeknight Dinners"
                      className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="profile-new-col-desc"
                      className="block text-xs font-medium text-[#334155] mb-1"
                    >
                      Short Note (optional)
                    </label>
                    <input
                      id="profile-new-col-desc"
                      type="text"
                      maxLength={BLUEPRINT_LIMITS.COLLECTION_DESC_MAX}
                      value={newColDesc}
                      onChange={(e) => setNewColDesc(e.target.value)}
                      placeholder="e.g., Dishes everyone asks for at Thanksgiving"
                      className="w-full min-h-[40px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                    />
                  </div>

                  {availableIdeas.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {availableIdeas.slice(0, 3).map((idea) => (
                        <button
                          key={idea}
                          type="button"
                          onClick={() => setNewColName(idea)}
                          className="min-h-[32px] px-2.5 py-1 rounded-md border border-[#CBD5E1] bg-white text-xs text-[#334155] hover:border-[#047857] hover:text-[#0F172A] whitespace-nowrap"
                        >
                          + {idea}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewForm(false);
                        setNewColName('');
                        setNewColDesc('');
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-medium text-[#334155] hover:text-[#0F172A]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={!newColName.trim()}
                      className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#047857] text-white text-xs font-medium hover:bg-[#065F46] disabled:opacity-45"
                    >
                      Create Collection
                    </button>
                  </div>
                </form>
              )}

              {recipeCollections.length === 0 ? (
                <div className="py-2 space-y-3">
                  <p className="text-sm text-[#334155] leading-relaxed">
                    Create your first custom folder to group saved recipes by occasion, season, or cooking time.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {STARTER_COLLECTION_IDEAS.slice(0, 3).map((idea) => (
                      <button
                        key={idea}
                        type="button"
                        onClick={() => void createRecipeCollection(idea)}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F6F7FB] text-xs font-medium text-[#0F172A] hover:border-[#047857] hover:text-[#047857] whitespace-nowrap"
                      >
                        <FolderPlus className="w-3.5 h-3.5 text-[#047857] shrink-0" aria-hidden="true" />
                        <span>{idea}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <ul className="divide-y divide-[#CBD5E1]">
                  {recipeCollections.map((col) => {
                    const isExpanded = Boolean(expandedIds[col.id]);
                    const isEditing = editingId === col.id;
                    const isConfirmingDelete = confirmDeleteId === col.id;
                    const resolvedRecipes = col.recipeIds
                      .map((id) => recipeById.get(id))
                      .filter((r): r is Recipe => Boolean(r));

                    return (
                      <li key={col.id} className="py-3 first:pt-0 last:pb-0 space-y-2.5">
                        {isEditing ? (
                          <form
                            onSubmit={(e) => void handleSaveEdit(e, col.id)}
                            className="bg-[#F6F7FB] border border-[#CBD5E1] rounded-xl p-3 space-y-2.5"
                          >
                            <input
                              type="text"
                              required
                              maxLength={BLUEPRINT_LIMITS.COLLECTION_NAME_MAX}
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              aria-label="Edit collection name"
                              className="w-full min-h-[40px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-sm text-[#0F172A]"
                            />
                            <input
                              type="text"
                              maxLength={BLUEPRINT_LIMITS.COLLECTION_DESC_MAX}
                              value={editDesc}
                              onChange={(e) => setEditDesc(e.target.value)}
                              placeholder="Optional note"
                              aria-label="Edit collection description"
                              className="w-full min-h-[38px] rounded-lg border border-[#CBD5E1] bg-white px-3 text-xs text-[#0F172A]"
                            />
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="min-h-[36px] px-3 py-1 rounded-lg border border-[#CBD5E1] bg-white text-xs font-medium text-[#334155]"
                              >
                                Cancel
                              </button>
                              <button
                                type="submit"
                                disabled={!editName.trim()}
                                className="min-h-[36px] px-3.5 py-1 rounded-lg bg-[#047857] text-white text-xs font-medium hover:bg-[#065F46] disabled:opacity-45"
                              >
                                Save
                              </button>
                            </div>
                          </form>
                        ) : (
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => toggleExpanded(col.id)}
                              aria-expanded={isExpanded}
                              className="flex-1 min-w-0 flex items-start gap-2.5 text-left py-0.5 group"
                            >
                              {isExpanded ? (
                                <ChevronDown
                                  className="w-4 h-4 text-[#334155] mt-0.5 shrink-0"
                                  aria-hidden="true"
                                />
                              ) : (
                                <ChevronRight
                                  className="w-4 h-4 text-[#334155] mt-0.5 shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              <Folder
                                className="w-4 h-4 text-[#047857] mt-0.5 shrink-0"
                                aria-hidden="true"
                              />
                              <div className="min-w-0">
                                <div className="flex items-baseline gap-2">
                                  <span className="text-sm font-medium text-[#0F172A] group-hover:text-[#047857] transition-colors truncate">
                                    {col.name}
                                  </span>
                                  <span className="text-xs font-mono tabular-nums text-[#334155] shrink-0">
                                    {resolvedRecipes.length}
                                  </span>
                                </div>
                                {col.description && (
                                  <p className="text-xs text-[#334155] line-clamp-1 mt-0.5">
                                    {col.description}
                                  </p>
                                )}
                              </div>
                            </button>

                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  onOpenCollectionInBrowser(col.id);
                                  onClose();
                                }}
                                title={`Browse ${col.name} in Recipes`}
                                aria-label={`Browse ${col.name} in Recipes`}
                                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#334155] hover:text-[#047857] hover:bg-[#ECFDF5] transition-colors"
                              >
                                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStartEdit(col.id, col.name, col.description)}
                                title={`Rename ${col.name}`}
                                aria-label={`Rename ${col.name}`}
                                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#334155] hover:text-[#0F172A] hover:bg-[#EAEFF7] transition-colors"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDeleteId((prev) => (prev === col.id ? null : col.id))
                                }
                                title={`Delete ${col.name}`}
                                aria-label={`Delete ${col.name}`}
                                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#334155] hover:text-[#BE123C] hover:bg-[#FFF1F2] transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        )}

                        {isConfirmingDelete && (
                          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#FFF1F2] border border-[#FECDD3] text-xs">
                            <span className="text-[#9F1239] font-medium truncate">
                              Delete &ldquo;{col.name}&rdquo;?
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1 rounded-md bg-white border border-[#CBD5E1] text-[#334155] font-medium"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmDeleteId(null);
                                  void deleteRecipeCollection(col.id);
                                }}
                                className="px-2.5 py-1 rounded-md bg-[#BE123C] text-white font-medium hover:bg-[#9F1239]"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        )}

                        {isExpanded && !isEditing && (
                          <div className="pl-6 space-y-1.5">
                            {resolvedRecipes.length === 0 ? (
                              <p className="text-xs text-[#334155] py-1">
                                No recipes saved here yet. Tap the folder icon on any recipe to add it.
                              </p>
                            ) : (
                              <ul className="divide-y divide-[#CBD5E1]/70">
                                {resolvedRecipes.map((rec) => (
                                  <li
                                    key={rec.id}
                                    className="flex items-center justify-between gap-2 py-2 first:pt-0.5 last:pb-0"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onSelectRecipe(rec);
                                        onClose();
                                      }}
                                      className="flex-1 min-w-0 text-left group"
                                    >
                                      <p className="text-xs font-medium text-[#0F172A] group-hover:text-[#047857] truncate">
                                        {rec.title}
                                      </p>
                                      <p className="text-[11px] text-[#334155] font-mono tabular-nums">
                                        {rec.prepMinutes + rec.cookMinutes} min · {rec.nutrition.calories} kcal
                                      </p>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void removeRecipeFromCollection(col.id, rec.id)}
                                      aria-label={`Remove ${rec.title} from ${col.name}`}
                                      className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-md text-[#475569] hover:text-[#BE123C] hover:bg-[#FFF1F2] shrink-0"
                                    >
                                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                                    </button>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Saved Favorite Meals */}
            <section className="space-y-3 border-b border-[#CBD5E1] pb-6">
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-lg font-semibold text-[#0F172A]">
                  Saved Favorite Meals{' '}
                  <span className="font-mono tabular-nums text-base font-normal text-[#334155]">
                    ({favoriteRecipes.length})
                  </span>
                </h3>
                <Heart className="w-4 h-4 text-[#047857] fill-current" aria-hidden="true" />
              </div>

              {favoriteRecipes.length === 0 ? (
                <p className="text-sm text-[#334155]">
                  Tap the heart button on any recipe to keep it handy here—even offline.
                </p>
              ) : (
                <ul className="divide-y divide-[#CBD5E1]">
                  {favoriteRecipes.map((rec) => (
                    <li key={rec.id} className="flex items-center justify-between gap-2 py-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectRecipe(rec);
                          onClose();
                        }}
                        className="flex-1 min-w-0 text-left hover:text-[#047857] transition-colors"
                      >
                        <p className="text-sm font-medium text-[#0F172A] truncate">{rec.title}</p>
                        <p className="text-xs text-[#334155] font-mono tabular-nums">
                          {rec.prepMinutes + rec.cookMinutes} min · {rec.nutrition.calories} kcal
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPickerRecipe(rec)}
                        title={`Add ${rec.title} to a collection`}
                        aria-label={`Add ${rec.title} to a collection`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#334155] hover:text-[#047857] hover:bg-[#ECFDF5] shrink-0"
                      >
                        <FolderPlus className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Accessibility & Daily Reminders */}
            <section className="space-y-3">
              <h3 className="font-serif text-lg font-semibold text-[#0F172A]">
                Kitchen Preferences
              </h3>
              <button
                type="button"
                onClick={() => void toggleLargeTextMode()}
                className="w-full min-h-[48px] px-4 py-3 rounded-xl border border-[#CBD5E1] bg-[#F6F7FB] flex items-center justify-between gap-4 hover:border-[#047857] transition-colors"
              >
                <span className="inline-flex items-center gap-2.5 text-sm font-medium text-[#0F172A]">
                  <Type className="w-4 h-4 text-[#047857]" aria-hidden="true" />
                  <span>Large Print Kitchen Text</span>
                </span>
                <span className="text-xs font-semibold text-[#047857]">
                  {profile.largeTextMode ? 'ON (118%)' : 'Standard'}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenReminders}
                className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-[#CBD5E1] bg-[#F6F7FB] flex items-center justify-between gap-4 hover:border-[#047857] transition-colors text-left"
              >
                <span className="inline-flex items-center gap-2.5 text-sm font-medium text-[#0F172A]">
                  <Bell className="w-4 h-4 text-[#047857] shrink-0" aria-hidden="true" />
                  <span>
                    <span className="block">Daily Pantry &amp; Meal Reminder</span>
                    <span className="block text-xs font-normal text-[#334155] font-mono tabular-nums">
                      {checkedInToday ? 'Checked in today' : 'Not checked in yet'}
                      {streakDays > 0 ? ` · ${streakDays}-day streak` : ''}
                    </span>
                  </span>
                </span>
                <span className="text-xs font-semibold text-[#047857] whitespace-nowrap font-mono tabular-nums">
                  {profile.dailyReminderEnabled
                    ? formatReminderTime12h(profile.dailyReminderTime)
                    : 'Off'}
                </span>
              </button>
            </section>
          </div>

          {user && (
            <div className="p-6 border-t border-[#CBD5E1] bg-[#F6F7FB]">
              <button
                type="button"
                onClick={async () => {
                  await signOut();
                  onClose();
                }}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg border border-[#CBD5E1] bg-white text-sm font-medium text-[#0F172A] hover:border-[#BE123C] hover:text-[#BE123C] transition-colors"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <CollectionPickerModal
        recipe={pickerRecipe}
        onClose={() => setPickerRecipe(null)}
      />
    </>
  );
};
