import type { RectPrimitive } from '@vroomchart/types';

import type { LiquidationHeatmapConfig, LiquidationHeatmapIntensityScale } from './config';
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
  minIntensityRatio: number;
  intensityScale: LiquidationHeatmapIntensityScale;
  candleTimesMs?: readonly number[];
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

function resolveIntensityScale(
  scale: LiquidationHeatmapIntensityScale | undefined,
): LiquidationHeatmapIntensityScale {
  if (scale === 'linear' || scale === 'log' || scale === 'sqrt') return scale;
  return 'log';
}

/**
 * Map a raw notional ratio (`total / intensityCap`) into `[0, 1]` using the
 * configured transfer curve (`'linear' < 'sqrt' < 'log'` for all `0 < r < 1`).
 */
export function scaleIntensity(
  ratio: number,
  scale: LiquidationHeatmapIntensityScale = 'log',
): number {
  if (!Number.isFinite(ratio) || ratio <= 0) return 0;
  const clamped = Math.min(1, ratio);
  switch (scale) {
    case 'linear':
      return clamped;
    case 'sqrt':
      return Math.sqrt(clamped);
    case 'log':
    default:
      return Math.log10(1 + 99 * clamped) / 2;
  }
}

const EXTEND_RIGHT_MS = 365 * 24 * 60 * 60 * 1000;

function consolidateBinsByPrice(
  bins: readonly LiquidationHeatmapBin[],
  effectivePriceStep: number,
): LiquidationHeatmapBin[] {
  const grouped = new Map<number, LiquidationHeatmapBin>();
  for (const bin of bins) {
    if (!Number.isFinite(bin.price) || binTotalNotional(bin) <= 0) continue;
    const bucketPrice = Math.floor(bin.price / effectivePriceStep) * effectivePriceStep;
    const prev = grouped.get(bucketPrice);
    if (prev) {
      prev.longNotional += Math.max(0, bin.longNotional || 0);
      prev.shortNotional += Math.max(0, bin.shortNotional || 0);
      if (bin.longCount != null) prev.longCount = (prev.longCount ?? 0) + bin.longCount;
      if (bin.shortCount != null) prev.shortCount = (prev.shortCount ?? 0) + bin.shortCount;
    } else {
      grouped.set(bucketPrice, {
        price: bucketPrice,
        longNotional: Math.max(0, bin.longNotional || 0),
        shortNotional: Math.max(0, bin.shortNotional || 0),
        ...(bin.longCount != null ? { longCount: bin.longCount } : {}),
        ...(bin.shortCount != null ? { shortCount: bin.shortCount } : {}),
      });
    }
  }
  return [...grouped.values()].sort((a, b) => a.price - b.price);
}

/**
 * Find the prepared column containing `timeMs` via binary search.
 */
export function findColumnAtTime(
  state: LiquidationHeatmapState,
  timeMs: number,
): PreparedColumn | null {
  const cols = state.columns;
  let lo = 0;
  let hi = cols.length - 1;
  let candidate = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cols[mid].startMs <= timeMs) {
      candidate = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (candidate < 0) return null;
  const col = cols[candidate];
  return timeMs >= col.startMs && timeMs < col.endMs ? col : null;
}

