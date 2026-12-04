import type { CrosshairEvent } from '@vroomchart/types';

import {
  binTotalNotional,
  buildLiquidationHeatmapState,
  type LiquidationHeatmapState,
} from './compute';
import type { LiquidationHeatmapConfig } from './config';
import type {
  LiquidationHeatmapData,
  LiquidationHeatmapHoverCell,
  LiquidationHeatmapHoverEvent,
} from './types';

function emptyHoverEvent(
  reason: LiquidationHeatmapHoverEvent['reason'] = 'hide',
): LiquidationHeatmapHoverEvent {
  return {
    active: false,
    reason,
    timeMs: null,
    price: null,
    column: null,
    bin: null,
    priceRange: null,
    totalNotional: 0,
    intensity: 0,
    point: null,
    pane: null,
  };
}

/**
 * Find the prepared column containing `timeMs` via binary search.
 */
function findColumnAtTime(state: LiquidationHeatmapState, timeMs: number) {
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

/**
 * Find the bin covering `price` (`bin.price <= price < bin.price + priceStep`)
 * via binary search over the column's sorted bins.
 */
function findBinAtPrice(
  sortedBins: readonly LiquidationHeatmapState['columns'][number]['sortedBins'][number][],
  price: number,
  priceStep: number,
) {
  let lo = 0;
  let hi = sortedBins.length - 1;
  let candidate = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (sortedBins[mid].price <= price) {
      candidate = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  if (candidate < 0) return null;
  const bin = sortedBins[candidate];
  return price >= bin.price && price < bin.price + priceStep ? bin : null;
}

/**
 * Look up the liquidation heatmap cell at `(timeMs, price)` in O(log C + log B).
 */
export function lookupLiquidationHeatmapCell(
  source: LiquidationHeatmapData | LiquidationHeatmapState,
  timeMs: number,
  price: number,
  config?: LiquidationHeatmapConfig,
): LiquidationHeatmapHoverCell | null {
  if (!Number.isFinite(timeMs) || !Number.isFinite(price)) return null;
  const state =
    'rects' in source ? source : buildLiquidationHeatmapState(source, config);
  if (state.priceStep <= 0 || state.columns.length === 0) return null;

  const col = findColumnAtTime(state, timeMs);
  if (!col) return null;

  const bin = findBinAtPrice(col.sortedBins, price, state.priceStep);
  if (!bin) return null;

  const totalNotional = binTotalNotional(bin);
  const intensity =
    state.intensityCap > 0 ? Math.min(1, totalNotional / state.intensityCap) : 0;

  return {
    column: col.column,
    bin,
    startMs: col.startMs,
    endMs: col.endMs,
    priceRange: { bottom: bin.price, top: bin.price + state.priceStep },
    totalNotional,
    intensity,
  };
}

/**
 * Build a `VroomChart` `onCrosshair` adapter that resolves hovered liquidation
 * heatmap cells and emits deduplicated `LiquidationHeatmapHoverEvent` updates
 * (`'show'`, `'move'`, `'hide'`) with `point` and `pane` coordinates for
 * host-rendered floating tooltips.
 */
export function createLiquidationHeatmapHoverHandler(
  data: LiquidationHeatmapData,
  onHover: (event: LiquidationHeatmapHoverEvent) => void,
  config?: LiquidationHeatmapConfig,
): (event: CrosshairEvent) => void {
  const state = buildLiquidationHeatmapState(data, config);
  let active = false;
  let lastTimeMs: number | null = null;
  let lastPrice: number | null = null;
  let lastPointX: number | null = null;
  let lastPointY: number | null = null;

  return (event: CrosshairEvent) => {
    if (!event.active || event.reason === 'hide' || event.timeMs == null || event.price == null) {
      if (active) {
        active = false;
        lastTimeMs = null;
        lastPrice = null;
        lastPointX = null;
        lastPointY = null;
        onHover(emptyHoverEvent('hide'));
      }
      return;
    }

    const hit = lookupLiquidationHeatmapCell(state, event.timeMs, event.price);
    if (!hit) {
      if (active) {
        active = false;
        lastTimeMs = null;
        lastPrice = null;
        lastPointX = null;
        lastPointY = null;
        onHover(emptyHoverEvent('hide'));
      }
      return;
    }

    const px = event.point?.x ?? null;
    const py = event.point?.y ?? null;
    if (
      active &&
      lastTimeMs === hit.column.timeMs &&
      lastPrice === hit.bin.price &&
      lastPointX === px &&
      lastPointY === py
    ) {
      return;
    }

    const reason: LiquidationHeatmapHoverEvent['reason'] = active ? 'move' : 'show';
    active = true;
    lastTimeMs = hit.column.timeMs;
    lastPrice = hit.bin.price;
    lastPointX = px;
    lastPointY = py;

    onHover({
      active: true,
      reason,
      timeMs: hit.column.timeMs,
      price: hit.bin.price,
      column: hit.column,
      bin: hit.bin,
      priceRange: hit.priceRange,
      totalNotional: hit.totalNotional,
      intensity: hit.intensity,
      point: event.point ?? null,
      pane: event.pane ?? null,
    });
  };
}
