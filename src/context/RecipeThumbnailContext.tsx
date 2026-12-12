import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useKitchenData } from './KitchenDataContext';
import type { Recipe } from '../types';

const DB_NAME = 'hearth_pantry_thumbnails_db';
const DB_VERSION = 1;
const STORE_NAME = 'thumbnails';
const AUTO_GEN_STORAGE_KEY = 'hearth_pantry_auto_thumbnails_v1';

interface StoredThumbnailRecord {
  recipeId: string;
  dataUrl: string;
  createdAt: number;
}

export interface BatchThumbnailState {
  active: boolean;
  completed: number;
  total: number;
  failed: number;
  currentTitle: string;
}

interface RecipeThumbnailContextValue {
  getThumbnail: (recipeId: string) => string | undefined;
  isGenerating: (recipeId: string) => boolean;
  generatedCount: number;
  autoGenerateOnBrowse: boolean;
  setAutoGenerateOnBrowse: (enabled: boolean) => void;
  batchState: BatchThumbnailState;
  lastError: string | null;
  clearLastError: () => void;
  generateThumbnail: (recipe: Recipe, forceRegenerate?: boolean) => Promise<string | null>;
  generateBatchThumbnails: (
    recipes: Recipe[],
    options?: { silent?: boolean }
  ) => Promise<{ generated: number; failed: number }>;
  cancelBatch: () => void;
  clearGeneratedThumbnails: () => Promise<void>;
}

const RecipeThumbnailContext = createContext<RecipeThumbnailContextValue | null>(null);

function openThumbnailDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'recipeId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readAllThumbnailsFromDb(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const db = await openThumbnailDb();
  if (!db) return map;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const records = Array.isArray(req.result) ? (req.result as StoredThumbnailRecord[]) : [];
        for (const rec of records) {
          if (rec && typeof rec.recipeId === 'string' && typeof rec.dataUrl === 'string') {
            map.set(rec.recipeId, rec.dataUrl);
          }
        }
        resolve(map);
      };
      req.onerror = () => resolve(map);
    } catch {
      resolve(map);
    }
  });
}

