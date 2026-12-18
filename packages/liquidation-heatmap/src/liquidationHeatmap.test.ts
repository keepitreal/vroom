import { describe, expect, it, vi } from 'vitest';
import type { Candle, CrosshairEvent, IndicatorTheme } from '@vroomchart/types';

import {
  buildLiquidationHeatmapState,
  createLiquidationHeatmapHoverHandler,
  liquidationHeatmap,
  createLiquidationHeatmap,
  lookupLiquidationHeatmapCell,
  scaleIntensity,
  type LiquidationHeatmapData,
  type LiquidationHeatmapHoverEvent,
} from './index';

const THEME: IndicatorTheme = {
  background: '#0d1117',
  axisText: '#c9d1d9',
  accentBull: '#26a69a',
  accentBear: '#ef5350',
  lineColor: '#8957e5',
};

const STEP = 300_000; // 5m
const T0 = 1_700_000_000_000;

function makeCandles(count: number): Candle[] {
  return Array.from({ length: count }, (_, i) => ({
    timeMs: T0 + i * STEP,
    open: 60_000,
    high: 60_500,
    low: 59_500,
    close: 60_100,
    volume: 100,
  }));
}

function makeSampleData(): LiquidationHeatmapData {
  return {
    priceStep: 500,
    columnStepMs: STEP,
    columns: [
      {
        timeMs: T0,
        markPrice: 60_000,
        bins: [
          { price: 58_000, longNotional: 5_000_000, shortNotional: 0, longCount: 40 },
          { price: 62_000, longNotional: 0, shortNotional: 10_000_000, shortCount: 85 },
        ],
      },
      {
        timeMs: T0 + STEP,
        markPrice: 60_200,
        bins: [
          // Identical tier at 58_000 -> coalesces with column 0
          { price: 58_000, longNotional: 5_000_000, shortNotional: 0, longCount: 42 },
          // Swept / cleared at 62_000 -> breaks band cleanly
        ],
      },
      {
        timeMs: T0 + 2 * STEP,
        markPrice: 59_900,
        bins: [
          // Re-appears at 62_000 -> separate band after the gap
          { price: 62_000, longNotional: 0, shortNotional: 10_000_000, shortCount: 70 },
        ],
      },
    ],
  };
}

