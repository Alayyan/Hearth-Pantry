import React, { useEffect, useState } from 'react';
import { Camera, Loader2, RefreshCw } from 'lucide-react';
import { useRecipeThumbnails } from '../context/RecipeThumbnailContext';
import { BOTANICAL_CARD_THEMES } from '../data/themePalette';
import type { Recipe } from '../types';

interface RecipeVisualProps {
  recipe: Recipe;
  className?: string;
  allowGenerate?: boolean;
  allowRegenerate?: boolean;
}

const ACCENT_THEMES = BOTANICAL_CARD_THEMES;

export const RecipeVisual: React.FC<RecipeVisualProps> = ({
  recipe,
  className = '',
  allowGenerate = false,
  allowRegenerate = false,
}) => {
  const { getThumbnail, isGenerating, generateThumbnail } = useRecipeThumbnails();
  const [imgFailed, setImgFailed] = useState(false);

  const generatedUrl = getThumbnail(recipe.id);
  const resolvedUrl = recipe.imageUrl || generatedUrl;
  const generating = isGenerating(recipe.id);

  // Reset image failure state whenever a new URL arrives (e.g., after generation)
  useEffect(() => {
    setImgFailed(false);
  }, [resolvedUrl]);

  if (resolvedUrl && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-[#EAEFF7] ${className}`}>
        <img
          src={resolvedUrl}
          alt={`${recipe.title} — ${recipe.cuisine} dish`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />

        {generating && (
          <div className="absolute inset-0 bg-[#0F172A]/55 flex items-center justify-center">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0F172A]/90 text-white text-xs font-medium">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
              <span>Refreshing photo…</span>
            </span>
          </div>
        )}

        {allowRegenerate && !recipe.imageUrl && !generating && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void generateThumbnail(recipe, true);
            }}
            aria-label={`Regenerate photo for ${recipe.title}`}
            className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-[#0F172A]/85 text-white text-xs font-medium hover:bg-[#047857] transition-colors backdrop-blur-xs"
          >
            <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>New Photo</span>
          </button>
        )}
      </div>
    );
  }

  const theme = ACCENT_THEMES[recipe.botanicalAccent || 'sage'];

  return (
    <div
      className={`relative overflow-hidden flex flex-col justify-between p-6 select-none ${className}`}
      style={{ backgroundColor: theme.bg }}
      aria-label={`${recipe.title} botanical culinary illustration`}
    >
      <div
        className="flex items-center justify-between text-xs font-medium tracking-wide"
        style={{ color: theme.stroke }}
      >
        <span>{recipe.cuisine}</span>
        <span>{recipe.course}</span>
      </div>

      <svg
        viewBox="0 0 220 110"
        className="w-full max-w-[190px] mx-auto my-2 opacity-90"
        fill="none"
        aria-hidden="true"
      >
        <ellipse cx="110" cy="74" rx="68" ry="22" stroke={theme.stroke} strokeWidth="1.75" />
        <ellipse
          cx="110"
          cy="70"
          rx="50"
          ry="14"
          stroke={theme.stroke}
          strokeWidth="1.2"
          strokeDasharray="3 4"
        />
        <path
          d="M110 68 C110 42 126 24 148 20 C144 42 132 58 110 68 Z"
          stroke={theme.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M110 68 C108 44 94 28 72 26 C78 46 90 60 110 68 Z"
          stroke={theme.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path d="M110 68 L110 18" stroke={theme.stroke} strokeWidth="1.5" strokeLinecap="round" />
        <circle cx="110" cy="14" r="3.5" fill={theme.stroke} />
      </svg>

      {allowGenerate && (
        <div className="flex justify-center pb-1">
          <button
            type="button"
            disabled={generating}
            onClick={(e) => {
              e.stopPropagation();
              void generateThumbnail(recipe, false);
            }}
            aria-label={`Generate thumbnail photo for ${recipe.title}`}
            className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg bg-white/95 border border-[#0F172A]/15 text-[#0F172A] text-xs font-medium hover:border-[#047857] hover:text-[#047857] disabled:opacity-75 transition-colors shadow-xs whitespace-nowrap"
          >
            {generating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#047857] shrink-0" aria-hidden="true" />
                <span>Creating photo…</span>
              </>
            ) : (
              <>
                <Camera className="w-3.5 h-3.5 text-[#047857] shrink-0" aria-hidden="true" />
                <span>Generate Photo</span>
              </>
            )}
          </button>
        </div>
      )}

      <div className="flex items-center justify-between text-xs font-medium text-[#334155] border-t border-[#0F172A]/12 pt-2.5">
        <span className="truncate pr-2">
          {recipe.ingredients
            .slice(0, 3)
            .map((i) => i.pantryKey || i.name)
            .join(' · ')}
        </span>
        <span className="font-mono tabular-nums font-semibold text-[#0F172A] shrink-0">
          {recipe.nutrition.calories} kcal
        </span>
      </div>
    </div>
  );
};
