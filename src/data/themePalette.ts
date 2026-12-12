/**
 * Centralized Editorial Jewel-Tone Palette for Hearth & Pantry.
 * Designed for vibrant visual clarity, refined warmth, and WCAG AA/AAA legibility.
 */

export const THEME_COLORS = {
  // 60% Neutral Canvas & Crisp Surfaces
  canvas: '#F6F7FB',
  surface: '#FFFFFF',
  subtle: '#EAEFF7',
  toolbar: '#EEF2F7',
  border: '#CBD5E1',
  borderStrong: '#94A3B8',

  // High-Contrast Editorial Ink
  ink: '#0F172A',
  inkSoft: '#1E293B',
  muted: '#334155',
  subtleInk: '#475569',

  // 10% Primary Accent — Vibrant Botanical Emerald
  accent: '#047857',
  accentHover: '#065F46',
  accentBright: '#059669',
  accentSoft: '#ECFDF5',
  accentTint: '#D1FAE5',
  accentOnDark: '#A7F3D0',

  // Semantic Jewel Accents
  cobalt: '#2563EB',
  cobaltDeep: '#1D4ED8',
  saffron: '#D97706',
  saffronText: '#B45309',
  saffronDeep: '#92400E',
  saffronSoft: '#FEF3C7',
  crimson: '#BE123C',
  crimsonHover: '#9F1239',
  crimsonSoft: '#FFF1F2',
  crimsonBorder: '#FECDD3',
  amethyst: '#7C3AED',
} as const;

export const CHART_SERIES_COLORS = [
  THEME_COLORS.accent,   // Vibrant Botanical Emerald
  THEME_COLORS.saffron,  // Burnished Saffron Gold
  THEME_COLORS.cobalt,   // Royal Cobalt
  THEME_COLORS.amethyst, // Imperial Amethyst
] as const;

export const CHART_HEATMAP_SCALE = [
  THEME_COLORS.subtle,
  '#34D399',
  THEME_COLORS.accent,
] as const;

export const BOTANICAL_CARD_THEMES = {
  sage: { bg: '#E6F7F0', stroke: '#047857', label: 'Garden Greens' },
  ochre: { bg: '#FEF3D6', stroke: '#B45309', label: 'Warm Spice' },
  slate: { bg: '#E6F0FA', stroke: '#1D4ED8', label: 'Skillet Harvest' },
  olive: { bg: '#ECF5D8', stroke: '#3F6212', label: 'Everyday Bowl' },
  plum: { bg: '#F4EAFB', stroke: '#7E22CE', label: 'Quick Bistro' },
  wheat: { bg: '#FDECEF', stroke: '#BE123C', label: 'Village Pantry' },
} as const;

/**
 * Parses a 6-digit hex color string into linear RGB channels [0..255].
 */
export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new Error(`Invalid 6-digit hex color: ${hex}`);
  }
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

/**
 * Computes WCAG 2.1 relative luminance for a hex color.
 */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Computes WCAG 2.1 contrast ratio between two hex colors (range 1..21).
 */
export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexA);
  const lumB = relativeLuminance(hexB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}
