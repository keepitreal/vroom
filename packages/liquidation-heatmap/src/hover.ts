import type { CrosshairEvent } from '@vroomchart/types';

import {
  binTotalNotional,
  buildLiquidationHeatmapState,
  findColumnAtTime,
  scaleIntensity,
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
 * Look up the visible liquidation heatmap cell at `(timeMs, price)` in
 * O(log C + log B). Returns `null` for cells filtered out by
 * `minIntensityRatio` so hover tooltips never appear over undrawn space.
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
  if (state.priceStep <= 0 || state.intensityCap <= 0 || state.columns.length === 0) return null;

  const col = findColumnAtTime(state, timeMs);
  if (!col) return null;

  const bin = findBinAtPrice(col.sortedBins, price, state.priceStep);
  if (!bin) return null;

  const totalNotional = binTotalNotional(bin);
  const ratio = totalNotional / state.intensityCap;
  if (ratio < state.minIntensityRatio) return null;
  const intensity = scaleIntensity(ratio, state.intensityScale);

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
 * Internal helper that builds an `onCrosshair` adapter backed by a live state
 * getter so `createLiquidationHeatmap` can share the exact state computed by
 * the chart's indicator.
 */
export function createLiquidationHeatmapHoverHandlerFromState(
  getState: () => LiquidationHeatmapState,
  onHover: (event: LiquidationHeatmapHoverEvent) => void,
): (event: CrosshairEvent) => void {
  let active = false;
  let lastTimeMs: number | null = null;
  let lastPrice: number | null = null;
  let lastPointX: number | null = null;
  let lastPointY: number | null = null;

  const hide = () => {
    if (!active) return;
    active = false;
    lastTimeMs = null;
    lastPrice = null;
    lastPointX = null;
    lastPointY = null;
    onHover(emptyHoverEvent('hide'));
  };

  return (event: CrosshairEvent) => {
    if (
      !event.active ||
      event.reason === 'hide' ||
      event.indicator != null ||
      event.timeMs == null ||
      event.price == null
    ) {
      hide();
      return;
    }

    const hit = lookupLiquidationHeatmapCell(getState(), event.timeMs, event.price);
    if (!hit) {
      hide();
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

/**
 * Build a `VroomChart` `onCrosshair` adapter that resolves hovered liquidation
 * heatmap cells and emits deduplicated `LiquidationHeatmapHoverEvent` updates
 * (`'show'`, `'move'`, `'hide'`) with `point` and `pane` coordinates for
 * host-rendered floating tooltips.
 *
 * When pairing with `liquidationHeatmap`, prefer `createLiquidationHeatmap`
 * so the indicator and hover handler share one config and computed state.
 */
export function createLiquidationHeatmapHoverHandler(
  data: LiquidationHeatmapData,
  onHover: (event: LiquidationHeatmapHoverEvent) => void,
  config?: LiquidationHeatmapConfig,
): (event: CrosshairEvent) => void {
  const state = buildLiquidationHeatmapState(data, config);
  return createLiquidationHeatmapHoverHandlerFromState(() => state, onHover);
}
