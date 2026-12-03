import { describe, expect, it, vi } from 'vitest';
import type { Candle, CrosshairEvent, IndicatorTheme } from '@vroomchart/types';

import {
  buildLiquidationHeatmapState,
  createLiquidationHeatmapHoverHandler,
  liquidationHeatmap,
  lookupLiquidationHeatmapCell,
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
});
