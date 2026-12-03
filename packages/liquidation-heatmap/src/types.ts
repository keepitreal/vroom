import type { PlotRect } from '@vroomchart/types';

/** A single price-level liquidation bin within one time column. */
export type LiquidationHeatmapBin = {
  /** Canonical lower-bound price of the bin. */
  price: number;
  /** Aggregate long liquidation notional at this price bin. */
  longNotional: number;
  /** Aggregate short liquidation notional at this price bin. */
  shortNotional: number;
  /** Optional count of long positions in this bin. */
  longCount?: number;
  /** Optional count of short positions in this bin. */
  shortCount?: number;
};

/** One time-aligned column of liquidation bins. */
export type LiquidationHeatmapColumn = {
  /** Column bucket timestamp in Unix epoch milliseconds. */
  timeMs: number;
  /** Optional reference / mark price at this column. */
  markPrice?: number;
  /** Liquidation bins for this timestamp. */
  bins: readonly LiquidationHeatmapBin[];
};

/** Generic 2D time × price liquidation heatmap grid. */
export type LiquidationHeatmapData = {
  /** Price height of each bin in price units. */
  priceStep: number;
  /** Time-ordered columns (sorted ascending internally if unsorted). */
  columns: readonly LiquidationHeatmapColumn[];
  /**
   * Optional duration of each column in ms. When omitted, inferred from the
   * median positive delta between adjacent columns (falling back to the
   * chart's candle interval).
   */
  columnStepMs?: number;
};

/** Resolved cell under a `(timeMs, price)` coordinate. */
export type LiquidationHeatmapHoverCell = {
  column: LiquidationHeatmapColumn;
  bin: LiquidationHeatmapBin;
  /** Inclusive start time (ms) of the hovered column. */
  startMs: number;
  /** Exclusive end time (ms) of the hovered column. */
  endMs: number;
  /** Lower and upper price bounds of the hovered bin. */
  priceRange: { bottom: number; top: number };
  /** Combined `longNotional + shortNotional` for the bin. */
  totalNotional: number;
  /** Normalized intensity in `[0, 1]` relative to the dataset cap. */
  intensity: number;
};

/**
 * Payload emitted by `createLiquidationHeatmapHoverHandler` as the crosshair
 * enters, moves across, or leaves liquidation heatmap cells.
 *
 * Mirrors `FootprintEvent`: the library draws no tooltip of its own. Anchor
 * your tooltip off `point` and `pane` (both in logical px relative to the
 * chart element's top-left) and render details from `column` and `bin`.
 */
export type LiquidationHeatmapHoverEvent = {
  /** True while the crosshair is over a populated liquidation bin. */
  active: boolean;
  /**
   * Why this event fired:
   *   - `'show'` — entered a populated cell from inactive
   *   - `'move'` — moved to a different `(column, price)` cell while active
   *   - `'hide'` — left all populated cells or the crosshair dismissed
   */
  reason: 'show' | 'move' | 'hide';
  /** Column timestamp (epoch ms) under the crosshair, or null when inactive. */
  timeMs: number | null;
  /** Bin price level under the crosshair, or null when inactive. */
  price: number | null;
  /** Hovered column, or null when inactive. */
  column: LiquidationHeatmapColumn | null;
  /** Hovered liquidation bin, or null when inactive. */
  bin: LiquidationHeatmapBin | null;
  /** Price bounds `[bottom, top]` of the hovered bin, or null when inactive. */
  priceRange: { bottom: number; top: number } | null;
  /** Combined `longNotional + shortNotional` (0 when inactive). */
  totalNotional: number;
  /** Normalized intensity in `[0, 1]` (0 when inactive). */
  intensity: number;
  /** Crosshair anchor in logical px relative to the chart element, or null. */
  point: { x: number; y: number } | null;
  /** Plot area in logical px for edge-aware tooltip placement, or null. */
  pane: PlotRect | null;
};
