import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const VALID_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const VALID_MEALS = ['Breakfast', 'Lunch', 'Dinner'] as const;

type DayKey = (typeof VALID_DAYS)[number];
type MealKey = (typeof VALID_MEALS)[number];

interface CandidateRecipePayload {
  id: string;
  title: string;
  cuisine: string;
  course: string;
  prepMinutes: number;
  cookMinutes: number;
  servings: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  dietaryTags: string[];
  pantryMatchPercent: number;
  matchedPantryItems: string[];
}

interface ValidatedGenerateRequest {
  pantryIngredients: string[];
  favoriteTags: string[];
  favoriteCuisines: string[];
  dietaryPreferences: string[];
  calorieGoal: number;
  proteinGoal: number;
  preferenceNote: string;
  candidates: CandidateRecipePayload[];
}

function sanitizeStringList(input: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(input)) return [];
  const out: string[] = [];
  for (const item of input) {
    if (typeof item !== 'string') continue;
    const cleaned = item.replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
    if (cleaned) out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

function clampNumber(input: unknown, min: number, max: number, fallback: number): number {
  const n = typeof input === 'number' && Number.isFinite(input) ? input : fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function validateRequestBody(body: unknown): { ok: true; data: ValidatedGenerateRequest } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid request payload.' };
  }

  const raw = body as Record<string, unknown>;
  const rawCandidates = raw.candidates;
  if (!Array.isArray(rawCandidates) || rawCandidates.length < 3) {
    return { ok: false, error: 'At least 3 candidate recipes are required to build a weekly plan.' };
  }

  const candidates: CandidateRecipePayload[] = [];
  const seenIds = new Set<string>();

  for (const item of rawCandidates.slice(0, 50)) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Record<string, unknown>;
    if (typeof c.id !== 'string' || typeof c.title !== 'string') continue;
    const id = c.id.trim().slice(0, 128);
    const title = c.title.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120);
    if (!id || !title || seenIds.has(id)) continue;
    seenIds.add(id);

    candidates.push({
      id,
      title,
      cuisine: typeof c.cuisine === 'string' ? c.cuisine.trim().slice(0, 40) : 'Global',
      course: typeof c.course === 'string' ? c.course.trim().slice(0, 32) : 'Dinner',
      prepMinutes: clampNumber(c.prepMinutes, 0, 360, 15),
      cookMinutes: clampNumber(c.cookMinutes, 0, 480, 20),
      servings: clampNumber(c.servings, 1, 16, 2),
      calories: clampNumber(c.calories, 50, 3000, 420),
      protein: clampNumber(c.protein, 0, 250, 20),
      carbs: clampNumber(c.carbs, 0, 350, 45),
      fat: clampNumber(c.fat, 0, 200, 14),
      fiber: clampNumber(c.fiber, 0, 100, 8),
      dietaryTags: sanitizeStringList(c.dietaryTags, 8, 32),
      pantryMatchPercent: clampNumber(c.pantryMatchPercent, 0, 100, 0),
      matchedPantryItems: sanitizeStringList(c.matchedPantryItems, 12, 40),
    });
  }

  if (candidates.length < 3) {
    return { ok: false, error: 'Not enough valid candidate recipes were provided.' };
  }

  const preferenceNote =
    typeof raw.preferenceNote === 'string'
      ? raw.preferenceNote.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 160)
      : '';

  return {
    ok: true,
    data: {
      pantryIngredients: sanitizeStringList(raw.pantryIngredients, 80, 60),
      favoriteTags: sanitizeStringList(raw.favoriteTags, 20, 40),
      favoriteCuisines: sanitizeStringList(raw.favoriteCuisines, 12, 40),
      dietaryPreferences: sanitizeStringList(raw.dietaryPreferences, 15, 40),
      calorieGoal: clampNumber(raw.calorieGoal, 800, 8000, 2000),
      proteinGoal: clampNumber(raw.proteinGoal, 20, 500, 110),
      preferenceNote,
      candidates,
    },
  };
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      const retryable = status === 500 || status === 502 || status === 503 || status === 504;
      if (!retryable || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}