describe('buildLiquidationHeatmapState', () => {
  it('coalesces horizontally adjacent cells with matching intensity and breaks on gaps', () => {
    const state = buildLiquidationHeatmapState(
      makeSampleData(),
      { extendLatest: false, intensityCapPercentile: 1 },
      STEP,
    );

    expect(state.columns).toHaveLength(3);

    // 58_000 spans [T0, T0 + 2*STEP] as a single coalesced rect
    const longRects = state.rects.filter((r) => r.bottom === 58_000);
    expect(longRects).toHaveLength(1);
    expect(longRects[0].startMs).toBe(T0);
    expect(longRects[0].endMs).toBe(T0 + 2 * STEP);
    expect(longRects[0].top).toBe(58_500);

    // 62_000 broke in column 1 and re-formed in column 2 -> two separate rects
    const shortRects = state.rects
      .filter((r) => r.bottom === 62_000)
      .sort((a, b) => a.startMs - b.startMs);
    expect(shortRects).toHaveLength(2);
    expect(shortRects[0].startMs).toBe(T0);
    expect(shortRects[0].endMs).toBe(T0 + STEP);
    expect(shortRects[1].startMs).toBe(T0 + 2 * STEP);
    expect(shortRects[1].endMs).toBe(T0 + 3 * STEP);
  });

  it('handles empty datasets cleanly', () => {
    const state = buildLiquidationHeatmapState({ priceStep: 500, columns: [] });
    expect(state.rects).toEqual([]);
    expect(state.columns).toEqual([]);
    expect(state.intensityCap).toBe(0);
  });

  it('caps extreme outliers using intensityCapPercentile', () => {
    const bins = Array.from({ length: 50 }, (_, i) => ({
      price: 50_000 + i * 100,
      longNotional: i === 49 ? 1_000_000_000 : 1_000_000,
      shortNotional: 0,
    }));
    const state = buildLiquidationHeatmapState({
      priceStep: 100,
      columns: [{ timeMs: T0, bins }],
    });
    expect(state.intensityCap).toBe(1_000_000);
    expect(state.rects.length).toBe(50);
  });

  it('stretches the rightmost column past the latest bar when extendLatest is enabled', () => {
    const data = makeSampleData();
    const state = buildLiquidationHeatmapState(data, { extendLatest: true }, STEP);
    const lastCol = state.columns[state.columns.length - 1];
    const farFutureTime = T0 + 100 * STEP;
    expect(lastCol.endMs).toBeGreaterThan(farFutureTime);

    const extendedRect = state.rects.find((r) => r.bottom === 62_000 && r.startMs === T0 + 2 * STEP);
    expect(extendedRect).toBeDefined();
    expect(extendedRect!.endMs).toBe(lastCol.endMs);

    const hit = lookupLiquidationHeatmapCell(state, farFutureTime, 62_100);
    expect(hit).not.toBeNull();
    expect(hit?.totalNotional).toBe(10_000_000);
  });

  it('consolidates adjacent price bins and time columns when group factors are set', () => {
    const denseData: LiquidationHeatmapData = {
      priceStep: 100,
      columnStepMs: STEP,
      columns: [
        {
          timeMs: T0,
          bins: [
            { price: 50_000, longNotional: 1_000_000, shortNotional: 0, longCount: 5 },
            { price: 50_100, longNotional: 2_000_000, shortNotional: 0, longCount: 7 },
          ],
        },
        {
          timeMs: T0 + STEP,
          bins: [
            { price: 50_000, longNotional: 1_500_000, shortNotional: 0, longCount: 6 },
            { price: 50_100, longNotional: 2_500_000, shortNotional: 0, longCount: 9 },
          ],
        },
      ],
    };
    const state = buildLiquidationHeatmapState(
      denseData,
      { priceGroupFactor: 2, timeGroupFactor: 2, extendLatest: false },
      STEP,
    );
    expect(state.priceStep).toBe(200);
    expect(state.columnStepMs).toBe(2 * STEP);
    expect(state.columns).toHaveLength(1);
    expect(state.columns[0].sortedBins).toHaveLength(1);
    expect(state.columns[0].sortedBins[0].price).toBe(50_000);
    expect(state.columns[0].sortedBins[0].longNotional).toBe(4_000_000);
    expect(state.columns[0].sortedBins[0].longCount).toBe(15);
  });

  it('aligns timeGroupFactor buckets by timestamp across gaps', () => {
    const base = 1_700_000_100_000; // aligned to 2*STEP (600_000)
    const gapped: LiquidationHeatmapData = {
      priceStep: 100,
      columnStepMs: STEP,
      columns: [
        { timeMs: base, bins: [{ price: 50_000, longNotional: 1_000_000, shortNotional: 0 }] },
        // Skip 1 bucket (2*STEP), jump to base + 4*STEP
        { timeMs: base + 4 * STEP, bins: [{ price: 50_000, longNotional: 2_000_000, shortNotional: 0 }] },
      ],
    };
    const state = buildLiquidationHeatmapState(
      gapped,
      { timeGroupFactor: 2, extendLatest: false },
      STEP,
    );
    expect(state.columns).toHaveLength(2);
    expect(state.columns[0].startMs).toBe(Math.floor(base / (2 * STEP)) * (2 * STEP));
    expect(state.columns[1].startMs - state.columns[0].startMs).toBe(4 * STEP);
  });

  it('bridges short gaps up to maxGapMultiplier and breaks on longer outages', () => {
    const data: LiquidationHeatmapData = {
      priceStep: 500,
      columnStepMs: STEP,
      columns: [
        { timeMs: T0, bins: [{ price: 58_000, longNotional: 5_000_000, shortNotional: 0 }] },
        // 3-step gap (<= default maxGapMultiplier of 6) -> bridges & coalesces
        { timeMs: T0 + 3 * STEP, bins: [{ price: 58_000, longNotional: 5_000_000, shortNotional: 0 }] },
        // 8-step gap (> default maxGapMultiplier of 6) -> renders as a break
        { timeMs: T0 + 11 * STEP, bins: [{ price: 58_000, longNotional: 5_000_000, shortNotional: 0 }] },
      ],
    };
    const state = buildLiquidationHeatmapState(data, { extendLatest: false }, STEP);
    expect(state.columns[0].endMs).toBe(T0 + 3 * STEP);
    expect(state.columns[1].endMs).toBe(T0 + 9 * STEP);
    expect(state.rects).toHaveLength(2);
    expect(state.rects[0].startMs).toBe(T0);
    expect(state.rects[0].endMs).toBe(T0 + 9 * STEP);
    expect(state.rects[1].startMs).toBe(T0 + 11 * STEP);
    expect(state.rects[1].endMs).toBe(T0 + 12 * STEP);

    // Explicit maxGapMultiplier: 1 preserves strict single-step breaks
    const strict = buildLiquidationHeatmapState(data, { extendLatest: false, maxGapMultiplier: 1 }, STEP);
    expect(strict.columns[0].endMs).toBe(T0 + STEP);
    expect(strict.rects).toHaveLength(3);
  });
});

