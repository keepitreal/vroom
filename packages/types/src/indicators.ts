// The indicator plugin contract. An indicator is plain TypeScript: it computes
// from the candles, then describes what to draw as a *scene* of primitives in
// data coordinates (one value per candle, or times and prices). The chart
// stores the scene natively and handles pan, zoom, autoscale, clipping, the
// interval morph and the crosshair readout itself, so no JavaScript runs per
// frame. Scenes are rebuilt only when the candles, the theme or the
// indicator's `key` change.

import type { Candle, VroomColor } from './index';

/**
 * How a sub-pane maps values onto its height.
 *   - `fixed` — a fixed `min`..`max` domain (RSI's 0–100).
 *   - `symmetric` — zero at the middle, fitted to the largest |value| on
 *     screen (MACD).
 *   - `baseline` — zero at the bottom, fitted to the largest value on screen
 *     (ATR).
 *
 * `pad` is the share of the half-height (symmetric) or height (baseline) the
 * fitted peak fills. Default 0.85.
 */
export type IndicatorPaneScale =
  | { mode: 'fixed'; min: number; max: number }
  | { mode: 'symmetric'; pad?: number }
  | { mode: 'baseline'; pad?: number };

/** A sub-pane an indicator owns, stacked below the price pane. */
export type PaneSpec = {
  /** Unique within the indicator. Layers target it via `SceneLayer.pane`. */
  id: string;
  scale: IndicatorPaneScale;
  /** Text drawn top-left in the pane, e.g. `'RSI 14'`. */
  caption?: string;
  /**
   * Decimals for the crosshair badge over this pane. Defaults to the price
   * axis's own formatting.
   */
  decimals?: number;
  /**
   * `baseline` panes only: label the fitted peak on the y-axis strip, as the
   * ATR pane does.
   */
  peakLabel?: boolean;
};

/** A stroke pattern. */
export type IndicatorLineStyle = 'solid' | 'dotted' | 'dashed';

/**
 * A polyline with one value per candle (NaN for gaps). Works on the price pane
 * and in sub-panes.
 */
export type LinePrimitive = {
  type: 'line';
  values: ArrayLike<number>;
  color: VroomColor;
  /** Stroke px. Default 1.5. */
  width?: number;
  /**
   * Per candle: truthy starts a new segment at that candle (VWAP's session
   * resets). Price pane only.
   */
  breaks?: ArrayLike<number | boolean>;
  /**
   * Draw each value this many bars to the right (negative: left) of its own
   * candle, as Ichimoku's leading and lagging spans do. Price pane only.
   */
  shift?: number;
};

/**
 * Bars from zero, one value per candle. Each bar takes `upColor` / `downColor`
 * while it grows away from zero and the fading color while it shrinks back
 * (the MACD histogram). Sub-panes only.
 */
export type HistogramPrimitive = {
  type: 'histogram';
  values: ArrayLike<number>;
  upColor: VroomColor;
  downColor: VroomColor;
  /** Bars above zero easing back toward it. Default `upColor` at half opacity. */
  upFadingColor?: VroomColor;
  /** Bars below zero easing back toward it. Default `downColor` at half opacity. */
  downFadingColor?: VroomColor;
};

/** A fill between two per-candle series (the Bollinger band). Price pane only. */
export type FillBetweenPrimitive = {
  type: 'fillBetween';
  upper: ArrayLike<number>;
  lower: ArrayLike<number>;
  color: VroomColor;
  /** Multiplies the color's alpha. Default 1. */
  opacity?: number;
  /** As `LinePrimitive.shift`. */
  shift?: number;
};

/**
 * A fill between two per-candle series, in `aboveColor` where `a` is over `b`
 * and `belowColor` where it is under (the Ichimoku cloud). Price pane only.
 */
export type CloudPrimitive = {
  type: 'cloud';
  a: ArrayLike<number>;
  b: ArrayLike<number>;
  aboveColor: VroomColor;
  belowColor: VroomColor;
  /** Multiplies both colors' alpha. Default 1. */
  opacity?: number;
  /** As `LinePrimitive.shift`. */
  shift?: number;
};

/**
 * Shades where a per-candle series passes a level, fading in from transparent
 * at `from` to `opacity` at `to` (RSI's overbought / oversold glow). Shades
 * above `from` when `to > from`, else below. Sub-panes only.
 */
export type ThresholdFillPrimitive = {
  type: 'thresholdFill';
  values: ArrayLike<number>;
  from: number;
  to: number;
  color: VroomColor;
  /** Default 0.7. */
  opacity?: number;
};