const WEEKLY_PLAN_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    themeTitle: {
      type: Type.STRING,
      description: 'Short, appetizing editorial title for this 7-day menu (under 65 characters).',
    },
    rationale: {
      type: Type.STRING,
      description:
        'Concise 1-2 sentence explanation of how the menu balances nutrition, variety, pantry staples, and favorite recipe tags.',
    },
    pantryHighlights: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Up to 5 stocked pantry ingredients effectively utilized across the week.',
    },
    meals: {
      type: Type.ARRAY,
      description:
        'Exactly 21 entries covering all 7 days (mon, tue, wed, thu, fri, sat, sun) and all 3 meal slots (Breakfast, Lunch, Dinner).',
      items: {
        type: Type.OBJECT,
        properties: {
          day: {
            type: Type.STRING,
            description: 'One of: mon, tue, wed, thu, fri, sat, sun',
          },
          meal: {
            type: Type.STRING,
            description: 'One of: Breakfast, Lunch, Dinner',
          },
          recipeId: {
            type: Type.STRING,
            description: 'Exact recipe id selected from the provided candidate list.',
          },
          servings: {
            type: Type.INTEGER,
            description: 'Recommended servings count (1 to 6).',
          },
          reason: {
            type: Type.STRING,
            description: 'Short 6-12 word reason why this dish fits this day and slot.',
          },
        },
        required: ['day', 'meal', 'recipeId', 'servings', 'reason'],
      },
    },
  },
  required: ['themeTitle', 'rationale', 'pantryHighlights', 'meals'],
};

interface ValidatedThumbnailRequest {
  recipeId: string;
  title: string;
  cuisine: string;
  course: string;
  summary: string;
  ingredients: string[];
  dietaryTags: string[];
  forceRegenerate: boolean;
}

const THUMBNAIL_CACHE_MAX = 250;
const serverThumbnailCache = new Map<string, string>();
const inFlightThumbnails = new Map<string, Promise<string>>();

function setCachedThumbnail(recipeId: string, dataUrl: string) {
  if (serverThumbnailCache.has(recipeId)) {
    serverThumbnailCache.delete(recipeId);
  }
  serverThumbnailCache.set(recipeId, dataUrl);
  if (serverThumbnailCache.size > THUMBNAIL_CACHE_MAX) {
    const oldestKey = serverThumbnailCache.keys().next().value;
    if (oldestKey) serverThumbnailCache.delete(oldestKey);
  }
}

function validateThumbnailBody(
  body: unknown
): { ok: true; data: ValidatedThumbnailRequest } | { ok: false; error: string } {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid recipe thumbnail payload.' };
  }
  const raw = body as Record<string, unknown>;
  const recipeId = typeof raw.recipeId === 'string' ? raw.recipeId.trim().slice(0, 128) : '';
  const title =
    typeof raw.title === 'string'
      ? raw.title.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 120)
      : '';

  if (!recipeId || !/^[a-zA-Z0-9_-]+$/.test(recipeId)) {
    return { ok: false, error: 'A valid recipeId is required.' };
  }
  if (!title) {
    return { ok: false, error: 'A recipe title is required.' };
  }

  return {
    ok: true,
    data: {
      recipeId,
      title,
      cuisine:
        typeof raw.cuisine === 'string' && raw.cuisine.trim()
          ? raw.cuisine.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 40)
          : 'Global',
      course:
        typeof raw.course === 'string' && raw.course.trim()
          ? raw.course.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 32)
          : 'Main Dish',
      summary:
        typeof raw.summary === 'string'
          ? raw.summary.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 220)
          : '',
      ingredients: sanitizeStringList(raw.ingredients, 8, 48),
      dietaryTags: sanitizeStringList(raw.dietaryTags, 6, 32),
      forceRegenerate: Boolean(raw.forceRegenerate),
    },
  };
}

