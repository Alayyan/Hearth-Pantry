import type { Recipe } from '../types';

/**
 * Fast, deterministic PRNG (Mulberry32) for reproducible per-session shuffling.
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRandomSeed(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] & 0x7fffffff) || 1;
  }
  return Math.floor(Math.random() * 2_147_483_646) + 1;
}

/**
 * Deterministic 32-bit hash for stable randomized tie-breaking across sort modes.
 */
export function hashStringWithSeed(value: string, seed: number): number {
  let h = (2166136261 ^ seed) >>> 0;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Identifies the underlying dish family so two variations of the exact same
 * dish (e.g. "Dal Tadka with Red Split Lentils & Spinach" and
 * "Dal Tadka with Mung Beans & Kale") never appear on the same page together.
 */
export function getRecipeDishFamilyKey(recipe: Recipe): string {
  const worldMatch = recipe.id.match(/^(world-.+)-\d+-\d+$/);
  if (worldMatch) {
    return worldMatch[1];
  }
  const baseTitle = recipe.title
    .toLowerCase()
    .split(/\s+with\s+/)[0]
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return `title:${baseTitle || recipe.id}`;
}

function normalizedTitleKey(recipe: Recipe): string {
  return recipe.title.trim().toLowerCase().replace(/\s+/g, ' ');
}

function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Orders recipes so that:
 * - No duplicate recipe IDs ever appear.
 * - In 'random' mode: every page of `pageSize` recipes is a fresh random mix
 *   where all dishes belong to completely distinct dish families (and distinct
 *   cuisines whenever >= `pageSize` cuisines are available), exhausting one
 *   variation per dish across the entire catalog before any dish repeats on a
 *   much later page.
 * - In 'sorted' mode: preserves the caller's sort priority while spreading
 *   variations of the same dish across rounds so no two variations of the same
 *   dish ever appear together on the same page whenever >= `pageSize` distinct
 *   dishes exist.
 */
export function orderRecipesDiversely<T extends { recipe: Recipe }>(
  items: T[],
  mode: 'random' | 'sorted',
  seed: number,
  pageSize: number
): T[] {
  // Guard against any duplicate recipe IDs
  const seenIds = new Set<string>();
  const uniqueItems: T[] = [];
  for (const item of items) {
    if (seenIds.has(item.recipe.id)) continue;
    seenIds.add(item.recipe.id);
    uniqueItems.push(item);
  }

  if (uniqueItems.length <= 1) return uniqueItems;

  if (mode === 'random') {
    const rng = createSeededRng(seed);
    const shuffled = shuffleInPlace([...uniqueItems], rng);

    // Group into dish-family buckets (each bucket's variations are already shuffled)
    interface FamilyBucket {
      familyKey: string;
      cuisine: string;
      list: T[];
      cursor: number;
    }

    const bucketMap = new Map<string, FamilyBucket>();
    for (const item of shuffled) {
      const familyKey = getRecipeDishFamilyKey(item.recipe);
      let bucket = bucketMap.get(familyKey);
      if (!bucket) {
        bucket = {
          familyKey,
          cuisine: item.recipe.cuisine,
          list: [],
          cursor: 0,
        };
        bucketMap.set(familyKey, bucket);
      }
      bucket.list.push(item);
    }

    let activeBuckets = Array.from(bucketMap.values());
    const result: T[] = [];

    while (activeBuckets.length > 0) {
      // Prioritize buckets in the lowest cursor round so all distinct dishes
      // appear once before any dish repeats on a later page.
      let minCursor = activeBuckets[0].cursor;
      for (let i = 1; i < activeBuckets.length; i++) {
        if (activeBuckets[i].cursor < minCursor) {
          minCursor = activeBuckets[i].cursor;
        }
      }

      const primaryTier: FamilyBucket[] = [];
      const secondaryTier: FamilyBucket[] = [];
      for (const b of activeBuckets) {
        if (b.cursor === minCursor) {
          primaryTier.push(b);
        } else {
          secondaryTier.push(b);
        }
      }

      shuffleInPlace(primaryTier, rng);
      shuffleInPlace(secondaryTier, rng);
      const orderedBuckets = [...primaryTier, ...secondaryTier];

      const page: T[] = [];
      const usedFamilies = new Set<string>();
      const usedCuisines = new Set<string>();
      const usedTitles = new Set<string>();

      // Pass 1: Strictly distinct dish family AND distinct cuisine
      for (const b of orderedBuckets) {
        if (page.length >= pageSize) break;
        if (b.cursor >= b.list.length) continue;
        if (usedFamilies.has(b.familyKey) || usedCuisines.has(b.cuisine)) continue;
        const candidate = b.list[b.cursor];
        const tKey = normalizedTitleKey(candidate.recipe);
        if (usedTitles.has(tKey)) continue;

        b.cursor += 1;
        usedFamilies.add(b.familyKey);
        usedCuisines.add(b.cuisine);
        usedTitles.add(tKey);
        page.push(candidate);
      }

      // Pass 2: Distinct dish family (any cuisine, e.g. when filtered to a single culture)
      if (page.length < pageSize) {
        for (const b of orderedBuckets) {
          if (page.length >= pageSize) break;
          if (b.cursor >= b.list.length) continue;
          if (usedFamilies.has(b.familyKey)) continue;
          const candidate = b.list[b.cursor];
          const tKey = normalizedTitleKey(candidate.recipe);
          if (usedTitles.has(tKey)) continue;

          b.cursor += 1;
          usedFamilies.add(b.familyKey);
          usedTitles.add(tKey);
          page.push(candidate);
        }
      }

      // Pass 3: Fallback only if fewer than `pageSize` distinct dish families remain
      if (page.length < pageSize) {
        let progressed = true;
        while (page.length < pageSize && progressed) {
          progressed = false;
          for (const b of orderedBuckets) {
            if (page.length >= pageSize) break;
            if (b.cursor >= b.list.length) continue;
            page.push(b.list[b.cursor]);
            b.cursor += 1;
            progressed = true;
          }
        }
      }

      for (const item of page) {
        result.push(item);
      }

      activeBuckets = activeBuckets.filter((b) => b.cursor < b.list.length);
    }

    return result;
  }

  // Sorted mode: separate variations of the same dish into sequential rounds
  // while preserving the caller's sort order inside every round, and avoid
  // dish-family collisions across round boundaries on the same page.
  const familyCounts = new Map<string, number>();
  const rounds: T[][] = [];
  for (const item of uniqueItems) {
    const familyKey = getRecipeDishFamilyKey(item.recipe);
    const roundIdx = familyCounts.get(familyKey) ?? 0;
    familyCounts.set(familyKey, roundIdx + 1);
    if (!rounds[roundIdx]) rounds[roundIdx] = [];
    rounds[roundIdx].push(item);
  }

  const queue: T[] = [];
  for (const round of rounds) {
    for (const item of round) {
      queue.push(item);
    }
  }

  const result: T[] = [];
  let deferred: T[] = [];
  let qIdx = 0;

  while (qIdx < queue.length || deferred.length > 0) {
    const page: T[] = [];
    const usedFamilies = new Set<string>();
    const usedTitles = new Set<string>();
    const nextDeferred: T[] = [];

    // First try previously deferred boundary items
    for (const item of deferred) {
      const fKey = getRecipeDishFamilyKey(item.recipe);
      const tKey = normalizedTitleKey(item.recipe);
      if (page.length < pageSize && !usedFamilies.has(fKey) && !usedTitles.has(tKey)) {
        page.push(item);
        usedFamilies.add(fKey);
        usedTitles.add(tKey);
      } else {
        nextDeferred.push(item);
      }
    }

    // Pull from sorted round queue
    while (page.length < pageSize && qIdx < queue.length) {
      const item = queue[qIdx++];
      const fKey = getRecipeDishFamilyKey(item.recipe);
      const tKey = normalizedTitleKey(item.recipe);
      if (!usedFamilies.has(fKey) && !usedTitles.has(tKey)) {
        page.push(item);
        usedFamilies.add(fKey);
        usedTitles.add(tKey);
      } else {
        nextDeferred.push(item);
      }
    }

    // If fewer than `pageSize` distinct families remain in the entire tail,
    // drain deferred items to fill the page
    while (page.length < pageSize && nextDeferred.length > 0) {
      page.push(nextDeferred.shift()!);
    }

    for (const item of page) {
      result.push(item);
    }
    deferred = nextDeferred;
  }

  return result;
}