async function writeThumbnailToDb(recipeId: string, dataUrl: string): Promise<void> {
  const db = await openThumbnailDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put({
        recipeId,
        dataUrl,
        createdAt: Date.now(),
      } satisfies StoredThumbnailRecord);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function clearThumbnailsDb(): Promise<void> {
  const db = await openThumbnailDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Compresses generated high-res PNG/JPEG data URLs into crisp 640x480 WebP/JPEG thumbnails
 * (~40KB each) so hundreds or thousands of generated recipe photos cache smoothly offline.
 */
function compressThumbnailDataUrl(dataUrl: string): Promise<string> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve(dataUrl);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const targetW = 640;
        const targetH = 480;
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        // Center-crop to 4:3 cleanly
        const srcRatio = img.width / Math.max(1, img.height);
        const dstRatio = targetW / targetH;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;
        if (srcRatio > dstRatio) {
          sw = img.height * dstRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / dstRatio;
          sy = (img.height - sh) / 2;
        }
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);

        const webp = canvas.toDataURL('image/webp', 0.84);
        if (webp.startsWith('data:image/webp')) {
          resolve(webp);
          return;
        }
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export const RecipeThumbnailProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { showToast } = useKitchenData();

  const [thumbnails, setThumbnails] = useState<Map<string, string>>(() => new Map());
  const [generatingIds, setGeneratingIds] = useState<Set<string>>(() => new Set());
  const [lastError, setLastError] = useState<string | null>(null);
  const [autoGenerateOnBrowse, setAutoGenerateOnBrowseState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(AUTO_GEN_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [batchState, setBatchState] = useState<BatchThumbnailState>({
    active: false,
    completed: 0,
    total: 0,
    failed: 0,
    currentTitle: '',
  });

  const thumbnailsRef = useRef(thumbnails);
  thumbnailsRef.current = thumbnails;

  const inFlightRef = useRef<Map<string, Promise<string | null>>>(new Map());
  const batchCancelRef = useRef(false);

  // Hydrate offline thumbnail cache from IndexedDB on mount
  useEffect(() => {
    let active = true;
    void readAllThumbnailsFromDb().then((stored) => {
      if (active && stored.size > 0) {
        setThumbnails(stored);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const setAutoGenerateOnBrowse = useCallback((enabled: boolean) => {
    setAutoGenerateOnBrowseState(enabled);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(AUTO_GEN_STORAGE_KEY, String(enabled));
      } catch {
        // Ignore storage errors
      }
    }
  }, []);

  const getThumbnail = useCallback(
    (recipeId: string) => thumbnails.get(recipeId),
    [thumbnails]
  );

  const isGenerating = useCallback(
    (recipeId: string) => generatingIds.has(recipeId),
    [generatingIds]
  );

  const generateThumbnail = useCallback(
    async (recipe: Recipe, forceRegenerate = false): Promise<string | null> => {
      if (!forceRegenerate) {
        const existing = thumbnailsRef.current.get(recipe.id);
        if (existing) return existing;
      }

      const activePromise = !forceRegenerate ? inFlightRef.current.get(recipe.id) : undefined;
      if (activePromise) return activePromise;

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const msg = 'You are offline. Previously generated photos remain cached locally.';
        setLastError(msg);
        showToast(msg);
        return null;
      }

      const task = (async (): Promise<string | null> => {
        setGeneratingIds((prev) => {
          const next = new Set(prev);
          next.add(recipe.id);
          return next;
        });

        try {
          const res = await fetch('/api/recipes/thumbnail', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              recipeId: recipe.id,
              title: recipe.title,
              cuisine: recipe.cuisine,
              course: recipe.course,
              summary: recipe.summary,
              ingredients: recipe.ingredients.slice(0, 8).map((i) => i.name),
              dietaryTags: recipe.dietaryTags.slice(0, 6),
              forceRegenerate,
            }),
          });

          const data = (await res.json().catch(() => ({}))) as {
            imageUrl?: string;
            error?: string;
          };

          if (!res.ok || !data.imageUrl) {
            const errMsg = data.error || `Thumbnail request failed (HTTP ${res.status}).`;
            setLastError(errMsg);
            return null;
          }

          const optimized = await compressThumbnailDataUrl(data.imageUrl);
          setThumbnails((prev) => {
            const next = new Map(prev);
            next.set(recipe.id, optimized);
            return next;
          });
          setLastError(null);
          void writeThumbnailToDb(recipe.id, optimized);
          return optimized;
        } catch {
          setLastError('Network error while generating recipe photo.');
          return null;
        } finally {
          setGeneratingIds((prev) => {
            const next = new Set(prev);
            next.delete(recipe.id);
            return next;
          });
          inFlightRef.current.delete(recipe.id);
        }
      })();

      inFlightRef.current.set(recipe.id, task);
      return task;
    },
    [showToast]
  );

  const cancelBatch = useCallback(() => {
    batchCancelRef.current = true;
  }, []);

  const generateBatchThumbnails = useCallback(
    async (
      recipes: Recipe[],
      options?: { silent?: boolean }
    ): Promise<{ generated: number; failed: number }> => {
      const queue = recipes.filter(
        (r) => !r.imageUrl && !thumbnailsRef.current.has(r.id)
      );
      if (queue.length === 0) {
        if (!options?.silent) {
          showToast('All recipes on this page already have thumbnails.');
        }
        return { generated: 0, failed: 0 };
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (!options?.silent) {
          showToast('Connect to the internet to generate new recipe photos.');
        }
        return { generated: 0, failed: 0 };
      }

      batchCancelRef.current = false;
      setBatchState({
        active: true,
        completed: 0,
        total: queue.length,
        failed: 0,
        currentTitle: queue[0].title,
      });

      let generated = 0;
      let failed = 0;
      let cursor = 0;
      let consecutiveFailures = 0;
      const concurrency = 2;

      const worker = async () => {
        while (!batchCancelRef.current) {
          const idx = cursor++;
          if (idx >= queue.length) break;
          const recipe = queue[idx];

          setBatchState((prev) => ({
            ...prev,
            currentTitle: recipe.title,
          }));

          const result = await generateThumbnail(recipe, false);
          if (result) {
            generated += 1;
            consecutiveFailures = 0;
          } else {
            failed += 1;
            consecutiveFailures += 1;
            // Stop early if API key or quota is failing repeatedly
            if (consecutiveFailures >= 2) {
              batchCancelRef.current = true;
            }
          }

          setBatchState((prev) => ({
            ...prev,
            completed: generated + failed,
            failed,
          }));
        }
      };

      await Promise.all(
        Array.from({ length: Math.min(concurrency, queue.length) }, () => worker())
      );

      setBatchState({
        active: false,
        completed: 0,
        total: 0,
        failed: 0,
        currentTitle: '',
      });

      if (!options?.silent) {
        if (generated > 0 && failed === 0) {
          showToast(`Generated and cached ${generated} recipe ${generated === 1 ? 'photo' : 'photos'}.`);
        } else if (generated > 0 && failed > 0) {
          showToast(`Generated ${generated} photos (${failed} could not be created).`);
        } else if (failed > 0) {
          showToast('Could not generate thumbnails. Check Settings > Secrets for your API key.');
        }
      }

      return { generated, failed };
    },
    [generateThumbnail, showToast]
  );

  const clearGeneratedThumbnails = useCallback(async () => {
    await clearThumbnailsDb();
    setThumbnails(new Map());
    showToast('Cleared locally cached AI recipe photos.');
  }, [showToast]);

  const clearLastError = useCallback(() => setLastError(null), []);

  return (
    <RecipeThumbnailContext.Provider
      value={{
        getThumbnail,
        isGenerating,
        generatedCount: thumbnails.size,
        autoGenerateOnBrowse,
        setAutoGenerateOnBrowse,
        batchState,
        lastError,
        clearLastError,
        generateThumbnail,
        generateBatchThumbnails,
        cancelBatch,
        clearGeneratedThumbnails,
      }}
    >
      {children}
    </RecipeThumbnailContext.Provider>
  );
};

export function useRecipeThumbnails() {
  const ctx = useContext(RecipeThumbnailContext);
  if (!ctx) {
    throw new Error('useRecipeThumbnails must be used inside RecipeThumbnailProvider');
  }
  return ctx;
}
