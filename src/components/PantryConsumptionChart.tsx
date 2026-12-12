import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { BarChart3, CalendarRange, Plus, Sparkles, X } from 'lucide-react';
import {
  buildPantryConsumptionAnalytics,
  type IngredientConsumptionStat,
} from '../data/pantryAnalytics';
import {
  CHART_HEATMAP_SCALE,
  CHART_SERIES_COLORS,
  THEME_COLORS,
} from '../data/themePalette';
import type { NutritionLog, Recipe } from '../types';

interface PantryConsumptionChartProps {
  nutritionLogs: NutritionLog[];
  allRecipes: Recipe[];
  pantryIngredients: string[];
  selectedDate: string;
  onQuickLogPantryMeal: (recipe: Recipe) => Promise<void>;
  onFocusMealLogger: () => void;
}

type ScopeMode = 'pantry' | 'all';
type ChartViewMode = 'trend' | 'heatmap';

interface HoverTooltipState {
  x: number;
  y: number;
  title: string;
  subtitle: string;
  lines: string[];
}

const SERIES_COLORS = CHART_SERIES_COLORS;

function parseIsoDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function formatReadableDate(dateStr: string): string {
  return parseIsoDate(dateStr).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function useContainerWidth(ref: React.RefObject<HTMLDivElement | null>, fallback = 480): number {
  const [width, setWidth] = useState(fallback);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const next = Math.floor(el.getBoundingClientRect().width);
      if (next > 0) setWidth(next);
    };
    update();

    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);

  return width;
}