describe('liquidationHeatmap indicator plugin', () => {
  it('draws rects in an underCandles layer', () => {
    const indicator = liquidationHeatmap(makeSampleData(), { palette: 'magma' });
    const ctx = { candles: makeCandles(3), stepMs: STEP, theme: THEME };
    const state = indicator.compute(ctx);
    const scene = indicator.draw(state, ctx);

    expect(scene).toHaveLength(1);
    expect(scene[0].id).toBe('cells');
    expect(scene[0].slot).toBe('underCandles');
    expect(scene[0].primitives.length).toBeGreaterThan(0);
  });

  it('invalidates indicator.key on value-only updates in non-last columns', () => {
    const d1 = makeSampleData();
    const d2 = makeSampleData();
    d2.columns[0].bins[0].longNotional = 9_999_999;
    expect(liquidationHeatmap(d1).key).not.toBe(liquidationHeatmap(d2).key);
  });

  it('resolves readout by candle timestamp rather than column array index', () => {
    // 5 candles per heatmap column (1m candles, 5m columns)
    const oneMin = 60_000;
    const candles: Candle[] = Array.from({ length: 15 }, (_, i) => ({
      timeMs: T0 + i * oneMin,
      open: 60_000,
      high: 60_100,
      low: 59_900,
      close: 60_050,
      volume: 10,
    }));
    const indicator = liquidationHeatmap(makeSampleData(), { extendLatest: false });
    const ctx = { candles, stepMs: oneMin, theme: THEME };
    const state = indicator.compute(ctx);
    // Candle index 2 is T0 + 2m -> still inside column 0 (peak 10_000_000), not column 2!
    expect(indicator.readout?.(state, 2)).toEqual([{ label: 'Liq Peak', value: 10_000_000 }]);
    // Candle index 7 is T0 + 7m -> inside column 1 (peak 5_000_000)
    expect(indicator.readout?.(state, 7)).toEqual([{ label: 'Liq Peak', value: 5_000_000 }]);
  });

  it('createLiquidationHeatmap shares config/state between indicator and hover', () => {
    const data: LiquidationHeatmapData = {
      priceStep: 100,
      columnStepMs: STEP,
      columns: [
        {
          timeMs: T0,
          bins: [
            { price: 50_000, longNotional: 10_000_000, shortNotional: 0 },
            { price: 50_100, longNotional: 5_000_000, shortNotional: 0 },
            // Below minIntensityRatio (0.02): 100_000 / 15_000_000 = 0.0067
            { price: 52_000, longNotional: 100_000, shortNotional: 0 },
          ],
        },
      ],
    };
    const heatmap = createLiquidationHeatmap(data, {
      priceGroupFactor: 2,
      minIntensityRatio: 0.05,
      intensityCapPercentile: 1,
    });
    const ctx = { candles: makeCandles(2), stepMs: STEP, theme: THEME };
    heatmap.indicator.compute(ctx);
    // Merged 50_000..50_200 bin has 15_000_000 total notional
    const hit = heatmap.lookup(T0 + 1000, 50_150);
    expect(hit).not.toBeNull();
    expect(hit?.priceRange).toEqual({ bottom: 50_000, top: 50_200 });
    expect(hit?.totalNotional).toBe(15_000_000);
    // Filtered-out low-intensity bin returns null so tooltip does not fire over empty space
    expect(heatmap.lookup(T0 + 1000, 52_050)).toBeNull();
  });
});