function consolidateColumnsByTime(
  columns: readonly LiquidationHeatmapColumn[],
  rawColumnStepMs: number,
  factor: number,
): LiquidationHeatmapColumn[] {
  const bucketSpanMs = Math.max(1, rawColumnStepMs * factor);
  const buckets = new Map<number, LiquidationHeatmapColumn[]>();
  for (const col of columns) {
    const bucketStart = Math.floor(col.timeMs / bucketSpanMs) * bucketSpanMs;
    const list = buckets.get(bucketStart);
    if (list) list.push(col);
    else buckets.set(bucketStart, [col]);
  }
  const out: LiquidationHeatmapColumn[] = [];
  const sortedStarts = [...buckets.keys()].sort((a, b) => a - b);
  for (const bucketStart of sortedStarts) {
    const slice = buckets.get(bucketStart)!;
    const merged = new Map<number, LiquidationHeatmapBin>();
    for (const col of slice) {
      for (const bin of col.bins) {
        if (!Number.isFinite(bin.price) || binTotalNotional(bin) <= 0) continue;
        const prev = merged.get(bin.price);
        if (!prev || binTotalNotional(bin) >= binTotalNotional(prev)) {
          merged.set(bin.price, { ...bin });
        }
      }
    }
    const last = slice[slice.length - 1];
    out.push({
      timeMs: bucketStart,
      ...(last.markPrice != null ? { markPrice: last.markPrice } : {}),
      bins: [...merged.values()].sort((a, b) => a.price - b.price),
    });
  }
  return out;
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
  candleTimesMs?: readonly number[],
): LiquidationHeatmapState {
  const minRatio = Math.max(0, Math.min(1, config.minIntensityRatio ?? 0.02));
  const intensityScale = resolveIntensityScale(config.intensityScale);
  const rawPriceStep = Number.isFinite(data.priceStep) && data.priceStep > 0 ? data.priceStep : 0;
  const priceGroupFactor = Math.max(1, Math.round(config.priceGroupFactor ?? 1));
  const timeGroupFactor = Math.max(1, Math.round(config.timeGroupFactor ?? 1));
  const priceStep = rawPriceStep * priceGroupFactor;
  if (priceStep <= 0 || data.columns.length === 0) {
    return {
      priceStep,
      columnStepMs: inferColumnStepMs([], data.columnStepMs, candleStepMs),
      intensityCap: 0,
      minIntensityRatio: minRatio,
      intensityScale,
      candleTimesMs,
      columns: [],
      rects: [],
    };
  }

  const sortedRaw = [...data.columns]
    .filter((c) => Number.isFinite(c.timeMs))
    .sort((a, b) => a.timeMs - b.timeMs);
  const rawColumnStepMs = inferColumnStepMs(sortedRaw, data.columnStepMs, candleStepMs);
  const ordered =
    timeGroupFactor > 1
      ? consolidateColumnsByTime(sortedRaw, rawColumnStepMs, timeGroupFactor)
      : sortedRaw;
  const columnStepMs = rawColumnStepMs * timeGroupFactor;
  const extendLatest = config.extendLatest ?? true;
  const maxGapMultiplier =
    config.maxGapMultiplier != null && Number.isFinite(config.maxGapMultiplier)
      ? Math.max(1, config.maxGapMultiplier)
      : 6;
  const maxColumnSpanMs = columnStepMs * maxGapMultiplier;

  const totals: number[] = [];
  const prepared: PreparedColumn[] = [];

  for (let i = 0; i < ordered.length; i++) {
    const col = ordered[i];
    const nextStart = i + 1 < ordered.length ? ordered[i + 1].timeMs : col.timeMs + columnStepMs;
    // Stretch each column flush to the next column up to maxColumnSpanMs so
    // minor timestamp jitter and brief collection gaps coalesce cleanly, while
    // longer outages still render as breaks.
    let endMs = Math.min(nextStart, col.timeMs + maxColumnSpanMs);
    if (i === ordered.length - 1 && extendLatest) {
      const farFutureEnd = col.timeMs + Math.max(columnStepMs * 1000, EXTEND_RIGHT_MS);
      endMs = Math.max(
        endMs,
        newestCandleEndMs != null && Number.isFinite(newestCandleEndMs) ? newestCandleEndMs : endMs,
        farFutureEnd,
      );
    }
    if (endMs <= col.timeMs) endMs = col.timeMs + columnStepMs;

    const sortedBins =
      priceGroupFactor > 1
        ? consolidateBinsByPrice(col.bins, priceStep)
        : col.bins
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
    return {
      priceStep,
      columnStepMs,
      intensityCap: 0,
      minIntensityRatio: minRatio,
      intensityScale,
      candleTimesMs,
      columns: prepared,
      rects: [],
    };
  }
  const levels = Math.max(2, Math.min(64, Math.round(config.colorLevels ?? 12)));
  const minOpacity = Math.max(0, Math.min(1, config.minOpacity ?? 0.14));
  const maxOpacity = Math.max(minOpacity, Math.min(1, config.maxOpacity ?? 0.72));
  const opacityGamma =
    config.opacityGamma != null && Number.isFinite(config.opacityGamma) && config.opacityGamma > 0
      ? config.opacityGamma
      : 1;
  const stops = resolvePaletteStops(config.palette);

  // Precompute discrete palette color + opacity per tier (1..levels).
  const tierColor: string[] = new Array(levels + 1);
  const tierOpacity: number[] = new Array(levels + 1);
  for (let tier = 1; tier <= levels; tier++) {
    const t = (tier - 1) / (levels - 1);
    tierColor[tier] = samplePaletteColor(stops, t);
    tierOpacity[tier] = minOpacity + (maxOpacity - minOpacity) * Math.pow(t, opacityGamma);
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

      const normalized = scaleIntensity(ratio, intensityScale);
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
    minIntensityRatio: minRatio,
    intensityScale,
    candleTimesMs,
    columns: prepared,
    rects,
  };
}
