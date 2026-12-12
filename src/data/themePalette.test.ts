import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOTANICAL_CARD_THEMES,
  THEME_COLORS,
  contrastRatio,
} from './themePalette';

test('primary and secondary ink meet WCAG AAA (>= 7:1) on canvas, surface, and subtle surfaces', () => {
  const surfaces = [
    THEME_COLORS.surface,
    THEME_COLORS.canvas,
    THEME_COLORS.subtle,
    THEME_COLORS.toolbar,
  ];
  for (const bg of surfaces) {
    assert.ok(
      contrastRatio(THEME_COLORS.ink, bg) >= 7.0,
      `Primary ink on ${bg} should meet AAA (>= 7.0)`
    );
    assert.ok(
      contrastRatio(THEME_COLORS.muted, bg) >= 7.0,
      `Muted ink on ${bg} should meet AAA (>= 7.0)`
    );
  }
});

test('primary, hover, and semantic buttons meet WCAG AA (>= 4.5:1) with white text', () => {
  assert.ok(contrastRatio('#FFFFFF', THEME_COLORS.accent) >= 4.5);
  assert.ok(contrastRatio('#FFFFFF', THEME_COLORS.accentHover) >= 7.0);
  assert.ok(contrastRatio('#FFFFFF', THEME_COLORS.crimson) >= 4.5);
  assert.ok(contrastRatio('#FFFFFF', THEME_COLORS.crimsonHover) >= 7.0);
  assert.ok(contrastRatio('#FFFFFF', THEME_COLORS.ink) >= 12.0);
});

test('accent and semantic text colors meet WCAG AA (>= 4.5:1) on light backgrounds', () => {
  assert.ok(contrastRatio(THEME_COLORS.accent, THEME_COLORS.surface) >= 4.5);
  assert.ok(contrastRatio(THEME_COLORS.accent, THEME_COLORS.canvas) >= 4.5);
  assert.ok(contrastRatio(THEME_COLORS.accent, THEME_COLORS.accentSoft) >= 4.5);
  assert.ok(contrastRatio(THEME_COLORS.saffronText, THEME_COLORS.surface) >= 4.5);
  assert.ok(contrastRatio(THEME_COLORS.saffronDeep, THEME_COLORS.saffronSoft) >= 4.5);
  assert.ok(contrastRatio(THEME_COLORS.crimson, THEME_COLORS.crimsonSoft) >= 4.5);
  assert.ok(contrastRatio(THEME_COLORS.accentOnDark, THEME_COLORS.ink) >= 7.0);
});

test('all botanical recipe visual themes meet WCAG AA (>= 4.5:1) between stroke and background', () => {
  for (const [key, theme] of Object.entries(BOTANICAL_CARD_THEMES)) {
    const ratio = contrastRatio(theme.stroke, theme.bg);
    assert.ok(
      ratio >= 4.5,
      `Botanical theme "${key}" (${theme.stroke} on ${theme.bg}) contrast ${ratio.toFixed(2)} < 4.5`
    );
  }
});
