import type { RectPrimitive } from '@vroomchart/types';

import type { LiquidationHeatmapConfig } from './config';
import { resolvePaletteStops, samplePaletteColor } from './palette';
import type {
  LiquidationHeatmapBin,
  LiquidationHeatmapColumn,
  LiquidationHeatmapData,
} from './types';

export type PreparedColumn = {
  column: LiquidationHeatmapColumn;
  startMs: number;
  endMs: number;
  /** Bins sorted ascending by `price` with positive total notional. */
  sortedBins: readonly LiquidationHeatmapBin[];
};

export type LiquidationHeatmapState = {
  priceStep: number;
  columnStepMs: number;
  intensityCap: number;
  columns: readonly PreparedColumn[];
  rects: RectPrimitive[];
};

export function binTotalNotional(bin: LiquidationHeatmapBin): number {
  const longN = Number.isFinite(bin.longNotional) && bin.longNotional > 0 ? bin.longNotional : 0;
  const shortN = Number.isFinite(bin.shortNotional) && bin.shortNotional > 0 ? bin.shortNotional : 0;
  return longN + shortN;
}

export function inferColumnStepMs(
  columns: readonly LiquidationHeatmapColumn[],
  explicitStepMs: number | undefined,
  fallbackStepMs: number,
): number {
  if (explicitStepMs != null && Number.isFinite(explicitStepMs) && explicitStepMs > 0) {
    return explicitStepMs;
  }
  const deltas: number[] = [];
  for (let i = 1; i < columns.length; i++) {
    const dt = columns[i].timeMs - columns[i - 1].timeMs;
    if (Number.isFinite(dt) && dt > 0) deltas.push(dt);
  }
  if (deltas.length > 0) {
    deltas.sort((a, b) => a - b);
    return deltas[Math.floor(deltas.length / 2)];
  }
  return Number.isFinite(fallbackStepMs) && fallbackStepMs > 0 ? fallbackStepMs : 60_000;
}

function computeIntensityCap(totals: number[], percentile: number): number {
  if (totals.length === 0) return 0;
  totals.sort((a, b) => a - b);
  const clampedP = Math.max(0.01, Math.min(1, percentile));
  const idx = Math.min(totals.length - 1, Math.max(0, Math.floor((totals.length - 1) * clampedP)));
  const cap = totals[idx];
  return cap > 0 ? cap : totals[totals.length - 1];
}

/**
 * Prepare normalized columns and coalesce horizontally adjacent cells of the
 * same quantized intensity tier into single `RectPrimitive` bands.
 */
export function buildLiquidationHeatmapState(
  data: LiquidationHeatmapData,
  config: LiquidationHeatmapConfig = {},
  candleStepMs = 60_000,
  newestCandleEndMs?: number,
): LiquidationHeatmapState {
  const priceStep = Number.isFinite(data.priceStep) && data.priceStep > 0 ? data.priceStep : 0;
  if (priceStep <= 0 || data.columns.length === 0) {
    return {
      priceStep,
      columnStepMs: inferColumnStepMs([], data.columnStepMs, candleStepMs),
      intensityCap: 0,
      columns: [],
      rects: [],
    };
  }

  const ordered = [...data.columns]
    .filter((c) => Number.isFinite(c.timeMs))
    .sort((a, b) => a.timeMs - b.timeMs);

  const columnStepMs = inferColumnStepMs(ordered, data.columnStepMs, candleStepMs);
  const extendLatest = config.extendLatest ?? true;

  const totals: number[] = [];
  const prepared: PreparedColumn[] = [];

  for (let i = 0; i < ordered.length; i++) {
    const col = ordered[i];
    const nextStart = i + 1 < ordered.length ? ordered[i + 1].timeMs : col.timeMs + columnStepMs;
    // Clamp each column's visual width to at most one column step so gaps in
    // source timestamps render as breaks rather than smeared bands.
    let endMs = Math.min(nextStart, col.timeMs + columnStepMs);
    if (
      i === ordered.length - 1 &&
      extendLatest &&
      newestCandleEndMs != null &&
      Number.isFinite(newestCandleEndMs) &&
      newestCandleEndMs > endMs
    ) {
      endMs = newestCandleEndMs;
    }
    if (endMs <= col.timeMs) endMs = col.timeMs + columnStepMs;

    const sortedBins = col.bins
      .filter((b) => Number.isFinite(b.price) && binTotalNotional(b) > 0)
      .sort((a, b) => a.price - b.price);

    for (const bin of sortedBins) {
      totals.push(binTotalNotional(bin));
    }

    prepared.push({
      column: col,
      startMs: col.timeMs,
      endMs,
      sortedBins,
    });
  }

  const intensityCap = computeIntensityCap(totals, config.intensityCapPercentile ?? 0.98);
  if (intensityCap <= 0) {
    return { priceStep, columnStepMs, intensityCap: 0, columns: prepared, rects: [] };
  }

  const minRatio = Math.max(0, Math.min(1, config.minIntensityRatio ?? 0.02));
  const levels = Math.max(2, Math.min(64, Math.round(config.colorLevels ?? 24)));
  const minOpacity = Math.max(0, Math.min(1, config.minOpacity ?? 0.12));
  const maxOpacity = Math.max(minOpacity, Math.min(1, config.maxOpacity ?? 0.85));
  const stops = resolvePaletteStops(config.palette);

  // Precompute discrete palette color + opacity per tier (1..levels).
  const tierColor: string[] = new Array(levels + 1);
  const tierOpacity: number[] = new Array(levels + 1);
  for (let tier = 1; tier <= levels; tier++) {
    const t = (tier - 1) / (levels - 1);
    tierColor[tier] = samplePaletteColor(stops, t);
    tierOpacity[tier] = minOpacity + (maxOpacity - minOpacity) * t;
  }

  // Coalesce horizontally adjacent cells at the same price level when they
  // share the same intensity tier and touch in time.
  type ActiveRun = {
    price: number;
    tier: number;
    startMs: number;
    endMs: number;
  };

  const activeByPrice = new Map<number, ActiveRun>();
  const rects: RectPrimitive[] = [];

  const flushRun = (run: ActiveRun) => {
    rects.push({
      type: 'rect',
      startMs: run.startMs,
      endMs: run.endMs,
      bottom: run.price,
      top: run.price + priceStep,
      color: tierColor[run.tier],
      opacity: tierOpacity[run.tier],
    });
  };

  for (const col of prepared) {
    const seenPrices = new Set<number>();

    for (const bin of col.sortedBins) {
      const total = binTotalNotional(bin);
      const ratio = total / intensityCap;
      if (ratio < minRatio) continue;

      const normalized = Math.sqrt(Math.min(1, ratio));
      const tier = Math.max(1, Math.min(levels, Math.ceil(normalized * levels)));
      seenPrices.add(bin.price);

      const prev = activeByPrice.get(bin.price);
      if (prev && prev.tier === tier && prev.endMs === col.startMs) {
        prev.endMs = col.endMs;
      } else {
        if (prev) flushRun(prev);
        activeByPrice.set(bin.price, {
          price: bin.price,
          tier,
          startMs: col.startMs,
          endMs: col.endMs,
        });
      }
    }

    for (const [price, run] of activeByPrice) {
      if (!seenPrices.has(price)) {
        flushRun(run);
        activeByPrice.delete(price);
      }
    }
  }

  for (const run of activeByPrice.values()) {
    flushRun(run);
  }

  return {
    priceStep,
    columnStepMs,
    intensityCap,
    columns: prepared,
    rects,
  };
}