function buildFoodPhotoPrompt(req: ValidatedThumbnailRequest): string {
  const ingPhrase =
    req.ingredients.length > 0 ? `featuring ${req.ingredients.slice(0, 5).join(', ')}` : '';
  const dietCue = req.dietaryTags.includes('Vegan')
    ? '100% vibrant plant-based presentation, no meat or dairy'
    : req.dietaryTags.includes('Vegetarian')
      ? 'fresh vegetarian presentation'
      : 'wholesome home-cooked presentation';

  return [
    `Editorial overhead 45-degree food photography of "${req.title}", an authentic ${req.cuisine} ${req.course.toLowerCase()} ${ingPhrase}.`,
    `${dietCue}.`,
    'Plated in a handcrafted matte stoneware bowl or ceramic plate resting on a natural pale linen cloth and warm oak kitchen table.',
    'Soft morning window light, gentle natural shadows, crisp fresh herb garnish, rich appetizing organic textures, shallow depth of field, high-resolution culinary magazine photography.',
    'No text, no labels, no logos, no watermarks, no hands, no cutlery clutter.',
  ]
    .filter(Boolean)
    .join(' ');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.post('/api/meal-plan/generate', async (req: Request, res: Response) => {
    const validated = validateRequestBody(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Please check Settings > Secrets to set GEMINI_API_KEY.',
      });
      return;
    }

    const payload = validated.data;
    const candidateMap = new Map(payload.candidates.map((c) => [c.id, c]));

    const compactCatalog = payload.candidates.map((c) => ({
      id: c.id,
      title: c.title,
      cuisine: c.cuisine,
      course: c.course,
      timeMin: c.prepMinutes + c.cookMinutes,
      servings: c.servings,
      kcal: c.calories,
      proteinG: c.protein,
      fiberG: c.fiber,
      tags: c.dietaryTags,
      pantryPct: c.pantryMatchPercent,
      usesPantry: c.matchedPantryItems.slice(0, 5),
    }));

    const promptText = [
      'Design a balanced 7-day meal plan (Monday through Sunday, Breakfast, Lunch, and Dinner — 21 slots total) using ONLY recipe IDs from the provided candidate catalog.',
      '',
      `Stocked Pantry Ingredients (${payload.pantryIngredients.length}): ${
        payload.pantryIngredients.length > 0 ? payload.pantryIngredients.join(', ') : 'None listed yet'
      }`,
      `Favorite Recipe Tags: ${
        payload.favoriteTags.length > 0 ? payload.favoriteTags.join(', ') : 'Balanced everyday cooking'
      }`,
      `Favorite Cuisines: ${
        payload.favoriteCuisines.length > 0 ? payload.favoriteCuisines.join(', ') : 'Diverse global cuisines'
      }`,
      `Active Dietary Preferences: ${
        payload.dietaryPreferences.length > 0 ? payload.dietaryPreferences.join(', ') : 'None specified'
      }`,
      `Daily Nutrition Targets: ~${payload.calorieGoal} kcal/day, ~${payload.proteinGoal}g protein/day`,
      payload.preferenceNote ? `User Focus Note: ${payload.preferenceNote}` : '',
      '',
      'Planning Rules:',
      '1. Every recipeId MUST match an exact id from the Candidate Catalog JSON below.',
      '2. Match Breakfast slots with Breakfast-appropriate dishes, Lunch slots with Lunch/Soup/Salad/Bowl dishes, and Dinner slots with hearty Dinner/Soup & Stew dishes.',
      '3. Maximize pantry ingredient usage across the week while maintaining delicious variety across cuisines and proteins — avoid repeating the same dish on consecutive days.',
      '4. Balance daily calories and protein reasonably around the user targets.',
      '5. Keep reasons crisp, practical, and under 12 words each.',
      '',
      `Candidate Catalog JSON:\n${JSON.stringify(compactCatalog)}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: promptText,
          config: {
            systemInstruction:
              'You are a thoughtful home-cooking nutritionist and culinary meal planner for Hearth & Pantry. Return strictly valid JSON matching the schema, referencing only provided candidate recipe IDs.',
            responseMimeType: 'application/json',
            responseSchema: WEEKLY_PLAN_SCHEMA,
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'The AI returned an empty meal plan. Please try again.' });
        return;
      }

      let parsed: {
        themeTitle?: string;
        rationale?: string;
        pantryHighlights?: string[];
        meals?: Array<{
          day?: string;
          meal?: string;
          recipeId?: string;
          servings?: number;
          reason?: string;
        }>;
      };

      try {
        parsed = JSON.parse(rawText);
      } catch {
        res.status(502).json({ error: 'Could not parse the AI meal plan response. Please try again.' });
        return;
      }

      const validDaySet = new Set<string>(VALID_DAYS);
      const validMealSet = new Set<string>(VALID_MEALS);
      const slotMap = new Map<
        string,
        { day: DayKey; meal: MealKey; recipeId: string; servings: number; reason: string }
      >();

      if (Array.isArray(parsed.meals)) {
        for (const item of parsed.meals) {
          const day = typeof item.day === 'string' ? item.day.trim().toLowerCase() : '';
          const meal = typeof item.meal === 'string' ? item.meal.trim() : '';
          const recipeId = typeof item.recipeId === 'string' ? item.recipeId.trim() : '';

          if (!validDaySet.has(day) || !validMealSet.has(meal)) continue;
          const candidate = candidateMap.get(recipeId);
          if (!candidate) continue;

          const slotKey = `${day}_${meal}`;
          slotMap.set(slotKey, {
            day: day as DayKey,
            meal: meal as MealKey,
            recipeId: candidate.id,
            servings: clampNumber(item.servings, 1, 6, candidate.servings),
            reason:
              typeof item.reason === 'string' && item.reason.trim()
                ? item.reason.trim().slice(0, 120)
                : `Balanced ${candidate.cuisine} pick`,
          });
        }
      }

      if (slotMap.size === 0) {
        res.status(502).json({
          error: 'The AI response did not match valid recipes in your catalog. Please try again.',
        });
        return;
      }

      const normalizedMeals = Array.from(slotMap.values());
      const themeTitle =
        typeof parsed.themeTitle === 'string' && parsed.themeTitle.trim()
          ? parsed.themeTitle.trim().slice(0, 80)
          : 'Balanced Pantry-First Weekly Menu';
      const rationale =
        typeof parsed.rationale === 'string' && parsed.rationale.trim()
          ? parsed.rationale.trim().slice(0, 320)
          : 'Curated from your stocked pantry staples and favorite recipe tags for balanced daily nutrition.';
      const pantryHighlights = sanitizeStringList(parsed.pantryHighlights, 6, 40);

      res.json({
        themeTitle,
        rationale,
        pantryHighlights,
        meals: normalizedMeals,
      });
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 400 || status === 403) {
        res.status(status).json({
          error:
            'Gemini API authentication failed. Please check your GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error:
            'AI rate limit reached right now. Please wait a moment and try again, or check your API key quota in Settings > Secrets.',
        });
        return;
      }
      console.error('[api/meal-plan/generate] Error:', err instanceof Error ? err.message : err);
      res.status(502).json({
        error: 'Unable to generate a weekly meal plan right now. Please try again shortly.',
      });
    }
  });

  app.post('/api/recipes/thumbnail', async (req: Request, res: Response) => {
    const validated = validateThumbnailBody(req.body);
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const payload = validated.data;

    if (!payload.forceRegenerate) {
      const cached = serverThumbnailCache.get(payload.recipeId);
      if (cached) {
        res.json({ recipeId: payload.recipeId, imageUrl: cached, cached: true });
        return;
      }
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Please select a billing-enabled API key in Settings > Secrets.',
      });
      return;
    }

    const runGeneration = async (): Promise<string> => {
      const prompt = buildFoodPhotoPrompt(payload);
      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-3.1-flash-lite-image',
          contents: {
            parts: [{ text: prompt }],
          },
          config: {
            imageConfig: {
              aspectRatio: '4:3',
            },
          },
        })
      );

      const parts = response.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        if (part.inlineData?.data) {
          const mime = part.inlineData.mimeType ?? 'image/png';
          const dataUrl = `data:${mime};base64,${part.inlineData.data}`;
          setCachedThumbnail(payload.recipeId, dataUrl);
          return dataUrl;
        }
      }

      throw new Error('IMAGE_PART_MISSING');
    };

    try {
      let promise = !payload.forceRegenerate ? inFlightThumbnails.get(payload.recipeId) : undefined;
      if (!promise) {
        promise = runGeneration().finally(() => {
          inFlightThumbnails.delete(payload.recipeId);
        });
        inFlightThumbnails.set(payload.recipeId, promise);
      }

      const imageUrl = await promise;
      res.json({ recipeId: payload.recipeId, imageUrl, cached: false });
    } catch (err) {
      const status = (err as { status?: number })?.status;
      if (status === 400 || status === 403) {
        res.status(status).json({
          error:
            'Image generation requires a valid billing-enabled Gemini API key. Please check Settings > Secrets.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error:
            'Image generation rate limit reached. Please pause a moment and try again, or verify your paid API key quota in Settings > Secrets.',
        });
        return;
      }
      console.error('[api/recipes/thumbnail] Error:', err instanceof Error ? err.message : err);
      res.status(502).json({
        error: 'Could not generate a recipe photo right now. Please try again.',
      });
    }
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    if (disableHmr) {
      // When HMR is disabled, serve a lightweight /@vite/client shim that preserves
      // dev CSS injection and module hot-context stubs without opening a failing WebSocket.
      app.get('/@vite/client', (_req: Request, res: Response) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return pathname + '?' + queryToInject + (search ? '&' + search.slice(1) : '') + (hash || '');
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: disableHmr ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Hearth & Pantry server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