export const PantryConsumptionChart: React.FC<PantryConsumptionChartProps> = ({
  nutritionLogs,
  allRecipes,
  pantryIngredients,
  selectedDate,
  onQuickLogPantryMeal,
  onFocusMealLogger,
}) => {
  const summary = useMemo(
    () =>
      buildPantryConsumptionAnalytics(
        nutritionLogs,
        allRecipes,
        pantryIngredients,
        selectedDate,
        30
      ),
    [nutritionLogs, allRecipes, pantryIngredients, selectedDate]
  );

  const [scopeMode, setScopeMode] = useState<ScopeMode>('pantry');
  const [chartView, setChartView] = useState<ChartViewMode>('trend');
  const [pinnedKey, setPinnedKey] = useState<string | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<HoverTooltipState | null>(null);
  const [loggingSample, setLoggingSample] = useState(false);

  // If user is in 'pantry' scope but has logged meals with 0 pantry matches yet, auto-show 'all' gracefully
  const effectiveScope: ScopeMode =
    scopeMode === 'pantry' &&
    summary.pantryOnlyIngredients.length === 0 &&
    summary.allIngredients.length > 0
      ? 'all'
      : scopeMode;

  const activeIngredients =
    effectiveScope === 'pantry' ? summary.pantryOnlyIngredients : summary.allIngredients;

  const topIngredients = useMemo(() => activeIngredients.slice(0, 8), [activeIngredients]);

  const focusedKey = pinnedKey || hoveredKey;
  const focusedIngredient: IngredientConsumptionStat | null = useMemo(() => {
    if (!focusedKey) return null;
    return activeIngredients.find((i) => i.key === focusedKey) || null;
  }, [activeIngredients, focusedKey]);

  // Clear pinned selection if it disappears under a different scope/date
  useEffect(() => {
    if (pinnedKey && !activeIngredients.some((i) => i.key === pinnedKey)) {
      setPinnedKey(null);
    }
  }, [pinnedKey, activeIngredients]);

  // Pick a real pantry-matched recipe for the empty-state quick-log CTA
  const recommendedPantryRecipe = useMemo(() => {
    if (allRecipes.length === 0) return null;
    const pantryNorm = pantryIngredients.map((p) => p.trim().toLowerCase()).filter(Boolean);
    if (pantryNorm.length === 0) return allRecipes[0];

    let best: Recipe = allRecipes[0];
    let bestScore = -1;
    // Check first 400 recipes for instant responsiveness
    const sampleLimit = Math.min(allRecipes.length, 400);
    for (let i = 0; i < sampleLimit; i++) {
      const r = allRecipes[i];
      let matches = 0;
      for (const ing of r.ingredients) {
        const token = `${ing.name} ${ing.pantryKey || ''}`.toLowerCase();
        if (pantryNorm.some((p) => token.includes(p))) {
          matches += 1;
        }
      }
      if (matches > bestScore) {
        bestScore = matches;
        best = r;
      }
    }
    return best;
  }, [allRecipes, pantryIngredients]);

  const barWrapRef = useRef<HTMLDivElement | null>(null);
  const barSvgRef = useRef<SVGSVGElement | null>(null);
  const patternWrapRef = useRef<HTMLDivElement | null>(null);
  const patternSvgRef = useRef<SVGSVGElement | null>(null);

  const barWidth = useContainerWidth(barWrapRef, 420);
  const patternWidth = useContainerWidth(patternWrapRef, 580);

  // 1. D3 Horizontal Bar Chart: Top-Used Ingredients
  useEffect(() => {
    const svgEl = barSvgRef.current;
    if (!svgEl || topIngredients.length === 0) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const rowHeight = 36;
    const margin = { top: 8, right: 56, bottom: 28, left: 118 };
    const width = Math.max(260, barWidth);
    const innerWidth = Math.max(100, width - margin.left - margin.right);
    const innerHeight = Math.max(140, topIngredients.length * rowHeight);
    const height = innerHeight + margin.top + margin.bottom;

    svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height);

    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    const maxUses = Math.max(1, d3.max(topIngredients, (d) => d.mealUses) || 1);

    const x = d3.scaleLinear().domain([0, maxUses]).nice().range([0, innerWidth]);
    const y = d3
      .scaleBand<string>()
      .domain(topIngredients.map((d) => d.key))
      .range([0, innerHeight])
      .padding(0.28);

    // Subtle vertical grid lines
    const tickCount = Math.min(5, Math.max(2, maxUses));
    const xTicks = x.ticks(tickCount).filter((t) => Number.isInteger(t));

    g.append('g')
      .attr('class', 'grid-lines')
      .selectAll('line')
      .data(xTicks)
      .join('line')
      .attr('x1', (d) => x(d))
      .attr('x2', (d) => x(d))
      .attr('y1', 0)
      .attr('y2', innerHeight)
      .attr('stroke', THEME_COLORS.border)
      .attr('stroke-dasharray', '2,3');

    // Bottom axis
    const xAxis = d3
      .axisBottom(x)
      .tickValues(xTicks)
      .tickFormat((d) => `${d}`)
      .tickSize(0)
      .tickPadding(10);

    const xAxisGroup = g
      .append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(xAxis);

    xAxisGroup.select('.domain').attr('stroke', THEME_COLORS.border);
    xAxisGroup
      .selectAll('text')
      .attr('fill', THEME_COLORS.muted)
      .attr('font-size', '11px')
      .style('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');

    // Interactive row groups
    const rows = g
      .selectAll('g.bar-row')
      .data(topIngredients, (d) => (d as IngredientConsumptionStat).key)
      .join('g')
      .attr('class', 'bar-row')
      .attr('transform', (d) => `translate(0,${y(d.key) ?? 0})`)
      .style('cursor', 'pointer')
      .on('mouseenter', (_event, d) => setHoveredKey(d.key))
      .on('mouseleave', () => setHoveredKey(null))
      .on('click', (_event, d) => {
        setPinnedKey((prev) => (prev === d.key ? null : d.key));
      });

    // Invisible full-row hit area for effortless clicking
    rows
      .append('rect')
      .attr('x', -margin.left)
      .attr('y', -4)
      .attr('width', width)
      .attr('height', y.bandwidth() + 8)
      .attr('rx', 6)
      .attr('fill', (d) => (d.key === focusedKey ? THEME_COLORS.accentSoft : 'transparent'));

    // Ingredient name labels on left
    rows
      .append('text')
      .attr('x', -10)
      .attr('y', y.bandwidth() / 2)
      .attr('dy', '0.35em')
      .attr('text-anchor', 'end')
      .attr('fill', (d) => (d.key === focusedKey ? THEME_COLORS.accent : THEME_COLORS.ink))
      .attr('font-size', '12.5px')
      .attr('font-weight', (d) => (d.key === focusedKey ? '600' : '500'))
      .text((d) => (d.label.length > 15 ? `${d.label.slice(0, 14)}…` : d.label));

    // Background track
    rows
      .append('rect')
      .attr('x', 0)
      .attr('y', 0)
      .attr('width', innerWidth)
      .attr('height', y.bandwidth())
      .attr('rx', 4)
      .attr('fill', THEME_COLORS.subtle);

    // Data bars
    const bars = rows
      .append('rect')
      .attr('x', 0)
      .attr('y', 0)
      .attr('height', y.bandwidth())
      .attr('rx', 4)
      .attr('fill', (d) => {
        if (d.key === focusedKey) return THEME_COLORS.accent;
        return d.inPantry ? THEME_COLORS.accentBright : '#64748B';
      })
      .attr('opacity', (d) => {
        if (!focusedKey) return 0.94;
        return d.key === focusedKey ? 1 : 0.35;
      });

    if (reducedMotion) {
      bars.attr('width', (d) => Math.max(4, x(d.mealUses)));
    } else {
      bars
        .attr('width', 0)
        .transition()
        .duration(220)
        .ease(d3.easeCubicOut)
        .attr('width', (d) => Math.max(4, x(d.mealUses)));
    }

    // Numeric value labels right of each bar
    rows
      .append('text')
      .attr('x', (d) => Math.max(4, x(d.mealUses)) + 8)
      .attr('y', y.bandwidth() / 2)
      .attr('dy', '0.35em')
      .attr('fill', (d) => (d.key === focusedKey ? THEME_COLORS.accent : THEME_COLORS.muted))
      .attr('font-size', '12px')
      .attr('font-weight', (d) => (d.key === focusedKey ? '700' : '500'))
      .style('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace')
      .text((d) => `${d.mealUses}×`);
  }, [topIngredients, barWidth, focusedKey]);

  // 2. D3 30-Day Consumption Pattern Chart (Trend Line/Area OR Heatmap)
  useEffect(() => {
    const svgEl = patternSvgRef.current;
    if (!svgEl || summary.dates.length === 0 || topIngredients.length === 0) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const svg = d3.select(svgEl);
    svg.selectAll('*').remove();

    const width = Math.max(300, patternWidth);

    if (chartView === 'trend') {
      const margin = { top: 18, right: 18, bottom: 32, left: 36 };
      const height = 276;
      const innerWidth = Math.max(140, width - margin.left - margin.right);
      const innerHeight = height - margin.top - margin.bottom;

      svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height);

      const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

      const parsedDates = summary.dates.map((d) => parseIsoDate(d.date));
      const x = d3
        .scaleTime()
        .domain([parsedDates[0], parsedDates[parsedDates.length - 1]])
        .range([0, innerWidth]);

      const aggSeries = summary.dailyAggregate.map((d, idx) => ({
        dateObj: parsedDates[idx],
        date: d.date,
        shortDate: d.shortDate,
        value: effectiveScope === 'pantry' ? d.pantryUses : d.totalUses,
        loggedMeals: d.loggedMeals,
      }));

      const topThree = topIngredients.slice(0, 3);
      const focusedSeries = focusedIngredient
        ? focusedIngredient.daily.map((d, idx) => ({
            dateObj: parsedDates[idx],
            date: d.date,
            shortDate: d.shortDate,
            value: d.uses,
            servings: d.servings,
            recipes: d.recipes,
          }))
        : null;

      const maxYVal = focusedSeries
        ? Math.max(
            2,
            d3.max(focusedSeries, (d) => d.value) || 0,
            d3.max(aggSeries, (d) => d.value) || 0
          )
        : Math.max(2, d3.max(aggSeries, (d) => d.value) || 0);

      const y = d3.scaleLinear().domain([0, maxYVal]).nice().range([innerHeight, 0]);

      // Horizontal grid lines
      const yTicks = y.ticks(4).filter((t) => Number.isInteger(t));
      g.append('g')
        .selectAll('line')
        .data(yTicks)
        .join('line')
        .attr('x1', 0)
        .attr('x2', innerWidth)
        .attr('y1', (d) => y(d))
        .attr('y2', (d) => y(d))
        .attr('stroke', THEME_COLORS.border)
        .attr('stroke-dasharray', '2,3');

      // Axes
      const xAxis = d3
        .axisBottom(x)
        .ticks(width < 460 ? 4 : 6)
        .tickFormat((d) => d3.timeFormat('%b %d')(d as Date))
        .tickSize(0)
        .tickPadding(10);

      const xAxisG = g.append('g').attr('transform', `translate(0,${innerHeight})`).call(xAxis);
      xAxisG.select('.domain').attr('stroke', THEME_COLORS.border);
      xAxisG
        .selectAll('text')
        .attr('fill', THEME_COLORS.muted)
        .attr('font-size', '11px')
        .style('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');

      const yAxis = d3
        .axisLeft(y)
        .tickValues(yTicks)
        .tickFormat((d) => `${d}`)
        .tickSize(0)
        .tickPadding(8);

      const yAxisG = g.append('g').call(yAxis);
      yAxisG.select('.domain').remove();
      yAxisG
        .selectAll('text')
        .attr('fill', THEME_COLORS.muted)
        .attr('font-size', '11px')
        .style('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');

      const areaGen = d3
        .area<{ dateObj: Date; value: number }>()
        .x((d) => x(d.dateObj))
        .y0(innerHeight)
        .y1((d) => y(d.value))
        .curve(d3.curveMonotoneX);

      const lineGen = d3
        .line<{ dateObj: Date; value: number }>()
        .x((d) => x(d.dateObj))
        .y((d) => y(d.value))
        .curve(d3.curveMonotoneX);

      // Luminous emerald gradient fill
      const defs = svg.append('defs');
      const gradId = `pantry-area-grad-${effectiveScope}`;
      const grad = defs
        .append('linearGradient')
        .attr('id', gradId)
        .attr('x1', '0%')
        .attr('y1', '0%')
        .attr('x2', '0%')
        .attr('y2', '100%');
      grad.append('stop').attr('offset', '0%').attr('stop-color', THEME_COLORS.accentBright).attr('stop-opacity', 0.26);
      grad.append('stop').attr('offset', '100%').attr('stop-color', THEME_COLORS.accentBright).attr('stop-opacity', 0.02);

      // Baseline aggregate area/line
      g.append('path')
        .datum(aggSeries)
        .attr('fill', focusedSeries ? THEME_COLORS.subtle : `url(#${gradId})`)
        .attr('opacity', focusedSeries ? 0.65 : 1)
        .attr('d', areaGen);

      g.append('path')
        .datum(aggSeries)
        .attr('fill', 'none')
        .attr('stroke', focusedSeries ? '#94A3B8' : THEME_COLORS.accent)
        .attr('stroke-width', focusedSeries ? 1.4 : 2.4)
        .attr('stroke-dasharray', focusedSeries ? '4,3' : 'none')
        .attr('d', lineGen);

      if (focusedSeries && focusedIngredient) {
        // Focused single-ingredient area + prominent line + active-day markers
        g.append('path')
          .datum(focusedSeries)
          .attr('fill', `url(#${gradId})`)
          .attr('d', areaGen);

        g.append('path')
          .datum(focusedSeries)
          .attr('fill', 'none')
          .attr('stroke', THEME_COLORS.accent)
          .attr('stroke-width', 2.6)
          .attr('d', lineGen);

        const activePoints = focusedSeries.filter((d) => d.value > 0);
        const dots = g
          .selectAll('circle.focused-dot')
          .data(activePoints)
          .join('circle')
          .attr('class', 'focused-dot')
          .attr('cx', (d) => x(d.dateObj))
          .attr('cy', (d) => y(d.value))
          .attr('fill', THEME_COLORS.accent)
          .attr('stroke', '#FFFFFF')
          .attr('stroke-width', 1.8);

        if (reducedMotion) {
          dots.attr('r', 4.2);
        } else {
          dots.attr('r', 0).transition().duration(180).attr('r', 4.2);
        }
      } else {
        // Top 3 individual ingredient lines subtly overlaid
        topThree.forEach((ing, idx) => {
          const pts = ing.daily.map((d, i) => ({ dateObj: parsedDates[i], value: d.uses }));
          g.append('path')
            .datum(pts)
            .attr('fill', 'none')
            .attr('stroke', SERIES_COLORS[(idx + 1) % SERIES_COLORS.length])
            .attr('stroke-width', 1.8)
            .attr('stroke-opacity', 0.9)
            .attr('d', lineGen);
        });

        // Crisp dots on days where total uses > 0
        g.selectAll('circle.agg-dot')
          .data(aggSeries.filter((d) => d.value > 0))
          .join('circle')
          .attr('class', 'agg-dot')
          .attr('cx', (d) => x(d.dateObj))
          .attr('cy', (d) => y(d.value))
          .attr('r', 3.4)
          .attr('fill', THEME_COLORS.accent)
          .attr('stroke', '#FFFFFF')
          .attr('stroke-width', 1.5);
      }

      // Interactive hover guide line & overlay
      const guideLine = g
        .append('line')
        .attr('y1', 0)
        .attr('y2', innerHeight)
        .attr('stroke', THEME_COLORS.ink)
        .attr('stroke-width', 1)
        .attr('stroke-dasharray', '3,3')
        .style('opacity', 0);

      const focusDot = g
        .append('circle')
        .attr('r', 5)
        .attr('fill', THEME_COLORS.accent)
        .attr('stroke', '#FFFFFF')
        .attr('stroke-width', 2)
        .style('opacity', 0);

      g.append('rect')
        .attr('width', innerWidth)
        .attr('height', innerHeight)
        .attr('fill', 'transparent')
        .style('cursor', 'crosshair')
        .on('mousemove', (event) => {
          const [mx] = d3.pointer(event);
          const hoveredDate = x.invert(mx);
          let nearestIdx = 0;
          let minDiff = Infinity;
          for (let i = 0; i < parsedDates.length; i++) {
            const diff = Math.abs(parsedDates[i].getTime() - hoveredDate.getTime());
            if (diff < minDiff) {
              minDiff = diff;
              nearestIdx = i;
            }
          }

          const agg = aggSeries[nearestIdx];
          const cx = x(agg.dateObj);
          const cyVal = focusedSeries ? focusedSeries[nearestIdx].value : agg.value;
          const cy = y(cyVal);

          guideLine.attr('x1', cx).attr('x2', cx).style('opacity', 0.45);
          focusDot.attr('cx', cx).attr('cy', cy).style('opacity', 1);

          const lines: string[] = [];
          if (focusedIngredient && focusedSeries) {
            const fPt = focusedSeries[nearestIdx];
            lines.push(
              `${focusedIngredient.label}: ${fPt.value} ${fPt.value === 1 ? 'meal' : 'meals'}${
                fPt.servings > 0 ? ` (${fPt.servings} serv)` : ''
              }`
            );
            if (fPt.recipes.length > 0) {
              lines.push(`Dishes: ${fPt.recipes.slice(0, 2).join(', ')}`);
            }
            lines.push(`All ${effectiveScope === 'pantry' ? 'pantry' : 'logged'} uses: ${agg.value}`);
          } else {
            lines.push(
              `${effectiveScope === 'pantry' ? 'Pantry ingredient' : 'Ingredient'} uses: ${agg.value}`
            );
            lines.push(`Meals logged: ${agg.loggedMeals}`);
            const usedToday = topIngredients
              .filter((ing) => (ing.daily[nearestIdx]?.uses || 0) > 0)
              .slice(0, 3)
              .map((ing) => ing.label);
            if (usedToday.length > 0) {
              lines.push(`Top used: ${usedToday.join(', ')}`);
            }
          }

          setTooltip({
            x: margin.left + cx,
            y: margin.top + cy,
            title: agg.shortDate,
            subtitle: agg.date,
            lines,
          });
        })
        .on('mouseleave', () => {
          guideLine.style('opacity', 0);
          focusDot.style('opacity', 0);
          setTooltip(null);
        });
    } else {
      // Heatmap View: Rows = Top Ingredients, Columns = Last 30 Days
      const rowH = 28;
      const margin = { top: 10, right: 14, bottom: 32, left: 108 };
      const innerWidth = Math.max(180, width - margin.left - margin.right);
      const innerHeight = Math.max(140, topIngredients.length * rowH);
      const height = innerHeight + margin.top + margin.bottom;

      svg.attr('viewBox', `0 0 ${width} ${height}`).attr('width', width).attr('height', height);

      const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

      const x = d3
        .scaleBand<string>()
        .domain(summary.dates.map((d) => d.date))
        .range([0, innerWidth])
        .padding(0.14);

      const y = d3
        .scaleBand<string>()
        .domain(topIngredients.map((d) => d.key))
        .range([0, innerHeight])
        .padding(0.2);

      const maxCellUse = Math.max(
        2,
        d3.max(topIngredients, (ing) => d3.max(ing.daily, (p) => p.uses) || 0) || 2
      );

      const colorScale = d3
        .scaleLinear<string>()
        .domain([0, 1, maxCellUse])
        .range([...CHART_HEATMAP_SCALE])
        .clamp(true);

      // Left ingredient labels (clickable to focus)
      g.selectAll('text.hm-label')
        .data(topIngredients)
        .join('text')
        .attr('class', 'hm-label')
        .attr('x', -10)
        .attr('y', (d) => (y(d.key) ?? 0) + y.bandwidth() / 2)
        .attr('dy', '0.35em')
        .attr('text-anchor', 'end')
        .attr('font-size', '11.5px')
        .attr('font-weight', (d) => (d.key === focusedKey ? '700' : '500'))
        .attr('fill', (d) => (d.key === focusedKey ? THEME_COLORS.accent : THEME_COLORS.ink))
        .style('cursor', 'pointer')
        .text((d) => (d.label.length > 14 ? `${d.label.slice(0, 13)}…` : d.label))
        .on('click', (_event, d) => setPinnedKey((prev) => (prev === d.key ? null : d.key)));

      // Date ticks every 6 days + last day
      const tickDates = summary.dates
        .filter((_, idx) => idx % 6 === 0 || idx === summary.dates.length - 1)
        .map((d) => d.date);

      const xAxis = d3
        .axisBottom(x)
        .tickValues(tickDates)
        .tickFormat((d) => formatReadableDate(d))
        .tickSize(0)
        .tickPadding(10);

      const xAxisG = g.append('g').attr('transform', `translate(0,${innerHeight})`).call(xAxis);
      xAxisG.select('.domain').remove();
      xAxisG
        .selectAll('text')
        .attr('fill', THEME_COLORS.muted)
        .attr('font-size', '10.5px')
        .style('font-family', 'ui-monospace, SFMono-Regular, Menlo, monospace');

      // Cells
      interface CellDatum {
        ing: IngredientConsumptionStat;
        day: IngredientConsumptionStat['daily'][number];
      }

      const cellsData: CellDatum[] = [];
      for (const ing of topIngredients) {
        for (const day of ing.daily) {
          cellsData.push({ ing, day });
        }
      }

      g.selectAll('rect.hm-cell')
        .data(cellsData)
        .join('rect')
        .attr('class', 'hm-cell')
        .attr('x', (d) => x(d.day.date) ?? 0)
        .attr('y', (d) => y(d.ing.key) ?? 0)
        .attr('width', Math.max(4, x.bandwidth()))
        .attr('height', Math.max(8, y.bandwidth()))
        .attr('rx', 3)
        .attr('fill', (d) => (d.day.uses === 0 ? THEME_COLORS.subtle : colorScale(d.day.uses)))
        .attr('opacity', (d) => {
          if (!focusedKey) return 1;
          return d.ing.key === focusedKey ? 1 : 0.35;
        })
        .attr('stroke', 'transparent')
        .attr('stroke-width', 1.5)
        .style('cursor', 'pointer')
        .on('mouseenter', function (_event, d) {
          d3.select(this).attr('stroke', THEME_COLORS.ink);
          const cx = (x(d.day.date) ?? 0) + x.bandwidth() / 2;
          const cy = y(d.ing.key) ?? 0;
          setTooltip({
            x: margin.left + cx,
            y: margin.top + cy,
            title: `${d.ing.label} · ${d.day.shortDate}`,
            subtitle: d.ing.inPantry ? 'Stocked in Pantry' : 'From Logged Recipes',
            lines:
              d.day.uses > 0
                ? [
                    `Used in ${d.day.uses} ${d.day.uses === 1 ? 'meal' : 'meals'} (${d.day.servings} serv)`,
                    ...d.day.recipes.slice(0, 2).map((r) => `• ${r}`),
                  ]
                : ['Not used on this date'],
          });
        })
        .on('mouseleave', function () {
          d3.select(this).attr('stroke', 'transparent');
          setTooltip(null);
        })
        .on('click', (_event, d) => {
          setPinnedKey((prev) => (prev === d.ing.key ? null : d.ing.key));
        });
    }
  }, [
    summary,
    topIngredients,
    patternWidth,
    chartView,
    effectiveScope,
    focusedIngredient,
    focusedKey,
  ]);

  const handleQuickLog = async () => {
    if (!recommendedPantryRecipe || loggingSample) return;
    setLoggingSample(true);
    try {
      await onQuickLogPantryMeal(recommendedPantryRecipe);
    } finally {
      setLoggingSample(false);
    }
  };

  const leadIngredient = activeIngredients[0] || null;
  const inspectedIngredient = focusedIngredient || leadIngredient;

  return (
    <section
      aria-labelledby="pantry-insights-heading"
      className="bg-white border border-[#CBD5E1] rounded-2xl p-6 space-y-6"
    >
      {/* Header + Segmented View Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#334155] font-mono tabular-nums">
            <span className="text-[#047857] font-medium font-sans">30-Day Pantry Analytics</span>
            <span aria-hidden="true">·</span>
            <span>
              {formatReadableDate(summary.windowStart)} – {formatReadableDate(summary.windowEnd)}
            </span>
          </div>
          <h2
            id="pantry-insights-heading"
            className="font-serif text-xl sm:text-2xl font-semibold text-[#0F172A]"
          >
            Top-Used Pantry Ingredients &amp; Consumption Patterns
          </h2>
          <p className="text-sm text-[#334155] max-w-2xl">
            See which stocked pantry staples power your meals most often and how your daily ingredient cadence evolves over 30 days.
          </p>
        </div>

        {summary.totalLoggedMeals > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Scope Filter Control */}
            <div
              className="inline-flex p-1 bg-[#EAEFF7] rounded-lg"
              role="group"
              aria-label="Filter ingredient scope"
            >
              <button
                type="button"
                onClick={() => setScopeMode('pantry')}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  effectiveScope === 'pantry'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#334155] hover:text-[#0F172A]'
                }`}
              >
                Pantry Staples ({summary.pantryOnlyIngredients.length})
              </button>
              <button
                type="button"
                onClick={() => setScopeMode('all')}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  effectiveScope === 'all'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#334155] hover:text-[#0F172A]'
                }`}
              >
                All Ingredients ({summary.allIngredients.length})
              </button>
            </div>

            {/* Chart Pattern View Control */}
            <div
              className="inline-flex p-1 bg-[#EAEFF7] rounded-lg"
              role="group"
              aria-label="Select 30-day pattern chart view"
            >
              <button
                type="button"
                onClick={() => setChartView('trend')}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  chartView === 'trend'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#334155] hover:text-[#0F172A]'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Trend</span>
              </button>
              <button
                type="button"
                onClick={() => setChartView('heatmap')}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  chartView === 'heatmap'
                    ? 'bg-white text-[#0F172A] shadow-sm'
                    : 'text-[#334155] hover:text-[#0F172A]'
                }`}
              >
                <CalendarRange className="w-3.5 h-3.5" aria-hidden="true" />
                <span>30-Day Heatmap</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Empty State vs Populated D3 Analytics */}
      {summary.totalLoggedMeals === 0 || activeIngredients.length === 0 ? (
        <div className="border-t border-[#CBD5E1] pt-6 pb-2 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <p className="text-base font-semibold text-[#0F172A]">
              No meal logs found in the last 30 days
            </p>
            <p className="text-sm text-[#334155] leading-relaxed">
              Once you log meals from your recipes (or custom foods mentioning your{' '}
              <span className="font-mono tabular-nums font-medium text-[#0F172A]">
                {summary.pantryStockedCount}
              </span>{' '}
              stocked pantry staples), this chart tracks your top-used ingredients and 30-day cooking rhythm automatically.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {recommendedPantryRecipe && (
              <button
                type="button"
                disabled={loggingSample}
                onClick={() => void handleQuickLog()}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg bg-[#047857] text-white text-sm font-medium hover:bg-[#065F46] disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {loggingSample
                    ? 'Logging...'
                    : `Log "${recommendedPantryRecipe.title.slice(0, 26)}${
                        recommendedPantryRecipe.title.length > 26 ? '…' : ''
                      }"`}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onFocusMealLogger}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-lg border border-[#CBD5E1] bg-white text-[#0F172A] text-sm font-medium hover:border-[#047857] transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Log a Meal Below</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Clean Single-Elevation 4-Column KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-[#CBD5E1] py-4">
            <div className="space-y-1">
              <p className="text-xs text-[#334155]">Logged Meals (30d)</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F172A]">
                {summary.totalLoggedMeals}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-[#334155]">Top Ingredient</p>
              <p className="text-lg font-semibold text-[#0F172A] truncate">
                {leadIngredient ? leadIngredient.label : '—'}
              </p>
              {leadIngredient && (
                <p className="text-xs text-[#334155] font-mono tabular-nums">
                  {leadIngredient.mealUses} {leadIngredient.mealUses === 1 ? 'meal' : 'meals'} ·{' '}
                  {leadIngredient.activeDays}d active
                </p>
              )}
            </div>
            <div className="space-y-1">
              <p className="text-xs text-[#334155]">Pantry Utilization</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#047857]">
                {summary.pantryUsedCount}
                <span className="text-sm font-normal text-[#334155]">
                  {' '}
                  / {summary.pantryStockedCount} stocked
                </span>
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-[#334155]">Active Cooking Days</p>
              <p className="font-mono tabular-nums text-2xl font-semibold text-[#0F172A]">
                {summary.activeCookingDays}
                <span className="text-sm font-normal text-[#334155]"> / 30 days</span>
              </p>
            </div>
          </div>

          {/* 2-Column Coordinated D3 Visualization Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: D3 Horizontal Bar Chart of Top Ingredients */}
            <div className="lg:col-span-5 space-y-3">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#0F172A]">
                  Top {topIngredients.length}{' '}
                  {effectiveScope === 'pantry' ? 'Pantry Staples' : 'Used Ingredients'}
                </h3>
                <span className="text-xs text-[#334155]">Click bar to isolate trend</span>
              </div>

              <div ref={barWrapRef} className="w-full overflow-hidden">
                <svg
                  ref={barSvgRef}
                  role="img"
                  aria-label="Horizontal bar chart of top-used pantry ingredients over the last 30 days"
                  className="block w-full"
                />
              </div>

              {effectiveScope === 'all' && (
                <div className="flex flex-wrap items-center gap-4 text-xs text-[#334155] pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-2.5 rounded-xs bg-[#059669] inline-block" aria-hidden="true" />
                    In your pantry
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-2.5 rounded-xs bg-[#64748B] inline-block" aria-hidden="true" />
                    Recipe ingredient
                  </span>
                </div>
              )}
            </div>

            {/* Right: D3 30-Day Trend Area/Lines OR 30-Day Heatmap */}
            <div className="lg:col-span-7 space-y-3 lg:border-l lg:border-[#CBD5E1] lg:pl-8">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    {chartView === 'trend'
                      ? focusedIngredient
                        ? `30-Day Cadence: ${focusedIngredient.label}`
                        : '30-Day Daily Consumption Pattern'
                      : '30-Day Ingredient Activity Matrix'}
                  </h3>
                  {pinnedKey && (
                    <button
                      type="button"
                      onClick={() => setPinnedKey(null)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#047857] hover:underline"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Show all</span>
                    </button>
                  )}
                </div>
                <span className="text-xs text-[#334155] font-mono tabular-nums">
                  {chartView === 'trend' ? 'Daily meal uses' : 'Hover cell for dishes'}
                </span>
              </div>

              <div ref={patternWrapRef} className="relative w-full">
                <svg
                  ref={patternSvgRef}
                  role="img"
                  aria-label="30-day pantry ingredient consumption pattern chart"
                  className="block w-full"
                />

                {/* Clean Floating D3 Tooltip */}
                {tooltip && (
                  <div
                    role="status"
                    className="pointer-events-none absolute z-20 w-56 rounded-xl bg-[#0F172A] text-white px-3.5 py-2.5 shadow-lg text-xs space-y-1"
                    style={{
                      left: `${Math.min(
                        Math.max(8, tooltip.x - 112),
                        Math.max(8, patternWidth - 232)
                      )}px`,
                      top: `${Math.max(4, tooltip.y - 96)}px`,
                    }}
                  >
                    <p className="font-semibold text-white">{tooltip.title}</p>
                    <p className="text-[11px] text-[#A7F3D0] font-mono tabular-nums">
                      {tooltip.subtitle}
                    </p>
                    <div className="pt-1 space-y-0.5 border-t border-white/15">
                      {tooltip.lines.map((line, i) => (
                        <p key={i} className="text-[11px] text-white/90 leading-snug truncate">
                          {line}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Clean Chart Legend */}
              {chartView === 'trend' ? (
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#334155] pt-1">
                  {focusedIngredient ? (
                    <>
                      <span className="inline-flex items-center gap-1.5 text-[#0F172A] font-medium">
                        <span className="w-4 h-0.5 bg-[#047857] inline-block" aria-hidden="true" />
                        {focusedIngredient.label}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-4 h-0 border-t border-dashed border-[#94A3B8] inline-block"
                          aria-hidden="true"
                        />
                        All {effectiveScope === 'pantry' ? 'pantry' : 'logged'} daily uses
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1.5 text-[#0F172A] font-medium">
                        <span className="w-4 h-0.5 bg-[#047857] inline-block" aria-hidden="true" />
                        Total daily uses
                      </span>
                      {topIngredients.slice(0, 3).map((ing, idx) => (
                        <button
                          key={ing.key}
                          type="button"
                          onClick={() => setPinnedKey(ing.key)}
                          className="inline-flex items-center gap-1.5 hover:text-[#0F172A] transition-colors"
                        >
                          <span
                            className="w-3.5 h-0.5 inline-block"
                            style={{
                              backgroundColor: SERIES_COLORS[(idx + 1) % SERIES_COLORS.length],
                            }}
                            aria-hidden="true"
                          />
                          <span>{ing.label}</span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between gap-4 text-xs text-[#334155] pt-1">
                  <span>Click any ingredient row to lock highlight</span>
                  <div className="inline-flex items-center gap-2 font-mono tabular-nums">
                    <span>Less</span>
                    <span className="w-3.5 h-3.5 rounded-xs bg-[#EAEFF7] border border-[#CBD5E1]" />
                    <span className="w-3.5 h-3.5 rounded-xs bg-[#34D399]" />
                    <span className="w-3.5 h-3.5 rounded-xs bg-[#047857]" />
                    <span>More</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Focused Ingredient Detail Readout (Hairline separated, zero nested card box) */}
          {inspectedIngredient && (
            <div className="border-t border-[#CBD5E1] pt-4 flex flex-wrap items-baseline justify-between gap-4 text-sm">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#0F172A]">
                    {inspectedIngredient.label}
                  </span>
                  <span className="text-xs text-[#334155]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs text-[#047857] font-medium">
                    {inspectedIngredient.inPantry ? 'Stocked in Pantry' : 'From Logged Recipes'}
                  </span>
                  <span className="text-xs text-[#334155]" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-xs text-[#334155]">{inspectedIngredient.category}</span>
                </div>
                {inspectedIngredient.topRecipes.length > 0 && (
                  <p className="text-xs text-[#334155]">
                    Most frequent dishes:{' '}
                    <span className="text-[#0F172A]">
                      {inspectedIngredient.topRecipes
                        .map((r) => `${r.title} (${r.count}×)`)
                        .join(' · ')}
                    </span>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums text-[#334155]">
                <span>
                  <strong className="text-[#0F172A]">{inspectedIngredient.mealUses}</strong> meals
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[#0F172A]">{inspectedIngredient.totalServings}</strong>{' '}
                  servings
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <strong className="text-[#0F172A]">{inspectedIngredient.activeDays}</strong>{' '}
                  active days
                </span>
                <span aria-hidden="true">·</span>
                <span>Last used {formatReadableDate(inspectedIngredient.lastUsedDate)}</span>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