/** A horizontal rule at a value, with an optional y-axis label. */
export type HLinePrimitive = {
  type: 'hline';
  value: number;
  /** A transparent color draws the label alone. */
  color: VroomColor;
  /** Stroke px. Default 1. */
  width?: number;
  style?: IndicatorLineStyle;
  /** Shown on the y-axis strip at this level. Sub-panes only. */
  label?: string;
};

/** A box from a time range by a price range. Price pane only. */
export type RectPrimitive = {
  type: 'rect';
  startMs: number;
  endMs: number;
  top: number;
  bottom: number;
  color: VroomColor;
  /** Multiplies the fill color's alpha. Default 1. */
  opacity?: number;
  /** No border when unset. */
  borderColor?: VroomColor;
  /** Default 1. */
  borderWidth?: number;
  borderStyle?: IndicatorLineStyle;
};

/**
 * A text label centered vertically on `price`, aligned to the right end of the
 * time span `startMs`..`endMs`. Set `outsideMs` to place it starting at that
 * time instead whenever it fits on screen there. Skipped while the span is off
 * screen. Price pane only.
 */
export type TextPrimitive = {
  type: 'text';
  text: string;
  price: number;
  startMs: number;
  endMs: number;
  outsideMs?: number;
  color: VroomColor;
  /** Default: the axis font size. */
  fontSize?: number;
};

export type ScenePrimitive =
  | LinePrimitive
  | HistogramPrimitive
  | FillBetweenPrimitive
  | CloudPrimitive
  | ThresholdFillPrimitive
  | HLinePrimitive
  | RectPrimitive
  | TextPrimitive;

/**
 * Where a price-pane layer sits in the chart's z-order:
 *   - `underCandles` — behind the candles (bands, clouds, boxes).
 *   - `overCandles` — over them (lines). The default.
 *   - `labels` — over everything on the price pane, axis labels included.
 */
export type SceneLayerSlot = 'underCandles' | 'overCandles' | 'labels';

/** One group of primitives drawn together. */
export type SceneLayer = {
  /** Unique within the indicator. */
  id: string;
  /** A `PaneSpec.id` of this indicator; omit for the price pane. */
  pane?: string;
  /** Price pane only. Default `'overCandles'`. */
  slot?: SceneLayerSlot;
  /**
   * Empty bars this layer draws into past the newest candle (Ichimoku's
   * displacement). The chart keeps that much room on the right.
   */
  futureBars?: number;
  primitives: ScenePrimitive[];
};

/** What an indicator draws. */
export type IndicatorScene = SceneLayer[];

/** Theme colors an indicator can default to, with the chart's defaults filled in. */
export type IndicatorTheme = {
  background: VroomColor;
  axisText: VroomColor;
  accentBull: VroomColor;
  accentBear: VroomColor;
  lineColor: VroomColor;
};

/** What `compute`, `update` and `draw` receive. */
export type IndicatorContext = {
  candles: readonly Candle[];
  /**
   * The bar interval in ms, inferred from the candles the same way the chart
   * does. 0 with fewer than two candles.
   */
  stepMs: number;
  theme: IndicatorTheme;
};

/** One value for the legend or crosshair readout. */
export type IndicatorReadout = {
  label: string;
  /** Null where the series is undefined (warmup). */
  value: number | null;
  color?: VroomColor;
};

/**
 * An indicator plugin. Pass instances via the chart's `indicators` prop, e.g.
 * `indicators={[rsi({ period: 14 }), myIndicator]}`.
 */
export interface VroomIndicator<S = unknown> {
  /** Unique among the chart's indicators. */
  id: string;
  /**
   * Fingerprint of the configuration: the chart recomputes when it changes.
   * Indicators are usually recreated on every render, so without one a
   * configuration change only shows on the next candle change.
   */
  key?: string;
  /** Sub-panes this indicator owns, stacked in `indicators` order. */
  panes?: PaneSpec[];
  /** Full computation, on the first run and whenever the candles are replaced. */
  compute(ctx: IndicatorContext): S;
  /**
   * Fast path for a live update — the last candle changed, or one was
   * appended. Falls back to `compute` when absent.
   */
  update?(prev: S, ctx: IndicatorContext): S;
  /** Describes what to draw from the computed state. */
  draw(state: S, ctx: IndicatorContext): IndicatorScene;
  /** Values at candle `index`, for `CrosshairEvent.readouts`. */
  readout?(state: S, index: number): IndicatorReadout[];
}
