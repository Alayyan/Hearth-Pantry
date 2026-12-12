import React, { useEffect, useState } from 'react';
import { Check, Folder, FolderPlus, Plus, X } from 'lucide-react';
import { useKitchenData } from '../context/KitchenDataContext';
import { BLUEPRINT_LIMITS, type Recipe } from '../types';

const SUGGESTED_FOLDERS = [
  'Holiday Favorites',
  'Quick Weeknight Dinners',
  'Sunday Meal Prep',
  'Healthy Lunches',
];

interface CollectionPickerModalProps {
  recipe: Recipe | null;
  onClose: () => void;
}

export const CollectionPickerModal: React.FC<CollectionPickerModalProps> = ({
  recipe,
  onClose,
}) => {
  const {
    recipeCollections,
    createRecipeCollection,
    toggleRecipeInCollection,
  } = useKitchenData();

  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!recipe) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [recipe, onClose]);

  if (!recipe) return null;

  const existingNamesLower = new Set(
    recipeCollections.map((c) => c.name.trim().toLowerCase())
  );
  const availableSuggestions = SUGGESTED_FOLDERS.filter(
    (label) => !existingNamesLower.has(label.toLowerCase())
  );

  const handleCreateAndSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    try {
      const created = await createRecipeCollection(trimmed, newDescription, recipe.id);
      if (created) {
        setNewName('');
        setNewDescription('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickSuggestion = async (folderName: string) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await createRecipeCollection(folderName, '', recipe.id);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-[#0F172A]/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="collection-picker-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white border border-[#CBD5E1] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-6 py-4 border-b border-[#CBD5E1] bg-[#F6F7FB]">
          <div className="min-w-0">
            <h2
              id="collection-picker-title"
              className="font-serif text-xl font-semibold text-[#0F172A]"
            >
              Save to Collection
            </h2>
            <p className="text-xs text-[#334155] truncate mt-0.5">{recipe.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close save to collection dialog"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#334155] hover:bg-[#EAEFF7] shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Folder Checklist */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {recipeCollections.length === 0 ? (
            <div className="py-3 space-y-3">
              <p className="text-sm text-[#334155] leading-relaxed">
                You don&apos;t have any custom folders yet. Create one below or start with a quick suggestion:
              </p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_FOLDERS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleQuickSuggestion(suggestion)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F6F7FB] text-xs font-medium text-[#0F172A] hover:border-[#047857] hover:text-[#047857] transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{suggestion}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-[#CBD5E1]">
              {recipeCollections.map((col) => {
                const isMember = col.recipeIds.includes(recipe.id);
                return (
                  <li key={col.id}>
                    <button
                      type="button"
                      onClick={() => void toggleRecipeInCollection(col.id, recipe.id)}
                      aria-pressed={isMember}
                      className="w-full min-h-[56px] py-3 flex items-center justify-between gap-3 text-left group hover:bg-[#F6F7FB] -mx-2 px-2 rounded-lg transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            isMember
                              ? 'bg-[#047857] border-[#047857] text-white'
                              : 'bg-white border-[#94A3B8] group-hover:border-[#047857]'
                          }`}
                        >
                          {isMember && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Folder
                              className={`w-4 h-4 shrink-0 ${
                                isMember ? 'text-[#047857]' : 'text-[#334155]'
                              }`}
                              aria-hidden="true"
                            />
                            <span className="text-sm font-medium text-[#0F172A] truncate">
                              {col.name}
                            </span>
                          </div>
                          {col.description && (
                            <p className="text-xs text-[#334155] truncate mt-0.5">
                              {col.description}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-[#334155] whitespace-nowrap shrink-0">
                        {col.recipeIds.length} {col.recipeIds.length === 1 ? 'recipe' : 'recipes'}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Create New Collection Inline Form */}
          <form
            onSubmit={handleCreateAndSave}
            className="border-t border-[#CBD5E1] pt-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-sm font-medium text-[#0F172A]">
              <FolderPlus className="w-4 h-4 text-[#047857] shrink-0" aria-hidden="true" />
              <span>Create New Collection</span>
            </div>

            <div className="space-y-2.5">
              <div>
                <label htmlFor="picker-new-col-name" className="sr-only">
                  Collection name
                </label>
                <input
                  id="picker-new-col-name"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.COLLECTION_NAME_MAX}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Holiday Favorites, Cozy Soups..."
                  className="w-full min-h-[42px] rounded-lg border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#0F172A] placeholder:text-[#475569]"
                />
              </div>
              <div>
                <label htmlFor="picker-new-col-desc" className="sr-only">
                  Optional collection note
                </label>
                <input
                  id="picker-new-col-desc"
                  type="text"
                  maxLength={BLUEPRINT_LIMITS.COLLECTION_DESC_MAX}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Optional short note (e.g., Ready in 25 min)"
                  className="w-full min-h-[40px] rounded-lg border border-[#CBD5E1] bg-white px-3.5 text-xs text-[#0F172A] placeholder:text-[#475569]"
                />
              </div>
            </div>

            {recipeCollections.length > 0 && availableSuggestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {availableSuggestions.slice(0, 3).map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setNewName(suggestion)}
                    className="min-h-[32px] px-2.5 py-1 rounded-md border border-[#CBD5E1] bg-[#F6F7FB] text-xs text-[#334155] hover:border-[#047857] hover:text-[#0F172A] whitespace-nowrap"
                  >
                    + {suggestion}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 rounded-lg border border-[#CBD5E1] text-sm font-medium text-[#334155] hover:text-[#0F172A]"
              >
                Done
              </button>
              <button
                type="submit"
                disabled={!newName.trim() || submitting}
                className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] disabled:opacity-45 whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Create &amp; Save</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
