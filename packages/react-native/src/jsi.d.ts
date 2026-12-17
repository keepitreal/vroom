// Ambient declaration for the JSI HostObject installed by VroomChartModule.

import type { SkImage, SkPicture } from './skia';
import type { IntervalTransition, LayerWire, PaneWire } from '@vroomchart/types';

/** Frame the JSI handle returns: an SkPicture on iOS, an SkImage on Android. */
export type ChartFrame = SkPicture | SkImage;

export interface ChartHandle {
  setCandles(buffer: ArrayBuffer): void;
  setSize(width: number, height: number, pxRatio: number): void;
  /**
   * Overrides a single theme color. `key` is a VroomColorKey index (see
   * COLOR_KEYS in theme.ts); `argb` is a packed 0xAARRGGBB integer.
   */
  setColor(key: number, argb: number): void;
  /**
   * Overrides a single theme float. `key` is a VroomFloatKey index (see
   * FLOAT_KEYS in theme.ts); e.g. wick width.
   */
  setFloat(key: number, value: number): void;
  /** Font file bytes for the chart's text; omit for the system font. */
  setFont(data?: ArrayBuffer): void;
  /** Font file bytes for the badges; omit to follow setFont. */
  setBadgeFont(data?: ArrayBuffer): void;
  /** Pass 0, 0 to show all candles. */
  setVisibleRange(startMs: number, endMs: number): void;
  /**
   * Target candle body width in px for the initial/reset framing. Larger = more
   * zoomed in; smaller = more zoomed out. 0 restores the default (~80 candles).
   * Affects initial framing only; an explicit setVisibleRange takes precedence.
   */
  setDefaultCandleWidth(px: number): void;
  /** Render mode: 0 = candlesticks (default), 1 = line chart (close polyline). */
  setChartType(mode: number): void;
  /** Price-axis scale: 0 = linear (default), 1 = logarithmic, 2 = percent. */
  setPriceScaleMode(mode: number): void;
  /** Candle↔line morph blend: collapse folds candles to close, fade crossfades. */
  setMorph(collapse: number, fade: number): void;
  /**
   * Blends the current-price line's style and the line and badge color into
   * whatever the theme sets next, over a candle↔line morph heading to `mode`
   * (0 = candles, 1 = line). Call it before pushing that theme. The blend
   * follows setMorph's `fade` from where it stands now and setChartType ends
   * it; without this call they snap.
   */
  beginPriceIndicatorMorph(mode: number): void;
  /** The current visible time window. {startMs: 0, endMs: 0} = uninitialized. */
  getVisibleRange(): { startMs: number; endMs: number };
  /**
   * Reset to the fresh-mount view: frame the most recent ~80 candles and
   * re-enable continuous y auto-fit (the price range follows the visible
   * candles until the next manual y gesture). Use when the data series is
   * wholesale replaced — e.g. switching assets.
   */
  resetView(): void;
  /**
   * Re-enable continuous y auto-fit only; the time window is untouched. Use
   * after repositioning the window for a same-asset data swap (e.g. a
   * timeframe switch) so the price scale re-fits the newly visible candles.
   * Under `autoscaleY` it puts the fit back to its default size after a
   * price-axis drag.
   */
  resetPriceScale(): void;
  /**
   * Opt-in animated y auto-fit (the `autoscaleY` prop). While on, the price
   * range eases toward the visible candles as the view pans, and
   * `scalePriceAxis` scales how much room that fit leaves around them rather
   * than freezing the range. `animate` false snaps instead (reduced motion).
   */
  setAutoscaleY(enabled: boolean, animate: boolean): void;
  /**
   * The visible price *envelope* — the min low / max high across the currently
   * visible candles, i.e. the extent the candles occupy rather than the (wider)
   * axis range. Null when no candles are visible.
   */
  getVisiblePriceEnvelope(): { low: number; high: number } | null;
  /**
   * Scale lock for a same-asset data swap that re-buckets the same price action
   * into a different high-low span (a timeframe switch). Rescales a *manual*
   * price range so the visible envelope keeps the exact pixel height and
   * position the given pre-swap envelope had — so candles don't suddenly shrink
   * or grow when the interval changes.
   *
   * Call after setCandles + setVisibleRange, passing the envelope read by
   * getVisiblePriceEnvelope before the swap. A no-op in auto-y mode (auto-fit is
   * already span-invariant); falls back to resetPriceScale when either envelope
   * is degenerate.
   */
  preservePriceEnvelope(prevLow: number, prevHigh: number): void;
  /**
   * Capture the visible candle geometry so the next data swap can animate.
   * `'transform'` (default) lerps each slot into its counterpart; `'fade'`
   * fades the capture out then the new scene in. Call before setCandles,
   * then drive setIntervalMorph from 0 to 1.
   */
  beginIntervalMorph(mode?: IntervalTransition): void;
  /**
   * Capture the visible geometry so the next setCandles can ease a live tick
   * into place. Always a transform, and unlike beginIntervalMorph it leaves the
   * axes alone — the interval hasn't changed, so its ticks must not fade.
   * Restarting one still in flight continues from the shape on screen, so ticks
   * arriving faster than the animation lands stay smooth. Call before
   * setCandles, then drive setIntervalMorph from 0 to 1.
   *
   * Not for an update that appends a bar: slots pair from the right edge, so a
   * new bar would shift every candle onto its neighbour's geometry. Advance the
   * visible range instead and let the series translate.
   */
  beginStreamMorph(): void;
  /**
   * Advance the morph started by either begin method above. `t` (clamped to
   * 0..1) is the eased progress: 0 renders the captured geometry pixel-
   * identically to the pre-swap frame, 1 renders the new candles and releases
   * the capture. Driven per-frame by the host animation loop.
   */
  setIntervalMorph(t: number): void;
  /**
   * Shows or hides the loading line: a single stroke drawn across the plot in a
   * slow travelling sine, for a chart that is laid out but has no data yet.
   * Suppresses the axis text, price badge, crosshair and indicator panes while
   * it's up.
   *
   * `on` must mean "loading *and* holding no data" — the core takes it at face
   * value rather than checking its candle buffer, since a host mid-asset-switch
   * can still be holding the previous asset's bars. Pass `animate: false` for
   * reduced motion: the line draws still and the chart may go idle.
   *
   * Passing `false` abandons any hand-off in flight, which is what a failed or
   * superseded fetch wants. To hand off to data instead, use the hand-off
   * calls below.
   */
  setLoading(on: boolean, animate?: boolean): void;
  /**
   * Starts the hand-off: aims each vertex of the loading line at the close of
   * the candle that will occupy its column.
   *
   * Call *after* setCandles — it reads them to know where to aim — then
   * {@link beginLoadingReveal}. Optionally drive {@link setLoadingMorph} from 0
   * to 1 in between to reshape the line onto the closes first, under a frozen
   * sine; the axes and candles stay suppressed while you do.
   */
  beginLoadingMorph(): void;
  /**
   * Optional reshape before the reveal. `t` (clamped to 0..1) is the eased
   * progress: 0 renders the frozen sine, 1 the polyline through the candle
   * closes.
   */
  setLoadingMorph(t: number): void;
  /**
   * The candles take over. Leaves the loading state and runs the reveal on the
   * core's own clock (about 0.9s): the line resolves onto the closes, centre
   * first, while the bars grow out of it and their colour fades up. Over
   * candles the line gives way to them; in line mode it becomes the series
   * line.
   *
   * Keep rendering while {@link isAnimating} is true. The reveal owns the
   * bars until it lands: {@link beginStreamMorph} and {@link setIntervalMorph}
   * are ignored meanwhile, and live updates fold into the growing bars.
   */
  beginLoadingReveal(): void;
  /** Shifts the visible range by `dx`/`dy` pixels and returns a fresh picture. */
  pan(dx: number, dy: number): ChartFrame | null;
  /**
   * Two-finger translation: shifts the time window AND the price bounds
   * without rescaling. dy > 0 (drag down) moves content down.
   */
  translate(dx: number, dy: number): ChartFrame | null;
  /**
   * Directional zoom by per-axis multiplicative factors around focus point
   * (`fx`, `fy`) in pixels. `scaleX` resizes the time window (>1 = wider
   * candles); `scaleY` resizes the price range (>1 = taller candles). Pass 1
   * for an axis to leave it untouched.
   */
  zoom(scaleX: number, scaleY: number, fx: number, fy: number): ChartFrame | null;
  /**
   * Drag-on-y-axis price scaling. `dy > 0` widens the price range
   * (candles shrink). Pivots around the price-range center. Under `autoscaleY`
   * it scales the auto-fit, which goes on following the candles.
   */
  scalePriceAxis(dy: number): ChartFrame | null;
  /**
   * Drag-on-x-axis time scaling. `dx > 0` widens the time window
   * (candles thin). Pivots around the right edge so the most recent
   * visible candle stays in place.
   */
  scaleTimeAxis(dx: number): ChartFrame | null;
  /**
   * Whether pan, translate, zoom, the axis scales and the crosshair calls
   * render a frame to return (default true). Off, they return null: for when
   * the UI thread draws every frame anyway.
   */
  setGestureFrames(on: boolean): void;
  /**
   * Current axis dimensions in pixels for hit testing in JS gestures.
   * `indicatorHeight` is the below-chart indicator pane height (0 when none).
   */
  getAxisMetrics(): {
    yAxisWidth: number;
    xAxisHeight: number;
    indicatorHeight: number;
  };
  /**
   * Shows the crosshair at (`x`, `y`) in pixels and returns a fresh picture.
   * `y` should already be lifted above the touch point so the dot/horizontal
   * line aren't hidden under the thumb.
   */
  setCrosshair(x: number, y: number): ChartFrame | null;
  /** Hides the crosshair and returns a fresh picture. */
  clearCrosshair(): ChartFrame | null;
  /**
   * OHLCV of the candle the crosshair currently snaps to, or null when the
   * crosshair is inactive / there are no visible candles / it sits on an empty
   * slot (ahead of the most recent candle or over a gap). Cheap to poll at
   * gesture rate (no rendering). Call after setCrosshair to read the candle
   * under the new position.
   */
  getCrosshairCandle(): {
    timeMs: number;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
  } | null;
  /**
   * The slot the crosshair currently snaps to, or null when the crosshair is
   * inactive / there are no visible candles. Unlike getCrosshairCandle, this
   * reports a `timeMs` even in the empty space ahead of the most recent candle;
   * `candle` is null when the crosshair is parked on such a future slot. Cheap
   * to poll at gesture rate (no rendering).
   */
  getCrosshairInfo(): {
    timeMs: number;
    /** Price at the line; the candle close over an indicator pane (null on a future slot). */
    price: number | null;
    indicatorValue: number | null;
    /** Index into the last `setPanes` call of the pane under the line, else -1. */
    paneIndex: number;
    candle: {
      timeMs: number;
      open: number;
      high: number;
      low: number;
      close: number;
      volume: number;
    } | null;
  } | null;
  /**
   * Replaces the layer sub-panes, stacked below the price pane in this order.
   * A pane that keeps its id keeps the user's y-axis zoom. No render.
   */
  setPanes(panes: PaneWire[]): void;
  /**
   * Inserts or replaces (by id) a layer of host-computed primitives. Series
   * values must have one entry per candle; restate the layer after every
   * setCandles. Buffers are copied. No render.
   */
  setLayer(layer: LayerWire): void;
  /** Removes the layer with this id. No render. */
  removeLayer(id: string): void;
  /** Removes every layer. No render. */
  clearLayers(): void;
  /**
   * Configures the volume bars under the candles. `heightFrac` is the tallest
   * bar as a fraction of the price pane. The style fields carry an inherit
   * sentinel: a negative number or a transparent color falls back to the
   * matching theme key.
   */
  setVolume(spec: {
    enabled: boolean;
    heightFrac: number;
    opacity: number;
    radiusPx: number;
    upColor: number;
    downColor: number;
  }): void;
  /**
   * Staggered volume-bar collapse: 0 = full height, 1 = all bars flat. Bars fall
   * tallest-first and land together; drive 1 → 0 to reveal them, which plays the
   * cascade in reverse (shortest bar home first).
   *
   * Unlike setMorph, `t` must be **linear** progress — the core eases each bar
   * over its own slice of the timeline, so the curve is applied there. `easing`
   * indexes `linear | ease-in | ease-out | ease-in-out`. setVolume snaps this to
   * match its `enabled`, so it's only needed while animating.
   */
  setVolumeCollapse(t: number, easing: number): void;
  /**
   * Collapses the axis strips: 0 leaves a strip at full size, 1 hides it. The
   * plot grows into whatever the strips give up, and their contents fade out
   * over the first half of the collapse so text is never squeezed into a strip
   * too narrow for it. Unlike setVolumeCollapse, both take **eased** progress.
   */
  setAxisCollapse(yT: number, xT: number): void;
  /**
   * The continuous data coordinate at pixel (x, y) — not snapped to a candle
   * slot. Null when there are no candles or the viewport is degenerate. Cheap to
   * call at gesture rate (no rendering).
   */
  coordAt(x: number, y: number): { timeMs: number; price: number } | null;
  /**
   * Replaces the full set of price status lines (plus their shared style).
   * lineStyle: 0=solid,1=dotted,2=dashed; color/bodyBg are packed 0xAARRGGBB;
   * flags is a bitmask (1=draggable, 2=closable, 4=axis label, 8=extend left);
   * align: 0=left,1=center,2=right. Pass an empty `lines` array to clear.
   */
  setPriceLines(spec: {
    lines: {
      price: number;
      color: number;
      width: number;
      lineStyle: number;
      text: string;
      quantity: string;
      flags: number;
      /** Packed 0xAARRGGBB axis-badge and quantity text; 0 inherits the theme's badgeText. */
      badgeText: number;
    }[];
    bodyBg: number;
    fontSizePx: number;
    lineLengthFrac: number;
    align: number;
    hoverBoost: number;
    /** < 0 = the default 6px pill radius; otherwise clamped to 0–6. */
    cornerRadiusPx: number;
  }): void;
  /**
   * Hit-tests pixel (x, y) against the price lines. `part` is 0 for the line or
   * its label body (the drag target) and 1 for the close button; close buttons
   * win over lines and the nearest in y wins among several candidates. Only
   * draggable lines report part 0 and only closable lines report part 1. Cheap
   * to call at gesture rate (no rendering).
   */
  hitTestPriceLine(x: number, y: number): { index: number; part: number } | null;
  /**
   * Marks a price line's segment as hovered so it renders highlighted; -1 clears.
   * `part` matches hitTestPriceLine. Touch has no hover state, so this is here
   * for pointer devices and web parity.
   */
  setPriceLineHover(index: number, part: number): void;
  /**
   * Drives the live drag preview: the line, its label and its badge render at
   * `price` with a ghost at the committed one. Pass -1 to end the preview. The
   * committed price is untouched — restate setPriceLines to apply the move.
   */
  setPriceLineDrag(index: number, price: number): void;
  /**
   * Replaces the committed drawings, in the core's numeric encoding (mirrors
   * the web handle's DrawingSpec). `kind` is 0 line, 1 box, 2 pencil, 3 path,
   * 4 position; `points` is read for pencil and path only. No render.
   */
  setDrawings(
    drawings: {
      aTime: number;
      aPrice: number;
      bTime: number;
      bPrice: number;
      /** Packed 0xAARRGGBB. */
      color: number;
      width: number;
      kind: number;
      points?: { timeMs: number; price: number }[];
      /** Box interior / position reward zone, packed 0xAARRGGBB; 0 keeps the default. */
      fill?: number;
      locked?: boolean;
      /** Position (kind 4): `targetCount` targets, then the stops. */
      levels?: number[];
      targetCount?: number;
      /** Position risk zone, packed 0xAARRGGBB; 0 keeps the default. */
      lossFill?: number;
    }[],
  ): void;
  /**
   * Hit-tests pixel (x, y) against the committed drawings. `part` is per kind
   * (see VroomDrawing in vroom_chart.h); handle parts only report for the
   * selected drawing. Cheap to call at gesture rate.
   */
  hitTestDrawing(x: number, y: number): { index: number; part: number; t: number } | null;
  /** Pixel bounds of committed drawing `index`, from live core state. */
  drawingBounds(index: number): { x: number; y: number; width: number; height: number } | null;
  /** Selects a drawing (renders its handles); -1 clears. */
  setSelectedDrawing(index: number, grabbedEndpoint: number): void;
  /** Moves endpoint 0 (A) or 1 (B) of a committed drawing, for live reshaping. */
  moveDrawingEndpoint(index: number, endpoint: number, timeMs: number, price: number): void;
  /** Moves one vertex of a committed path, for live reshaping. */
  moveDrawingVertex(index: number, vertex: number, timeMs: number, price: number): void;
  /** Shifts a whole committed drawing by a relative data-space delta. */
  translateDrawing(index: number, dTimeMs: number, dPrice: number): void;
  /** Shows the in-progress line/box draft (`kind` 0 line, 1 box). */
  setDraft(
    aTime: number,
    aPrice: number,
    hasB: boolean,
    bTime: number,
    bPrice: number,
    guide: boolean,
    color: number,
    width: number,
    kind: number,
  ): void;
  /** Restates the in-progress path draft, with an optional rubber-band cursor. */
  setDraftPath(
    points: { timeMs: number; price: number }[],
    cursor: { timeMs: number; price: number } | null,
    color: number,
    width: number,
  ): void;
  /** Begins a freehand draft stroke. */
  startDraftStroke(color: number, width: number): void;
  /** Appends a point to the freehand draft. */
  appendDraftPoint(timeMs: number, price: number): void;
  /** Hides any draft. */
  clearDraft(): void;
  /** Projects a data coordinate to pixels; the inverse of coordAt. */
  project(timeMs: number, price: number): { x: number; y: number } | null;
  /**
   * Replaces the full set of footprints (plus their shared style). `side` is
   * 0=buy, 1=sell; `timeMs` is the raw execution time — the core buckets each
   * trade onto whichever candle's window contains it and regroups whenever the
   * candles change. Geometry fields at 0 take the core's defaults. Pass an empty
   * `prints` array to clear.
   */
  setFootprints(spec: {
    prints: { timeMs: number; side: number }[];
    radiusPx: number;
    gapPx: number;
    marginPx: number;
    hoverBoost: number;
  }): void;
  /**
   * Hit-tests pixel (x, y) against the footprint badges; null on a miss, nearest
   * center wins when two overlap. `indices` addresses the array last passed to
   * setFootprints and covers *both* sides of that candle, ascending by time, so
   * one call is enough to fill a tooltip; `pane` is the plot rect, for deciding
   * which side of the badge that tooltip fits on. Cheap to call at gesture rate.
   */
  hitTestFootprint(
    x: number,
    y: number,
  ): {
    /** 0=buy, 1=sell, 2=both (the combined badge on a candle holding both sides). */
    side: number;
    candleTimeMs: number;
    x: number;
    y: number;
    radius: number;
    pane: { left: number; top: number; right: number; bottom: number };
    indices: number[];
  } | null;
  /**
   * Marks a footprint badge as hovered so it renders highlighted; side -1 clears.
   * The arguments match hitTestFootprint. Touch has no hover, so on RN this
   * tracks the badge the user last tapped.
   */
  setFootprintHover(candleTimeMs: number, side: number): void;
  /**
   * Replaces the crosshair plus button's style. Sentinels (< 0 radius, <= 0
   * boost) take the core's defaults. `enabled: false` hides it.
   */
  setCrosshairButton(spec: {
    enabled: boolean;
    cornerRadiusPx: number;
    hoverBoost: number;
  }): void;
  /**
   * Replaces the crosshair style, in the core's numeric encoding (see
   * VroomCrosshairStyle). Negative values take the mode's defaults.
   */
  setCrosshairStyle(spec: {
    mode: number;
    lineStyle: number;
    lineWidthPx: number;
    timeFormat: number;
    hour12: boolean;
    simpleHeight: number;
    dimAhead: boolean;
    dimOpacity: number;
    /** Packed 0xAARRGGBB; 0 inherits the theme's crosshairTarget. */
    badgeColor: number;
    /** Packed 0xAARRGGBB; 0 inherits the theme's badgeText. */
    badgeText: number;
  }): void;
  /**
   * Hover highlight and pinned (open) state. Pinning locks the crosshair to the
   * price under it; setCrosshair / clearCrosshair release the lock.
   */
  setCrosshairButtonState(hovered: boolean, pinned: boolean): void;
  /** The plus button's current geometry; null when it isn't drawn. */
  getCrosshairButton(): CrosshairButtonHit | null;
  /** Like getCrosshairButton, but null unless (x, y) falls on the button. */
  hitTestCrosshairButton(x: number, y: number): CrosshairButtonHit | null;
  /** True while any axis-label fade is still in progress. Drives a RAF loop. */
  isAnimating(): boolean;
  render(): ChartFrame | null;
}

/** The crosshair plus button's geometry, in px from the chart's top-left. */
export type CrosshairButtonHit = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** Price at the crosshair's horizontal line. */
  price: number;
  /** Snapped slot under the vertical line (real or future). */
  timeMs: number;
  /** The price pane's plot rect, axis strips excluded. */
  pane: { left: number; top: number; right: number; bottom: number };
};

export interface VroomChartJSI {
  /** Creates a fresh chart instance. Destroyed when the JS reference is GC'd. */
  create(): ChartHandle;
}

declare global {
  // eslint-disable-next-line no-var
  var VroomChartJSI: VroomChartJSI | undefined;
}

// eslint-disable-next-line @typescript-eslint/no-empty-interface
export {};