describe('lookupLiquidationHeatmapCell & hover handler', () => {
  it('resolves exact cell via binary search and returns null outside bins', () => {
    const data = makeSampleData();
    const hit = lookupLiquidationHeatmapCell(data, T0 + 10_000, 58_250);
    expect(hit).not.toBeNull();
    expect(hit?.bin.price).toBe(58_000);
    expect(hit?.priceRange).toEqual({ bottom: 58_000, top: 58_500 });
    expect(hit?.totalNotional).toBe(5_000_000);

    // Price in gap between bins
    expect(lookupLiquidationHeatmapCell(data, T0 + 10_000, 60_000)).toBeNull();
    // Swept bin in column 1
    expect(lookupLiquidationHeatmapCell(data, T0 + STEP + 10_000, 62_100)).toBeNull();
  });

  it('emits deduplicated show, move, and hide events with point and pane', () => {
    const onHover = vi.fn<(e: LiquidationHeatmapHoverEvent) => void>();
    const handler = createLiquidationHeatmapHoverHandler(makeSampleData(), onHover);
    const pane = { left: 0, top: 0, right: 800, bottom: 400 };

    const makeCrosshair = (overrides: Partial<CrosshairEvent>): CrosshairEvent => ({
      active: true,
      reason: 'move',
      candle: null,
      timeMs: T0 + 1000,
      price: 58_100,
      indicator: null,
      readouts: [],
      point: { x: 120, y: 260 },
      pane,
      ...overrides,
    });

    // Enter cell -> show
    handler(makeCrosshair({ reason: 'show' }));
    expect(onHover).toHaveBeenCalledTimes(1);
    expect(onHover).toHaveBeenLastCalledWith(
      expect.objectContaining({
        active: true,
        reason: 'show',
        timeMs: T0,
        price: 58_000,
        totalNotional: 5_000_000,
        point: { x: 120, y: 260 },
        pane,
      }),
    );

    // Same cell and same point -> deduped
    handler(makeCrosshair({ reason: 'move' }));
    expect(onHover).toHaveBeenCalledTimes(1);

    // Different cell -> move
    handler(makeCrosshair({ price: 62_200, point: { x: 120, y: 140 } }));
    expect(onHover).toHaveBeenCalledTimes(2);
    expect(onHover).toHaveBeenLastCalledWith(
      expect.objectContaining({
        active: true,
        reason: 'move',
        price: 62_000,
        totalNotional: 10_000_000,
      }),
    );

    // Empty price -> hide
    handler(makeCrosshair({ price: 60_000 }));
    expect(onHover).toHaveBeenCalledTimes(3);
    expect(onHover).toHaveBeenLastCalledWith(
      expect.objectContaining({
        active: false,
        reason: 'hide',
        bin: null,
        point: null,
        pane: null,
      }),
    );

    // Dismiss crosshair while already hidden -> no duplicate hide
    handler(makeCrosshair({ active: false, reason: 'hide', timeMs: null, price: null, point: null, pane: null }));
    expect(onHover).toHaveBeenCalledTimes(3);
  });

  it('supports log (default), sqrt, and linear intensity scaling consistently across rects and hover', () => {
    const data: LiquidationHeatmapData = {
      priceStep: 100,
      columnStepMs: STEP,
      columns: [
        {
          timeMs: T0,
          bins: [
            { price: 50_000, longNotional: 1_000_000, shortNotional: 0 }, // ratio = 0.10
            { price: 51_000, longNotional: 10_000_000, shortNotional: 0 }, // ratio = 1.00
          ],
        },
      ],
    };

    const baseCfg = { extendLatest: false, intensityCapPercentile: 1 } as const;
    const linearState = buildLiquidationHeatmapState(data, { ...baseCfg, intensityScale: 'linear' }, STEP);
    const sqrtState = buildLiquidationHeatmapState(data, { ...baseCfg, intensityScale: 'sqrt' }, STEP);
    const defaultState = buildLiquidationHeatmapState(data, baseCfg, STEP);

    const midLinear = linearState.rects.find((r) => r.bottom === 50_000)!;
    const midSqrt = sqrtState.rects.find((r) => r.bottom === 50_000)!;
    const midLog = defaultState.rects.find((r) => r.bottom === 50_000)!;

    // Sub-linear scales lift mid-tier bins monotonically: linear < sqrt < log (default)
    expect(midLinear.opacity!).toBeLessThan(midSqrt.opacity!);
    expect(midSqrt.opacity!).toBeLessThan(midLog.opacity!);
    expect(defaultState.intensityScale).toBe('log');

    // Hover intensity matches the active transfer curve
    expect(lookupLiquidationHeatmapCell(linearState, T0 + 1000, 50_050)?.intensity).toBeCloseTo(0.1, 6);
    expect(lookupLiquidationHeatmapCell(sqrtState, T0 + 1000, 50_050)?.intensity).toBeCloseTo(
      Math.sqrt(0.1),
      6,
    );
    expect(lookupLiquidationHeatmapCell(defaultState, T0 + 1000, 50_050)?.intensity).toBeCloseTo(
      Math.log10(1 + 99 * 0.1) / 2,
      6,
    );

    // Boundary values for scaleIntensity
    expect(scaleIntensity(0, 'sqrt')).toBe(0);
    expect(scaleIntensity(-1, 'log')).toBe(0);
    expect(scaleIntensity(Number.NaN, 'linear')).toBe(0);
    expect(scaleIntensity(2, 'sqrt')).toBe(1);
    expect(scaleIntensity(1, 'log')).toBeCloseTo(1, 6);
  });

  it('supports custom palette colors, opacity bounds, and opacityGamma shading', () => {
    const data: LiquidationHeatmapData = {
      priceStep: 100,
      columnStepMs: STEP,
      columns: [
        {
          timeMs: T0,
          bins: [
            { price: 50_000, longNotional: 2_500_000, shortNotional: 0 }, // ratio = 0.25
            { price: 51_000, longNotional: 10_000_000, shortNotional: 0 }, // ratio = 1.00
          ],
        },
      ],
    };

    const base = {
      extendLatest: false,
      intensityCapPercentile: 1,
      intensityScale: 'linear' as const,
      palette: ['#112233', '#ffaa00'] as const,
      minOpacity: 0.2,
      maxOpacity: 0.8,
    };
    const linearOpacity = buildLiquidationHeatmapState(data, { ...base, opacityGamma: 1 }, STEP);
    const steepOpacity = buildLiquidationHeatmapState(data, { ...base, opacityGamma: 2 }, STEP);
    const liftedOpacity = buildLiquidationHeatmapState(data, { ...base, opacityGamma: 0.5 }, STEP);

    const midLinear = linearOpacity.rects.find((r) => r.bottom === 50_000)!;
    const midSteep = steepOpacity.rects.find((r) => r.bottom === 50_000)!;
    const midLifted = liftedOpacity.rects.find((r) => r.bottom === 50_000)!;
    const peak = linearOpacity.rects.find((r) => r.bottom === 51_000)!;

    expect(peak.color).toBe('#ffaa00');
    expect(peak.opacity).toBeCloseTo(0.8, 6);
    expect(midSteep.opacity!).toBeLessThan(midLinear.opacity!);
    expect(midLinear.opacity!).toBeLessThan(midLifted.opacity!);
  });
});
