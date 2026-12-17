// Shared, platform-agnostic types for the vroom chart public API.
//
// Both `react-native-vroom-chart` (native) and `@vroomchart/react` (web) re-export
// these and add their own platform-specific `style` typing on top, so the two
// components present one identical API surface.

/** A single OHLCV bar. `candles` is an array of these. */
export type Candle = {
  /** Bar open time as Unix epoch milliseconds. */
  timeMs: number;
  /** Opening price. */
  open: number;
  /** Highest price during the bar. */
  high: number;
  /** Lowest price during the bar. */
  low: number;
  /** Closing price. */
  close: number;
  /** Traded volume during the bar. */
  volume: number;
};

/** An indicator's values at the crosshair's candle. */
export type CrosshairReadout = {
  /** The `VroomIndicator.id` they belong to. */
  indicatorId: string;
  values: IndicatorReadout[];
};

/** Payload passed to `onCrosshair` as the crosshair shows, moves, or hides. */
export type CrosshairEvent = {
  /** True while the crosshair is showing; false when it's dismissed. */
  active: boolean;
  /**
   * OHLCV of the candle under the crosshair, or null when inactive. Also null
   * when the crosshair is parked on a *future* candle-aligned slot in the empty
   * space ahead of the most recent candle (no candle exists there yet) — use
   * `timeMs` to read the slot's time in that case.
   */
  candle: Candle | null;
  /**
   * Bar-open time (Unix epoch ms) of the slot the crosshair snaps to, including
   * future candle-aligned slots past the last candle. Null when inactive.
   */
  timeMs: number | null;
  /**
   * Free price at the crosshair's horizontal line (what the price badge shows),
   * in data space. Null when inactive. Pair with `timeMs` to mirror this
   * crosshair onto another chart via its `crosshairOverride` prop.
   *
   * Over a below-chart indicator pane the line isn't at a price level, so this
   * is the close of the candle under the vertical line instead — null on an
   * empty future slot.
   */
  price: number | null;
  /**
   * The indicator sub-pane under the crosshair and its value at the horizontal
   * line (what that pane's badge shows), or null over the price pane. `value`
   * is in the pane's own units, e.g. RSI on its 0–100 scale.
   */
  indicator: { indicatorId: string; paneId: string; value: number } | null;
  /**
   * Each indicator's values at the candle under the crosshair, in `indicators`
   * order — for a legend. Empty when inactive, on a future slot, or for
   * indicators without a `readout`.
   */
  readouts: CrosshairReadout[];
  /**
   * Why this event fired — lets the host react differently (e.g. haptics):
   *   'show' — long-press activated the crosshair
   *   'move' — the crosshair moved: a different candle (time) or a vertical move
   *            within the same candle (price). Fires on any positional change so
   *            `price` stays current for cross-chart sync; for a per-candle
   *            signal (e.g. haptics), dedupe on `timeMs` yourself.
   *   'hide' — the crosshair was dismissed
   * The library never plays haptics itself; the host decides.
   */
  reason: 'show' | 'move' | 'hide';
  /**
   * Crosshair intersection in logical px relative to the chart element's
   * top-left — anchor a floating tooltip to it (same coordinate space as
   * `FootprintEvent.badge`). Web only. Null when inactive, unprojected, or
   * over an indicator sub-pane.
   */
  point?: { x: number; y: number } | null;
  /**
   * The plot area the crosshair sits in, for choosing which side of `point` a
   * floating tooltip fits on (same convention as `FootprintEvent.pane`). Web
   * only. Null when inactive or over an indicator sub-pane.
   */
  pane?: PlotRect | null;
};

/**
 * A color value: a hex string (`'#0d1117'`, or 8-digit `'#aarrggbb'`) or a
 * packed ARGB number. In `VroomTheme` every field is optional — omitted colors
 * keep the library default.
 */
export type VroomColor = string | number;

/** Color overrides for the chart, passed via the `theme` prop. */
export type VroomTheme = {
  /** Chart + axis-strip background. */
  background?: VroomColor;
  /** Up candle body fill. Wick and border default to this unless overridden. */
  bull?: VroomColor;
  /** Down candle body fill. Wick and border default to this unless overridden. */
  bear?: VroomColor;
  /** Generic up color for the price indicator, volume bars, and MACD histogram. Defaults to teal-green; independent of `bull`. */
  accentBull?: VroomColor;
  /** Generic down color for the price indicator, volume bars, and MACD histogram. Defaults to red; independent of `bear`. */
  accentBear?: VroomColor;
  /** Up candle body border (1px, drawn *inside* the body so it never changes candle width). Omit or set to the bull fill color to hide it. */
  borderBull?: VroomColor;
  /** Down candle body border (1px, drawn *inside* the body so it never changes candle width). Omit or set to the bear fill color to hide it. */
  borderBear?: VroomColor;
  /** Up candle wick color. Defaults to the bull fill color. */
  wickBull?: VroomColor;
  /** Down candle wick color. Defaults to the bear fill color. */
  wickBear?: VroomColor;
  /** Wick stroke width in px (applies to both up and down wicks). Defaults to 1. */
  wickWidth?: number;
  /** Corner radius (px) of candle bodies. Defaults to 0 (square). */
  candleRadius?: number;
  /** Round the wick end caps. Defaults to false. */
  wickRoundCap?: boolean;
  /**
   * Corner radius (px) of the *top* of volume bars. Defaults to 0 (square).
   *
   * @deprecated Use `volume.radius`, which sits with the rest of the volume
   * styling. This still applies when `volume.radius` is omitted.
   */
  volumeRadius?: number;
  /** Gridlines. */
  grid?: VroomColor;
  /** Axis label text (price + time). */
  axisText?: VroomColor;
  /**
   * Axis label size in integer CSS px, clamped to 10–14. Omit for 11.
   *
   * Shared by the price ticks, the time labels and the labels in indicator
   * panes (RSI, MACD, ATR). Badges follow it too unless `badgeFontSize` is set.
   */
  axisFontSize?: number;
  /**
   * Text size on filled badges in integer CSS px, clamped to 10–14: the
   * current-price badge, the crosshair's price and time badges, and price-line
   * pills (unless `priceLinesStyle.fontSize` sets their own). Omit or pass 0 to
   * follow `axisFontSize`.
   */
  badgeFontSize?: number;
  /**
   * Text size on the simple crosshair's capsule time badge, in CSS px; the
   * capsule scales with it. Omit for 15, or pass 0 to follow `badgeFontSize`.
   */
  simpleCrosshairBadgeFontSize?: number;
  /**
   * React Native only. A .ttf/.otf file's bytes for the chart's text, e.g. axis
   * labels. Omit for the system font.
   */
  fontData?: ArrayBuffer;
  /**
   * React Native only. A .ttf/.otf file's bytes for the badges `badgeFontSize`
   * sizes. Omit to follow `fontData`.
   */
  badgeFontData?: ArrayBuffer;
  /**
   * Text drawn on a filled badge — the current-price indicator, the crosshair's
   * price and time badges, and price-line pills. Defaults to white, which reads
   * against the saturated fills those badges use on a dark theme; light themes
   * generally want a dark value here.
   *
   * Each of those badges can override it: `priceIndicatorBadgeText` for the
   * current-price badge, `crosshair.badgeTextColor` for the crosshair's badges,
   * and `badgeTextColor` on an individual {@link PriceLine}.
   */
  badgeText?: VroomColor;
  /** Crosshair dashed lines. */
  crosshair?: VroomColor;
  /** Crosshair target — the hollow ring/dot at the intersection. */
  crosshairTarget?: VroomColor;
  /** Line-chart-mode close polyline color. Defaults to violet, matching the RSI line. */
  lineColor?: VroomColor;
  /**
   * The line drawn across the plot while loading (see the `loading` prop).
   * Defaults to inheriting `axisText`, the tone Liveline draws its loading
   * line in. The breath keeps it faint, so it still reads as structure
   * rather than as a series.
   *
   * The line breathes between 14% and 30% of whatever color it ends up with,
   * on a cycle of about 2.4s. Any alpha given here multiplies into that, so
   * an opaque color is the usual choice. Pass `lineColor` to make the line
   * read as the chart's own series warming up instead, as Liveline does in
   * line mode.
   */
  skeleton?: VroomColor;
  /** Line-chart-mode polyline stroke width in px, also the loading line's. Defaults to 1.5. */
  lineWidth?: number;
  /**
   * Opacity of the gradient filled beneath the line-chart polyline, at its
   * strongest point. The fill uses `lineColor` and ramps to fully transparent at
   * the bottom of the price pane. Defaults to 0.28; set to 0 to disable the fill.
   */
  lineGradientOpacity?: number;
  /**
   * How much to round the line chart's corners, from 0 (straight segments
   * between closes) to 1 (fully smooth). Defaults to 0.
   *
   * The curve is monotone-limited, so smoothing can never overshoot into a price
   * that didn't trade: every peak and trough stays on an actual close, and the
   * curve never leaves the range of the two closes it connects. Applies to the
   * gradient fill beneath the line as well, so the two stay flush.
   */
  lineTension?: number;
  /**
   * Mark the line chart's newest end with a dot. Defaults to `true`.
   *
   * Takes its color from `line` and its radius from `lineTipDotRadius`.
   *
   * Only drawn in line mode, and it crossfades along with the line during a
   * candle↔line transition.
   */
  lineTipDot?: boolean;
  /**
   * Radius of the `lineTipDot` in px. Defaults to 1.5× `lineWidth`, and never
   * less than 2px. The `lineTipPulse` ring scales with it: five sixths of the
   * radius wide, reaching 3.5× the radius at its widest.
   */
  lineTipDotRadius?: number;
  /**
   * Pulse a ring outward from the tip dot, once every 1.5s. Defaults to `false`.
   *
   * Ignored when `lineTipDot` is off, and suppressed when the OS asks for reduced
   * motion. Because the ring never stops, enabling it keeps the chart repainting
   * continuously — leave it off for charts that should be able to go idle.
   */
  lineTipPulse?: boolean;
  /**
   * Opacity of the `lineTipPulse` ring as it leaves the dot, from 0 to 1. The
   * ring fades from here to fully transparent as it grows. Defaults to 0.4.
   */
  lineTipPulseOpacity?: number;
  /**
   * Dash length in px of the current-price indicator's dashed line. Defaults to 2.
   *
   * This is the length you see, caps included: with `priceIndicatorRoundCap`
   * on, the round ends are taken out of it rather than added to it.
   */
  priceIndicatorDashLength?: number;
  /**
   * Gap in px between the current-price indicator's dashes. Defaults to 2; 0
   * draws a solid line.
   *
   * Like `priceIndicatorDashLength`, this is the gap you see, caps included.
   */
  priceIndicatorDashGap?: number;
  /** Stroke width in px of the current-price indicator's dashed line. Defaults to 1. */
  priceIndicatorLineWidth?: number;
  /**
   * Opacity of the current-price indicator's dashed line, from 0 to 1. Defaults
   * to 1.
   *
   * Multiplies the alpha of `accentBull` / `accentBear`, so a translucent accent
   * gets fainter still. The price badge keeps the accent's own alpha.
   */
  priceIndicatorLineOpacity?: number;
  /** Round the ends of the current-price indicator's dashes. Defaults to `false`. */
  priceIndicatorRoundCap?: boolean;
  /**
   * Text on the current-price badge in the y-axis strip. Defaults to
   * `badgeText`. Useful when `accentBull` / `accentBear` are light enough that
   * the shared badge text doesn't read against them.
   */
  priceIndicatorBadgeText?: VroomColor;
  /**
   * Show the price (y) axis strip down the right edge. Defaults to `true`.
   *
   * Hiding it collapses the strip and hands the reclaimed width to the plot, so
   * the candles widen to fill it. Its contents — price labels, the current-price
   * badge, the crosshair price badge, price-line axis badges — fade out ahead of
   * the collapse; gridlines and the price indicator's dotted line stay. Animated
   * over `transitionMs` unless the OS asks for reduced motion.
   *
   * The axis drag-to-scale region goes with the strip, so a hidden axis can't be
   * scaled by dragging it.
   */
  showYAxis?: boolean;
  /**
   * Run the price series on under the y-axis strip, fading it out to the right
   * edge, instead of stopping it at the strip. Defaults to `false`. The labels
   * and badges stay drawn over it, and it goes with the strip as it hides.
   */
  yAxisFade?: boolean;
  /**
   * Show the time (x) axis strip along the bottom. Defaults to `true`.
   *
   * Behaves like {@link VroomTheme.showYAxis}: the strip collapses, the plot
   * grows into it, and the time labels and crosshair time badge fade first.
   */
  showXAxis?: boolean;
  /** Fixed decimals for every price label and badge (0–12); omit for automatic. */
  priceDecimals?: number;
  /** Narrowest auto-fit range as a fraction of the mid price (0.02 = ±1%); omit for none. */
  minPriceRangeRatio?: number;
};

/** A time window over the candle data, as Unix epoch milliseconds. */
export type VisibleRange = {
  /** Window start (inclusive), Unix epoch milliseconds. */
  startMs: number;
  /** Window end (inclusive), Unix epoch milliseconds. */
  endMs: number;
};

/**
 * Chart interaction mode.
 *   'pan'  — default: drag to pan, pinch/wheel to zoom, hover/long-press crosshair.
 *   'draw' — left-clicks place drawing points; panning/zooming are suppressed.
 */
export type ChartMode = 'pan' | 'draw';

/**
 * How the price series is drawn.
 *   'candles' — default: candlestick bodies + wicks.
 *   'line'    — a single polyline through each candle's close. Volume, indicators,
 *               overlays, crosshair, and drawings still render.
 */
export type ChartType = 'candles' | 'line';

/**
 * How prices map onto the y-axis.
 *   'linear' — default: equal price differences take equal vertical distance.
 *   'log'    — logarithmic: equal price *ratios* take equal vertical distance
 *              (a move from 10 to 20 is as tall as 100 to 200). Suits long
 *              lookbacks and assets that have moved by orders of magnitude.
 *   'percent' — the axis and price badges read as the change from the first
 *              candle on screen, which sits at 0% (e.g. `+12.5%`). Suits
 *              comparing moves across assets and price levels. Display only:
 *              the candles keep their linear layout and callbacks keep real
 *              prices.
 */
export type PriceScaleMode = 'linear' | 'log' | 'percent';

/**
 * Easing curve for animated transitions (candle↔line and interval switches).
 * Defaults to `'ease-in-out'`.
 */
export type TransitionEasing = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';

/** How {@link ChartControls.scrollToLatest} gets there. */
export type ScrollToLatestOptions = {
  /**
   * Glide to the newest candle rather than jumping. Default `true`. Always
   * jumps when the OS requests reduced motion or `reduceMotion` is set.
   */
  animated?: boolean;
  /** Length of the glide in ms. Default 500. `0` jumps. */
  durationMs?: number;
  /** Curve of the glide. Default `'ease-out'`. */
  easing?: TransitionEasing;
};

/**
 * Programmatic controls for a mounted chart, received through the `chartRef`
 * prop.
 */
export type ChartControls = {
  /**
   * Scroll back so the newest candle sits at the right edge, keeping the
   * current zoom. The price axis returns to auto-fit, so a range the user
   * dragged is dropped and the candles refit vertically as the view travels
   * (easing under `autoscaleY`). A pan, pinch or wheel during the glide takes
   * over from it. Fires `onViewportChange` once the view lands.
   *
   * Pair with `onAwayFromLatestChange` to show your own "back to latest"
   * button only while the user is reading history.
   */
  scrollToLatest(options?: ScrollToLatestOptions): void;
  /**
   * Dismiss the open footprint badge, as a tap that misses every badge does:
   * the highlight comes off and `onFootprint` fires once with
   * `{ active: false, reason: 'hide' }`. A no-op, with no event, when no badge
   * is open.
   *
   * For a host whose badge drives UI outside the chart, such as a list filtered
   * to the tapped candle's trades, so clearing that UI can clear the badge too.
   */
  dismissFootprint(): void;
};

/**
 * How a same-asset interval switch animates. `'transform'` (default) lerps
 * each visible column into its counterpart. `'fade'` fades the old scene out
 * then the new one in — use when the two windows don’t share a 1:1 pairing
 * (e.g. a fixed lookback).
 */
export type IntervalTransition = 'transform' | 'fade';

/**
 * How a live update to the series being displayed animates. `'none'` (default)
 * applies it on the next frame with no animation and leaves the viewport where
 * it is. `'transform'` eases the in-progress bar into its new values and, when
 * the view is already pinned to the newest bar, slides the series left as each
 * new bar arrives.
 */
export type StreamTransition = 'none' | 'transform';

/** Active drawing tool while in `draw` mode. `null` draws nothing. */
export type DrawTool =
  | null
  | 'line'
  | 'box'
  | 'pencil'
  | 'path'
  | 'long-position'
  | 'short-position';

/** A drawing anchor in data space, so it stays glued to the candles on pan/zoom. */
export type DrawPoint = {
  /** Anchor time as Unix epoch milliseconds (not snapped to a candle slot). */
  timeMs: number;
  /** Anchor price. */
  price: number;
};

/** Fields shared by every drawing type. */
type DrawingBase = {
  /** Stable unique id (the chart generates one for drawings it creates). */
  id: string;
  /**
   * Stroke color (hex string or packed ARGB number). New drawings take
   * `drawingStyle.color` when set; otherwise `#ff2962ff`.
   */
  color?: VroomColor;
  /** Stroke width in px. New drawings take `drawingStyle.width` when set; otherwise 2. */
  width?: number;
  /**
   * Protect the drawing from editing. A locked drawing still renders and can
   * still be selected — so a toolbar can offer to unlock it — but it can't be
   * dragged, reshaped or deleted, and its grab handles aren't drawn. Web only.
   */
  locked?: boolean;
  /**
   * Human-readable name, e.g. `'Resistance 64.2k'`. Not drawn on the chart —
   * it's for drawing lists, tooltips, and AI agents referring to the drawing.
   * Kept through user edits and persisted with the drawing.
   */
  label?: string;
  /**
   * Free-form host metadata, kept through user edits and persisted with the
   * drawing. Use it to tag provenance (`{ source: 'agent' }`) so drawings made
   * by an AI agent can be found, styled, or removed as a group. Values must be
   * JSON primitives.
   */
  meta?: Record<string, string | number | boolean>;
};

/** A two-point trendline from `points[0]` to `points[1]`. */
export type LineDrawing = DrawingBase & {
  type: 'line';
  /** The two endpoints, in data space. */
  points: [DrawPoint, DrawPoint];
};

/**
 * An axis-aligned rectangle whose two opposite corners are `points[0]` and
 * `points[1]` (the other two corners are derived).
 */
export type BoxDrawing = DrawingBase & {
  type: 'box';
  /** Two opposite corners, in data space. */
  points: [DrawPoint, DrawPoint];
  /**
   * Interior fill, painted beneath the stroke. Omitted, the interior keeps its
   * default tint of the stroke color at 10% alpha.
   *
   * A solid fill hides the candles the box was drawn around, so this usually
   * wants an alpha — as the high byte of an 8-digit hex (`'#5400ce2c'` is a
   * green at 33%), since vroom reads hex as `#aarrggbb`, not CSS `#rrggbbaa`.
   */
  fill?: VroomColor;
};

/**
 * A freehand pencil stroke: an open path through `points`, in order. Unlike the
 * other tools a stroke has a variable number of points, and once committed it
 * can only be translated — never reshaped.
 */
export type PencilDrawing = DrawingBase & {
  type: 'pencil';
  /** The path's points in draw order (at least 2), in data space. */
  points: DrawPoint[];
};

/**
 * A multi-segment path: straight segments through `points`, in order, ending in
 * an arrowhead on the last vertex. Like a pencil stroke it holds a variable
 * number of points, but every one was placed deliberately (one click each), so
 * each is an individually draggable handle once the path is committed.
 */
export type PathDrawing = DrawingBase & {
  type: 'path';
  /** The path's vertices in draw order (at least 2), in data space. */
  points: DrawPoint[];
};

/**
 * A committed drawing. Pass an array of these via the `drawings` prop to render
 * persisted annotations; the chart appends a new one (via `onDrawingComplete`)
 * each time the user finishes drawing.
 *
 * This is a discriminated union on `type` — narrow on it before reading
 * `points[1]`, since `'pencil'` and `'path'` have variable-length arrays while
 * `'line'` and `'box'` are always exactly two points.
 */
export type Drawing =
  | LineDrawing
  | BoxDrawing
  | PencilDrawing
  | PathDrawing
  | PositionDrawing;

/**
 * A long or short position projection: a reward zone from the entry to the
 * outermost target and a risk zone from the entry to the outermost stop,
 * spanning `points[0].timeMs` to `points[1].timeMs`.
 *
 * vroom draws only the zones, the dividers between levels and the grab
 * handles. Labels (TP/SL, open P&L, risk/reward) are the host's to render,
 * positioned from {@link PositionLayout} via `onPositionLayout`.
 *
 * Targets sit on the profit side of the entry (above it for a long, below for
 * a short) and stops on the loss side, each list ordered from the entry
 * outward. The chart keeps edits within these rules.
 */
export type PositionDrawing = DrawingBase & {
  type: 'position';
  side: 'long' | 'short';
  /**
   * The left and right ends of the entry line. Both carry the entry price;
   * `points[0].price` is the one the chart reads.
   */
  points: [DrawPoint, DrawPoint];
  /**
   * Take-profit prices, nearest the entry first (at least one). The last one
   * is the reward zone's outer edge; each one before it draws a divider.
   */
  targets: number[];
  /**
   * Stop-loss prices, nearest the entry first (at least one). The last one is
   * the risk zone's outer edge; each one before it draws a divider.
   */
  stops: number[];
  /** Reward zone fill. Default a translucent green. */
  profitFill?: VroomColor;
  /** Risk zone fill. Default a translucent red. */
  lossFill?: VroomColor;
};

/** A price level of a position and where it sits on screen. */
export type PositionLevel = {
  price: number;
  /** CSS px from the top of the chart container. */
  y: number;
};

/**
 * Where a position drawing sits on screen, for rendering its labels. All
 * coordinates are CSS px relative to the chart container.
 */
export type PositionLayout = {
  id: string;
  side: 'long' | 'short';
  /**
   * The position's geometry as currently painted. While a drag or resize is in
   * flight this is the live geometry, ahead of `onDrawingChange` on release.
   */
  drawing: PositionDrawing;
  /** Left edge x (the entry time). */
  left: number;
  /** Right edge x. */
  right: number;
  /** The entry (breakeven) line. */
  entry: PositionLevel;
  /** Take-profit lines, nearest the entry first. */
  targets: PositionLevel[];
  /** Stop-loss lines, nearest the entry first. */
  stops: PositionLevel[];
  selected: boolean;
  /** True while the user is dragging or resizing this position. */
  dragging: boolean;
};

/** An axis-aligned rectangle in CSS px, relative to the chart container. */
export type DrawingRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/** The currently selected drawing and where it sits on screen. */
export type DrawingSelection = {
  /**
   * The selected drawing. While a drag or reshape is in flight this holds the
   * last committed geometry — the edit reaches you through `onDrawingChange`
   * on release — whereas `rect` tracks the shape live.
   */
  drawing: Drawing;
  /** The drawing's bounds in CSS px, relative to the chart container. */
  rect: DrawingRect;
};

/**
 * The subset of a drawing's appearance a host can change after the fact,
 * through `restyle`. Fields left out are kept as they were.
 */
export type DrawingStyle = {
  color?: VroomColor;
  width?: number;
  /** Box interior fill; ignored by the other drawing types. */
  fill?: VroomColor;
  locked?: boolean;
};

/**
 * Default appearance for drawings the user creates — the live draft and the
 * object handed to `onDrawingComplete`. Paste copies the source drawing's
 * style instead of this default.
 *
 * Omitted fields keep the library defaults: a 2px `#ff2962ff` stroke, and for
 * boxes a 10% tint of the stroke as fill.
 *
 * Prefer 6-digit hex for `color` (`'#00FFFF'`). vroom treats that as opaque,
 * and CSS swatches preview it correctly. 8-digit hex is `#aarrggbb`, not CSS
 * `#rrggbbaa`.
 */
export type DefaultDrawingStyle = {
  /** Stroke color, used for the live draft and stamped onto the committed drawing. */
  color?: VroomColor;
  /** Stroke width in px. Default 2. */
  width?: number;
  /**
   * Box interior fill. Omitted, new boxes keep the default 10% stroke tint.
   * Ignored by line, pencil, and path.
   */
  fill?: VroomColor;
};

/**
 * Storage adapter for **managed** drawing persistence. Provide it via the
 * `drawingStore` prop and the chart owns the drawings array itself — loading and
 * saving through this adapter instead of you wiring the controlled `drawings`
 * prop + `onDrawing*` callbacks.
 *
 * The adapter is an **opaque string key-value store** — the chart serializes
 * drawings into a **versioned envelope** (`{ v, drawings }`) and hands you the
 * string; you just persist bytes. Because the library owns the schema and
 * migrates old payloads on load, adding drawing tools or persisted fields later
 * never changes this interface — your adapter is written once.
 *
 * `marketId` is the chart's `seriesKey`, so drawings are bucketed per market:
 * they persist across timeframe changes (same key) but not across markets. Both
 * methods may be async (localStorage is sync; AsyncStorage / MMKV / a REST
 * backend are async). The chart debounces `save`. Consumers that only handle a
 * single market can ignore `marketId`.
 */
export type DrawingStore = {
  /**
   * Return the raw string previously handed to `save` for `marketId`, or
   * `null`/`undefined`/`''` if nothing is stored. Sync or async.
   */
  load: (marketId: string) => string | null | undefined | Promise<string | null | undefined>;
  /**
   * Persist the opaque `data` string for `marketId`. Sync or async; the chart
   * debounces calls. The string is a versioned envelope owned by the library —
   * store it verbatim, don't parse or reshape it.
   */
  save: (marketId: string, data: string) => void | Promise<void>;
};

/**
 * Whether undo/redo are currently available for the chart's drawings — the
 * payload of `onHistoryChange`, for binding toolbar button enabled-states.
 */
export type UndoRedoState = {
  canUndo: boolean;
  canRedo: boolean;
};

/**
 * Programmatic controls over the chart's drawings, published through the
 * `historyRef` prop in managed mode — for toolbar buttons and other UI outside
 * the chart. The keyboard shortcuts (⌘Z / ⇧⌘Z / Ctrl+Y) work without this.
 */
export type DrawingControls = {
  /** Roll back the most recent committed drawing action. No-op when empty. */
  undo: () => void;
  /** Re-apply the most recently undone action. No-op when empty. */
  redo: () => void;
  /**
   * Drop the undo/redo stacks without touching the drawings. Rarely needed —
   * users find a cleared history surprising — but useful when reusing a mounted
   * chart for what the user perceives as a brand-new context.
   */
  clearHistory: () => void;
  /**
   * Restyle the drawing with this `id`, merging `patch` over its current
   * appearance. No-op for an unknown id.
   *
   * In managed mode the chart owns the drawings array, so this is the only way
   * to say "this drawing's color is now X" — the array is otherwise mutated by
   * user gestures alone. The change records an undo step and persists like any
   * other edit.
   */
  restyle: (id: string, patch: DrawingStyle) => void;
  /**
   * Append a drawing, as if the user had just drawn it. Returns false (and
   * changes nothing) when the drawing is malformed or its `id` is already taken.
   *
   * Like every method below, the edit records one undo step and persists like a
   * gesture would — so a user can undo a drawing an AI agent placed. `locked`
   * guards against user gestures only; these methods ignore it.
   */
  add: (drawing: Drawing) => boolean;
  /**
   * Replace the drawing that has the same `id` — geometry, style, and all.
   * Returns false for an unknown id or a malformed drawing.
   */
  update: (drawing: Drawing) => boolean;
  /** Delete the drawing with this `id`. Returns false for an unknown id. */
  remove: (id: string) => boolean;
  /** The drawings currently on the chart, in render order. */
  list: () => Drawing[];
};

/**
 * @deprecated Renamed to {@link DrawingControls}, which also carries `restyle`.
 * This alias is kept so existing `useRef<UndoRedoControls | null>` declarations
 * keep working.
 */
export type UndoRedoControls = DrawingControls;

/**
 * Volume bar config. One bottom-anchored bar per candle on the price pane,
 * drawn under the candles and sharing their x position and body width.
 *
 * The bars are on by default, so omitting this prop leaves the chart looking
 * as it always has.
 */
export type VolumeConfig = {
  /** Draw the bars. Default true. */
  enabled?: boolean;
  /** Bar opacity 0..1 (1 = opaque). Default 0.5, so bars read quieter than the candles. */
  opacity?: number;
  /**
   * Height of the tallest bar as a fraction of the price pane, 0..1.
   * Default 0.2.
   *
   * This is a ceiling rather than a reserved strip: raising it lets the bars
   * reach further up over the candles rather than compressing them, matching
   * the conventional volume overlay. Heights always auto-fit the loudest volume
   * in view, so the tallest bar sits exactly at the ceiling.
   */
  height?: number;
  /** Corner radius (px) of the *top* of each bar. Defaults to `theme.volumeRadius`, else 0 (square). */
  radius?: number;
  /** Up-bar color (hex string or packed ARGB number). Defaults to `theme.accentBull`. */
  upColor?: string | number;
  /** Down-bar color (hex string or packed ARGB number). Defaults to `theme.accentBear`. */
  downColor?: string | number;
};

/**
 * A single resting-liquidity band: a price interval carrying a total order size
 * on one side of the book. Consolidate raw L2 levels into these buckets before
 * passing them. The vertical extent is defined in price space, so bands scale
 * with the y-axis on zoom.
 */
export type LiquidityBand = {
  /** Bottom of the price interval. */
  minPrice: number;
  /** Top of the price interval. A per-level order uses a thin interval. */
  maxPrice: number;
  /** Which side of the book — selects the buy vs sell color. */
  side: 'buy' | 'sell';
  /** Total resting size in this band; drives the band's opacity. */
  volume: number;
};

/**
 * Resting-order / order-book liquidity overlay. Each band is drawn as a
 * horizontal rectangle anchored at the inner edge of the price axis, stretching
 * left (~`widthPx`/`widthFrac` of the pane) and fading out with a gradient,
 * colored by side and made more opaque with volume. Rendered behind the candles.
 * Omit the prop (or pass no bands) to hide the overlay.
 */
export type LiquidityConfig = {
  /** The bands to render. */
  bands: LiquidityBand[];
  /** Buy-side color (hex string or packed ARGB number). Default teal-green. */
  buyColor?: VroomColor;
  /** Sell-side color (hex string or packed ARGB number). Default red. */
  sellColor?: VroomColor;
  /**
   * Volume mapped to the peak (`maxOpacity`) band. Omit to auto-scale to the
   * largest band's volume each render.
   */
  maxVolume?: number;
  /** Opacity floor for the smallest band. Default 0.05. */
  minOpacity?: number;
  /** Opacity at `maxVolume`. Default 0.8. */
  maxOpacity?: number;
  /** Leftward reach from the axis in px. Default 300. */
  widthPx?: number;
  /** Leftward reach as a fraction of pane width. Default 0.25. The smaller of
   * `widthPx` and `widthFrac * paneWidth` is used. */
  widthFrac?: number;
};

/**
 * A consumer-supplied horizontal status line at a fixed price — the primitive
 * behind resting limit orders, take-profits, stop-losses and liquidation levels.
 *
 * Renders as a line across the price pane ending in a label group (a `text` pill
 * plus an optional solid-filled `quantity` pill and an optional close button),
 * with a price badge in the y-axis strip.
 *
 * Interaction is opt-in and callback-gated: the line is only draggable when
 * `draggable` is set, and the close button only renders when you pass
 * `onPriceLineClose`. Dragging is a *preview* — the chart never mutates
 * the price you gave it, so a move your backend rejects reverts on its own
 * simply by leaving your `priceLines` state unchanged.
 */
export type PriceLine = {
  /** Stable unique id, echoed back by every callback. */
  id: string;
  /** Where the line sits on the price scale. */
  price: number;
  /** Body label — render whatever you like (e.g. `'Limit Buy @ 13.79'`). */
  text?: string;
  /**
   * Trailing segment, drawn as a pill filled with `color` so size reads at a
   * glance (e.g. `'x 5.206'`). Its text is `badgeTextColor`. Omit to hide it.
   */
  quantity?: string;
  /**
   * Line, border, body text and close-icon color, and the fill of the
   * `quantity` pill and the y-axis price badge. Defaults to a soft red.
   */
  color?: VroomColor;
  /**
   * Text on this line's filled pieces: the y-axis price badge and the
   * `quantity` pill. Defaults to `theme.badgeText`. Set it when `color` is
   * light enough that the shared badge text doesn't read against it.
   */
  badgeTextColor?: VroomColor;
  /** Stroke width in px. Default 1. */
  width?: number;
  /** Line style. Default `'dotted'`, matching the current-price indicator. */
  lineStyle?: 'solid' | 'dotted' | 'dashed';
  /**
   * Let the user drag this line vertically to a new price. Default false.
   * Pair with `onPriceLineDragEnd` to commit the move.
   */
  draggable?: boolean;
  /**
   * Show the close button on this line. Defaults to true, but the button only
   * ever renders if you also pass `onPriceLineClose` — set this to false to opt a
   * single line out (e.g. a liquidation level the user can't dismiss).
   */
  closable?: boolean;
  /** Extend the line to the pane's left edge. Default true. */
  extendLeft?: boolean;
  /** Show the price badge in the y-axis strip. Default true. */
  axisLabel?: boolean;
};

/** Shared layout/style for every price line, passed via `priceLinesStyle`. */
export type PriceLinesStyle = {
  /**
   * Translucent fill behind the body and close-button pills, so the label reads
   * over candles without hiding them. Defaults to a dark translucent grey.
   */
  bodyBackground?: VroomColor;
  /**
   * Label font size in integer CSS px, clamped to 10–14. Omit to follow
   * `theme.badgeFontSize`, which itself defaults to `theme.axisFontSize` (11px
   * by default, also clamped into that range).
   */
  fontSize?: number;
  /**
   * How far in from the price axis the label group sits, as a fraction of pane
   * width (0 = flush against the axis, 0.5 = at the pane's midpoint). Only
   * applies when `align` is `'right'`. Default 0.
   */
  inset?: number;
  /** Where the label group sits horizontally. Default `'right'`. */
  align?: 'left' | 'center' | 'right';
  /**
   * How much the hovered line or close button brightens, as a channel
   * multiplier. 1 disables the highlight. Default 1.25. Web only — touch
   * platforms have no hover state.
   */
  hoverBoost?: number;
  /**
   * Corner radius of the label pills in CSS px, clamped to 0–6. Omit for the
   * current 6px radius. 0 draws square corners.
   */
  cornerRadius?: number;
};

/** Which side of a position a footprint marks. */
export type FootprintSide = 'buy' | 'sell';

/**
 * A single filled trade, drawn as a circular badge above the candle it fell in —
 * the "footprint" a trader leaves on the chart: `buy` marks an entry (a `+`
 * badge in the bull color), `sell` marks an exit (a `−` badge in the bear color).
 * In line mode the badge sits centered on the line at that candle's close, and
 * it glides between the two positions as the chart type animates.
 *
 * `timeMs` is the raw execution time, *not* a bar-open time. The chart buckets
 * each footprint into whichever candle's window contains it, so the same array
 * renders correctly at every interval — switch from 1m to 1h and the badges
 * re-group onto the wider bars on their own.
 *
 * One badge renders per candle, however many trades went into it. A candle
 * holding both buys and sells draws a combined badge — a bull dot and a bear
 * dot on one disc, the side that traded first upper-left. Hovering (or tapping)
 * a badge hands every footprint on that candle back through `onFootprint`, so a
 * bar holding twenty fills still shows one badge and still reports all twenty.
 */
export type Footprint = {
  /** Stable unique id, echoed back in `onFootprint`. */
  id: string;
  /** Execution time as Unix epoch milliseconds, unsnapped. */
  timeMs: number;
  /** Entry (`'buy'`) or exit (`'sell'`) — picks the badge color and glyph. */
  side: FootprintSide;
  /**
   * Execution price. Ignored by the renderer (badges sit above the bar, not at
   * the fill), and carried through to `onFootprint` for your own UI.
   */
  price?: number;
};

/** Shared layout/style for every footprint badge, passed via `footprintsStyle`. */
export type FootprintsStyle = {
  /** Badge radius in px. Default 9. */
  radius?: number;
  /**
   * @deprecated Unused: a candle with both a buy and a sell now draws one
   * combined badge, so there is no stack to space out.
   */
  gap?: number;
  /**
   * Gap between the candle's high and the badge, in px, in candle mode. Default
   * 8. In line mode the badge sits on the line instead.
   */
  margin?: number;
  /**
   * How much the hovered badge brightens, as a channel multiplier. 1 disables
   * the highlight (the halo ring still draws). Default 1.25.
   */
  hoverBoost?: number;
};

/**
 * The chart's plot area in logical px relative to the chart element's top-left:
 * the candles and everything drawn over them, with the price and time axis
 * strips excluded.
 *
 * This is the rect to test a floating UI against, and it is deliberately *not*
 * the element's own box — the element includes the axis strips, so measuring it
 * overstates the room beside anything near an edge.
 */
export type PlotRect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

/**
 * Fired when the pointer enters, moves between, or leaves footprint badges (on
 * touch platforms, when one is tapped or dismissed).
 *
 * The chart draws no tooltip of its own — this event is the hook for yours.
 * Position your UI off `badge` and `pane`, both in the same coordinate space as
 * the chart element, and fill it from `footprints`.
 *
 * Panning or zooming fires a `'hide'`, since the bar the badge belongs to has
 * moved: you don't need your own gesture listener to take the tooltip down.
 */
export type FootprintEvent = {
  /** True while a badge is hovered/tapped; false when it's dismissed. */
  active: boolean;
  /**
   * Why this event fired:
   *   'show' — a badge became hovered/tapped from nothing
   *   'move' — the pointer moved to a *different* badge without leaving in between
   *   'hide' — the badge was dismissed: the pointer left (or a tap missed), the
   *            chart was panned or zoomed out from under it, or the crosshair
   *            took the pane over
   */
  reason: 'show' | 'move' | 'hide';
  /**
   * Which badge: `'buy'` or `'sell'` for a candle holding one side, `'both'` for
   * the combined badge on a candle holding buys and sells. Null when inactive.
   */
  side: FootprintSide | 'both' | null;
  /** Bar-open time (epoch ms) of the candle the badge sits on. Null when inactive. */
  timeMs: number | null;
  /**
   * Every footprint bucketed into that candle, *both* sides, ascending by
   * `timeMs`. Empty when inactive. Filter on `side` to show only the hovered
   * badge's trades, or render the whole bar's activity at once.
   */
  footprints: Footprint[];
  /**
   * The badge's center and radius in logical px relative to the chart element's
   * top-left — anchor your tooltip to it. Null when inactive.
   */
  badge: { x: number; y: number; radius: number } | null;
  /**
   * The plot area the badge sits in, for choosing which side of it your tooltip
   * fits on. Null when inactive (there is nothing to place).
   *
   * Only you know how big your tooltip is, so the chart reports the rect rather
   * than picking a side:
   *
   * ```ts
   * const fitsRight = badge.x + badge.radius + 8 + width <= pane.right;
   * ```
   */
  pane: PlotRect | null;
};

/**
 * The crosshair plus button: a "+" drawn inside the crosshair's price badge,
 * turning the whole badge into a button — the order-entry affordance.
 *
 * Opt-in: nothing renders unless `enabled` is true. The badge takes its fill
 * and text color from `crosshair.badgeColor` / `crosshair.badgeTextColor`
 * (defaulting to `theme.crosshairTarget` / `theme.badgeText`)
 * and grows leftward to fit the plus, so the price stays in the y-axis column.
 * Clicking (or tapping) anywhere on it locks the crosshair at that price and
 * fires `onCrosshairButton`, which is where your own UI (e.g. "Buy limit" /
 * "Sell limit") comes in.
 */
export type CrosshairButtonConfig = {
  /** Show the plus inside the crosshair price badge. Default false. */
  enabled?: boolean;
  /**
   * Badge corner radius in px, clamped to 0..height/2. Default 6 (the plain
   * badge's radius). Any value at or above half the height draws a fully
   * rounded pill.
   */
  cornerRadius?: number;
  /**
   * How much the hovered (or open) badge brightens, as a channel multiplier.
   * 1 disables the highlight. Default 1.25. Hover is web only — touch platforms
   * only see the open state.
   */
  hoverBoost?: number;
};

/**
 * Fired when the crosshair plus button is activated and the crosshair locks
 * (`'open'`), when the locked button moves on screen (`'move'`), and when it
 * unlocks (`'close'`).
 *
 * The chart draws no menu of its own — this event is the hook for yours. While
 * open, the crosshair stays where it was clicked, so the pointer can travel onto
 * your UI. Position it off `button`, in the same coordinate space as
 * {@link FootprintEvent} (logical px from the chart element's top-left). To sit
 * it directly left of the button:
 *
 * ```ts
 * const right = button.left - 6;                    // your UI's right edge
 * const centerY = (button.top + button.bottom) / 2;  // vertical center
 * ```
 *
 * It closes on another click of the button, a click or tap elsewhere on the
 * chart, Escape, any pan or zoom, a series reset, `enabled` turning false, or
 * your own call to `close()` (e.g. once the user has picked an order).
 */
export type CrosshairButtonEvent = {
  /** True while the button is open (crosshair locked); false once it closes. */
  open: boolean;
  /**
   * Why this event fired:
   *   'open'  — the button was activated
   *   'move'  — the open button moved on screen without a gesture (a live tick
   *             re-fit the price axis, or the chart resized); re-anchor to it
   *   'close' — it was dismissed (see above)
   */
  reason: 'open' | 'move' | 'close';
  /** Price at the crosshair's horizontal line, unformatted. Null on close. */
  price: number | null;
  /**
   * Bar-open time (epoch ms) of the slot under the vertical line — a real
   * candle, or an empty future slot. Null on close.
   */
  timeMs: number | null;
  /** The price badge's rect, plus included — the whole clickable area. Null on close. */
  button: { left: number; top: number; right: number; bottom: number } | null;
  /** The plot area, for checking your UI fits. Null on close. */
  pane: PlotRect | null;
  /** Close the button and unlock the crosshair. Safe to call more than once. */
  close: () => void;
};

/**
 * Which crosshair hover, long-press and press-drag raise.
 *   'advanced' — default: vertical and horizontal lines, a ring where they
 *                meet, a time badge in the x-axis strip and a price (or
 *                indicator) badge in the y-axis strip. The plus button lives here.
 *   'simple'   — one vertical line snapped to the candle, with a time badge on
 *                top. Dragging moves it along the time axis only. Suits
 *                sparkline-style charts. See {@link CrosshairConfig.simple}.
 *   'none'     — gestures never raise a crosshair or fire `onCrosshair`, and
 *                one already up is dismissed with a `'hide'`. Pan and zoom are
 *                unaffected, and a `crosshairOverride` still draws.
 */
export type CrosshairMode = 'advanced' | 'simple' | 'none';

/** Stroke pattern for the crosshair lines. */
export type CrosshairLineStyle = 'dashed' | 'dotted' | 'solid';

/**
 * The crosshair time badge's text, in local time.
 *   'datetime' — `10/14 11:30`
 *   'time'     — `11:30`
 *   'date'     — `Oct 14`
 */
export type CrosshairTimeFormat = 'datetime' | 'time' | 'date';

/**
 * Crosshair behavior and look. Every field is optional; colors come from the
 * theme (`crosshair` for the lines, `crosshairTarget` for the ring and badge
 * fill, `badgeText` for badge text) unless `badgeColor` / `badgeTextColor` set
 * the badge fill / text.
 */
export type CrosshairConfig = {
  /** Default `'advanced'`. See {@link CrosshairMode}. */
  mode?: CrosshairMode;
  /** Default `'dashed'` in advanced mode, `'solid'` in simple mode. */
  lineStyle?: CrosshairLineStyle;
  /** Line stroke in px. Default 1. Dash and dot spacing scale with it. */
  lineWidth?: number;
  /** Default `'datetime'` in advanced mode, `'time'` in simple mode. */
  timeFormat?: CrosshairTimeFormat;
  /** 12-hour clock with AM/PM (`11:30 AM`). Default false. */
  hour12?: boolean;
  /**
   * Fill of the crosshair's time and price badges, the plus button and the
   * simple-mode badge. Defaults to `theme.crosshairTarget`, which also colors
   * the ring; this leaves the ring alone. Text follows `badgeTextColor`.
   */
  badgeColor?: VroomColor;
  /**
   * Text on the crosshair's time and price badges, the plus button and the
   * simple-mode badge. Defaults to `theme.badgeText`.
   */
  badgeTextColor?: VroomColor;
  /**
   * Pixels the touch crosshair's dot and horizontal line sit above the finger
   * (advanced mode). Default 40. Replaces `crosshairOffset`.
   */
  offset?: number;
  /** The plus button (advanced mode only). Replaces `crosshairButton`. */
  button?: CrosshairButtonConfig;
  /** Simple-mode options. */
  simple?: {
    /**
     * Where the badge's top sits, as a fraction of the chart's height: 1 is the
     * top, 0 the bottom. Default 1. The badge always stays fully on screen, and
     * the line runs from under it down to the bottom of the plot.
     */
    height?: number;
    /** Dim everything right of the line, the scrub highlight. Default true. */
    dimAhead?: boolean;
    /** Opacity of what `dimAhead` dims, 0 to 1. Default 0.35. */
    dimOpacity?: number;
  };
};

/**
 * Platform-agnostic props shared by every vroom chart component. Each platform
 * extends this with its own `style` typing (and any platform-only props) to
 * form its public `VroomChartProps`.
 */
export type VroomChartCoreProps = {
  /** OHLCV bars to render. The only required prop. */
  candles: Candle[];
  /**
   * Whether the series is still being fetched. While this is true *and*
   * `candles` is empty, the chart draws a single grey line across the plot,
   * drifting in a slow sine wave, in place of the scene. Gestures, the
   * crosshair, the price badge, the axis labels and any indicator panes are all
   * suppressed for the duration.
   *
   * When the data arrives the line doesn't cut away — it becomes the chart,
   * over about 0.9s: it resolves onto the close of every candle, centre first,
   * while those candles grow out of it and their color fades up. In line mode
   * it becomes the series line itself. `transitionMs={0}` snaps it.
   *
   * Passing `candles` alongside `loading` leaves the real chart up, so a
   * background refresh of an already-loaded series won't blank out. Default
   * false.
   */
  loading?: boolean;
  /**
   * Identity of the data series (e.g. "BTC-USD"). When it changes between
   * renders the chart resets to the default view (most recent candles + price
   * auto-fit), regardless of what the data heuristics conclude — the escape
   * hatch for ambiguous switches like two assets trading at similar prices.
   * Omit to rely on automatic detection from the candle data alone.
   */
  seriesKey?: string;
  /**
   * Explicit size overrides in logical px. When omitted, the chart fills its
   * parent (measured at runtime). Prefer layout-driven sizing via the
   * platform's `style` (flex / aspect-ratio / absolute fill) over hard-coding.
   */
  width?: number;
  height?: number;
  /** Time window to render. Omit (or both 0) to show every candle. */
  visibleRange?: VisibleRange;
  /**
   * Target candle *body* width in logical px for the INITIAL framing. Larger →
   * more zoomed in (fewer candles); smaller → more zoomed out. Only affects
   * first load / reset; an explicit `visibleRange` takes precedence. Omit for
   * the default (~80 candles). Useful to keep candles a consistent size across
   * devices of different widths. A series shorter than the window is left-padded
   * with empty slots — bars stay this wide rather than stretching to fill.
   */
  defaultCandleWidth?: number;
  /**
   * Price-series render style. `'candles'` (default) draws candlesticks;
   * `'line'` draws a polyline through each candle's close (style it with
   * `theme.lineColor` / `theme.lineWidth`). All other layers are unaffected.
   *
   * On React Native, `priceIndicator*` theme keys that change in the same
   * render as `chartType` blend across the switch instead of snapping, and so
   * does the current-price line and badge color `accentBull` / `accentBear`
   * resolve to.
   */
  chartType?: ChartType;
  /**
   * Price-axis scale: `'linear'` (default), `'log'` or `'percent'`. Controlled
   * by the host app — the chart never switches it on its own. Every price-pane
   * layer (candles, line, overlays, price lines, drawings, crosshair) follows
   * the scale; volume and indicator panes keep their own linear axes.
   *
   * Switching to or from `'log'` snaps. A price range the user has panned or
   * zoomed is kept, unless it reaches zero or below when entering `'log'`, in
   * which case the axis returns to auto-fit. In `'log'` mode, prices at or
   * below zero are clamped to the bottom of the axis.
   *
   * `'percent'` relabels the axis and the crosshair, price-line and last-price
   * badges as the change from the first visible candle's close (0%), so the
   * zero line moves as the chart pans. The candles don't move when switching
   * between `'linear'` and `'percent'`, and event callbacks such as
   * `onCrosshairMove` still report real prices. Falls back to plain prices
   * when there is no positive close to measure from.
   */
  priceScaleMode?: PriceScaleMode;
  /**
   * Keep the price axis fitted to the candles on screen as the user pans,
   * animating each refit quickly so the scale glides rather than jumps. The
   * highest high and lowest low in view always stay inside the plot.
   *
   * Nothing turns it off while it's set. A one-finger (or mouse) drag pans time
   * only — its vertical component is ignored, so a slightly diagonal swipe
   * doesn't take the scale over. A pinch or wheel/trackpad zoom scales time
   * only, whichever direction it runs, and a drag on the time axis rescales
   * time without touching price.
   *
   * A drag on the price axis scales how much room the fit leaves around the
   * candles: down for more, up for less, never so little that they leave the
   * plot. The fit goes on following the candles at that size as the view pans,
   * so nothing is frozen and nothing has to be undone. A double tap (double
   * click on web) on the price axis puts the default size back, as does a new
   * `seriesKey`, hiding the price axis (`theme.showYAxis: false`) or toggling
   * this prop.
   *
   * Default false, which keeps the instant auto-fit that lasts until the first
   * vertical drag. Snaps instead of animating when the OS requests reduced
   * motion.
   */
  autoscaleY?: boolean;
  /**
   * Duration (ms) of the animated transitions: the candle↔line switch when
   * `chartType` changes, and the interval switch when the `candles` array is
   * swapped for a different interval of the same asset. Default ~300. `0` snaps
   * instantly. Ignored (snaps) when the OS requests reduced motion.
   */
  transitionMs?: number;
  /**
   * Easing curve applied to those transitions. Default `'ease-in-out'`.
   */
  transitionEasing?: TransitionEasing;
  /**
   * How a same-asset interval switch animates. `'transform'` (default) lerps
   * each visible column into its counterpart. `'fade'` fades the old scene out
   * then the new one in — use when the two windows don’t share a 1:1 pairing
   * (e.g. a fixed lookback). Same duration/easing as `transitionMs`. Reduced
   * motion still snaps.
   */
  intervalTransition?: IntervalTransition;
  /**
   * How a live update to the series already on screen animates — a tick to the
   * in-progress bar, or a newly closed bar arriving. `'none'` (default) snaps,
   * matching a chart with no streaming at all.
   *
   * `'transform'` eases the last bar (and every indicator reading from it) from
   * its old shape into its new one. When a new bar arrives *and* the view is
   * still pinned to the newest bar, the window advances with it so the series
   * translates left. A view panned back into history, or one controlled
   * through `visibleRange`, is never moved.
   */
  streamTransition?: StreamTransition;
  /**
   * Duration (ms) of the `streamTransition` animation. Default ~150 — shorter
   * than `transitionMs`, since ticks can arrive faster than a 300ms curve can
   * land. `0` snaps. Follows `transitionEasing`. Ignored (snaps) when the OS
   * requests reduced motion.
   */
  streamTransitionMs?: number;
  /**
   * Turn every animation off, whatever the OS preference says. The chart then
   * behaves as it does under an OS reduced-motion request: the candle↔line
   * switch crossfades without the collapse, and everything else snaps — interval
   * and live-update transitions, the volume and axis toggles, the `autoscaleY`
   * refit, axis-label fades, the loading line (it draws still) and its hand-off.
   * The line-tip pulse is dropped, so the chart can go idle. On React Native,
   * momentum after a fling is skipped too.
   *
   * `true` forces it on; `false` or omitted leaves it to the OS preference, so
   * this can't override a user who asked for less motion. Use it to cut cost on
   * low-end devices.
   */
  reduceMotion?: boolean;
  theme?: VroomTheme;
  /**
   * Indicator plugins, drawn in this order — e.g.
   * `[rsi({ period: 14 }), fairValueGaps()]` from `@vroomchart/core-indicators`
   * and `@vroomchart/fair-value-gaps`, or your own `VroomIndicator`. Their
   * sub-panes stack below the price pane in the same order.
   */
  indicators?: readonly VroomIndicator<any>[];
  /** Volume bars under the candles. On by default; disable or restyle them here. */
  volume?: VolumeConfig;
  /** Resting-order / order-book liquidity bands drawn behind the candles. */
  liquidity?: LiquidityConfig;
  /**
   * Horizontal status lines at consumer-supplied prices (resting orders, TP/SL,
   * liquidation levels), each with a text label and an optional close button.
   *
   * This is a controlled prop: the chart renders exactly what you pass and never
   * mutates it. A drag paints a live preview and reports the new price through
   * `onPriceLineDragEnd`; the line only actually moves once you update this
   * array, so a rejected move needs no explicit rollback.
   */
  priceLines?: PriceLine[];
  /** Shared layout/style for every entry in `priceLines`. */
  priceLinesStyle?: PriceLinesStyle;
  /**
   * Executed trades to mark on the chart as circular badges above the bar they
   * fell in — where a position was entered and exited.
   *
   * Pass raw fills with their real execution times; the chart groups them onto
   * candles itself and re-groups on interval changes, so one array serves every
   * timeframe. Order doesn't matter.
   */
  footprints?: Footprint[];
  /** Shared layout/style for every entry in `footprints`. */
  footprintsStyle?: FootprintsStyle;
  /**
   * Fired when a footprint badge is hovered (tapped on touch platforms) or
   * dismissed. The chart renders no tooltip itself — use this to place your own,
   * anchored to `e.badge`, kept inside `e.pane`, and filled from `e.footprints`.
   */
  onFootprint?: (e: FootprintEvent) => void;
  /**
   * The crosshair plus button (a "+" inside the crosshair price badge) for
   * placing orders from the chart. Off unless
   * `enabled` is true. See {@link CrosshairButtonConfig}.
   *
   * @deprecated Use `crosshair.button`. Still honored when that is unset.
   */
  crosshairButton?: CrosshairButtonConfig;
  /**
   * Fired when the crosshair plus button opens, moves, or closes. Render your
   * own order UI from it, anchored to `e.button`.
   */
  onCrosshairButton?: (e: CrosshairButtonEvent) => void;
  /**
   * Fired continuously while a draggable price line is being dragged, with the
   * price under the pointer. Use it for a live readout (e.g. an order ticket);
   * wait for `onPriceLineDragEnd` to commit.
   */
  onPriceLineDrag?: (id: string, price: number) => void;
  /**
   * Fired once when the user drops a dragged price line. Submit the new price to
   * your backend here, then update `priceLines` on success — the line snaps back
   * on its own if you don't. Dragging is cancelled (and this never fires) if the
   * user presses Escape.
   */
  onPriceLineDragEnd?: (id: string, price: number) => void;
  /**
   * Fired when the user activates a price line's close button. Passing this
   * handler is what makes the button render at all; individual lines opt out with
   * `closable: false`.
   */
  onPriceLineClose?: (id: string) => void;
  /**
   * Pixels the crosshair dot / horizontal line sit *above* the touch point so
   * they aren't hidden under the thumb. The vertical line stays centered on the
   * touch x. Default 40.
   *
   * @deprecated Use `crosshair.offset`. Still honored when that is unset.
   */
  crosshairOffset?: number;
  /**
   * Which crosshair the user gets, and how it looks. Pass a mode
   * (`crosshair="simple"`) or a {@link CrosshairConfig}. Defaults to
   * `'advanced'`, today's crosshair. See {@link CrosshairMode}.
   */
  crosshair?: CrosshairMode | CrosshairConfig;
  /**
   * Controlled external crosshair, in data space (epoch ms + price). When
   * non-null the chart shows a crosshair there — typically synced from another
   * chart's `onCrosshair` — *without* emitting its own `onCrosshair`, so two
   * charts can drive each other without a feedback loop. A local hover/press on
   * this chart takes precedence; on release the override is restored. Set null
   * to clear. Best when the synced charts share a comparable price scale (the
   * horizontal line clamps to the pane edge when the price is off-scale).
   */
  crosshairOverride?: { timeMs: number; price: number } | null;
  /**
   * Interaction mode. Default `'pan'`. Set to `'draw'` (with a `tool`) to let
   * the user place drawing points; panning/zooming are suppressed while drawing.
   * On React Native a one-finger drag moves a placement cursor instead (a pinch
   * still zooms), and each tap places a point at the cursor.
   */
  mode?: ChartMode;
  /** Active drawing tool while in `draw` mode. Default `null` (draws nothing). */
  tool?: DrawTool;
  /**
   * Default appearance for drawings the user creates (live draft + the object
   * handed to `onDrawingComplete`). Paste copies the source drawing's style
   * instead of this. Omitted fields keep the library defaults.
   */
  drawingStyle?: DefaultDrawingStyle;
  /**
   * Committed drawings to render, anchored to data so they track the candles on
   * pan/zoom. This is a controlled prop: append the value the chart hands you in
   * `onDrawingComplete` to persist it.
   *
   * Ignored when `drawingStore` is set (the chart then owns the array itself).
   */
  drawings?: Drawing[];
  /**
   * Opt into **managed** drawing persistence: the chart owns the drawings array
   * internally and loads/saves it through this adapter, keyed by `seriesKey`.
   * When set, `drawings` and the `onDrawing*` callbacks are ignored. Web only.
   * Requires `seriesKey` — without one, drawings work in-session but aren't saved.
   */
  drawingStore?: DrawingStore;
  /** Fired with the finished drawing when the user completes one. */
  onDrawingComplete?: (drawing: Drawing) => void;
  /**
   * Fired after the user reshapes a selected drawing by a handle or moves it by
   * its body. The payload is the same drawing (same `id`) with updated
   * `points`; apply it to your controlled `drawings` state (replace by id).
   */
  onDrawingChange?: (drawing: Drawing) => void;
  /**
   * Fired when the user deletes the selected line (Backspace/Delete). Remove the
   * drawing with this `id` from your controlled `drawings` state. Web only.
   */
  onDrawingDelete?: (id: string) => void;
  /**
   * Fired when the selected drawing changes, and again whenever its position on
   * screen moves — panning, zooming, resizing, or dragging the shape itself.
   * `null` on deselect.
   *
   * Anchor a floating toolbar to `selection.rect` and it will stay attached to
   * the drawing: the rect is recomputed from live chart state once per painted
   * frame, so it tracks 1:1 rather than settling after the gesture. Works in
   * both controlled and managed mode. On React Native the rect updates as
   * gestures move the drawing or the viewport, rather than every painted frame.
   */
  onSelectionChange?: (selection: DrawingSelection | null) => void;
  /**
   * Fired with the on-screen layout of every position drawing whenever it
   * changes — on pan, zoom, resize, and live while the user drags or reshapes
   * a position. Use it to render the position's labels (TP/SL, open P&L,
   * risk/reward) over the chart. An empty array when there are none. Web only.
   */
  onPositionLayout?: (positions: PositionLayout[]) => void;
  /**
   * Fired when the chart wants the mode changed — e.g. it requests `'pan'` after
   * the user clicks away from a just-drawn line. Since `mode` is controlled, the
   * host should apply the requested mode.
   */
  onModeChange?: (mode: ChartMode) => void;
  /**
   * Max drawing undo depth in managed mode (one step = one committed drawing
   * action). Oldest steps are evicted beyond this. Default 100. History is
   * in-memory and per-`seriesKey`: it resets on market switch and is never
   * persisted — only the drawings themselves are saved. Web only.
   */
  historyLimit?: number;
  /**
   * Fired when drawing undo/redo availability changes in managed mode — bind
   * toolbar undo/redo buttons' enabled-state to it. (In controlled mode you own
   * the history, so track availability yourself.) Web only.
   */
  onHistoryChange?: (state: UndoRedoState) => void;
  /**
   * Receives programmatic `undo`/`redo`/`clearHistory`/`restyle` controls in
   * managed mode (e.g. `useRef<DrawingControls | null>(null)` passed here, then
   * `historyRef.current?.undo()` from a toolbar button). Set to `null` while
   * unmounted or when no `drawingStore` is present. Web only.
   */
  historyRef?: { current: DrawingControls | null };
  /**
   * Fired when the user presses the undo shortcut (⌘Z / Ctrl+Z) in controlled
   * mode — apply the undo to your own drawings state. Ignored when
   * `drawingStore` is set (managed mode undoes internally). Web only.
   */
  onUndo?: () => void;
  /**
   * Fired when the user presses the redo shortcut (⇧⌘Z / Ctrl+Shift+Z /
   * Ctrl+Y) in controlled mode — apply the redo to your own drawings state.
   * Ignored when `drawingStore` is set. Web only.
   */
  onRedo?: () => void;
  onCrosshair?: (e: CrosshairEvent) => void;
  /**
   * The visible time window (Unix epoch ms) after the user pans or zooms. Fires
   * once the gesture settles — on release, or after a short pause in wheel
   * input — and only when the window actually changed, so it's cheap to feed
   * straight back into a controlled `visibleRange`. With a controlled range,
   * it also fires when a timeframe switch re-anchors the window (on the web),
   * since the range you hold is in the old interval's milliseconds: feed it
   * back and candles keep their width across the switch. On React Native it
   * is currently a change ping that reports `(0, 0)`.
   */
  onViewportChange?: (startMs: number, endMs: number) => void;
  /**
   * Receives the chart's programmatic controls (e.g.
   * `useRef<ChartControls | null>(null)` passed here, then
   * `chartRef.current?.scrollToLatest()` from a button). Set once the chart is
   * ready and back to `null` on unmount.
   */
  chartRef?: { current: ChartControls | null };
  /**
   * Fired when the user scrolls far enough back into history that a "back to
   * latest" button makes sense (`true`), and again when the view returns
   * (`false`). Only fires on a change, and the chart starts out at `false`.
   * Updates during the gesture, not just when it settles. The chart draws no
   * button itself — render your own and call `chartRef.current?.scrollToLatest()`.
   */
  onAwayFromLatestChange?: (away: boolean) => void;
  /**
   * How many bars the right edge of the view has to sit behind the newest bar
   * before `onAwayFromLatestChange` reports `true`. Default 1: the newest bar is
   * fully off screen.
   */
  awayFromLatestBars?: number;
};

// The indicator plugin contract. An indicator is plain TypeScript: it computes
// from the candles, then describes what to draw as a *scene* of primitives in
// data coordinates (one value per candle, or times and prices). The chart
// stores the scene natively and handles pan, zoom, autoscale, clipping, the
// interval morph and the crosshair readout itself, so no JavaScript runs per
// frame. Scenes are rebuilt only when the candles, the theme or the
// indicator's `key` change.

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

// The layer + pane wire format: what the indicator host hands a chart handle
// (core-wasm on the web, JSI on React Native). A field-for-field mirror of the
// C structs in packages/core/include/vroom/vroom_chart.h's Layers section, in
// camelCase with colors packed as 0xAARRGGBB and the enums as their numbers.
// Internal — consumers write an IndicatorScene and the host translates.

/** Mirrors `VroomPane`. `scaleMode` is a `VroomPaneScaleMode`. */
export type PaneWire = {
  id: string;
  scaleMode: number;
  min: number;
  max: number;
  pad: number;
  decimals: number;
  caption: string;
  peakLabel: boolean;
};

/**
 * Mirrors `VroomPrimitive`. `kind` is a `VroomPrimitiveKind`, `flags` a
 * `VroomPrimitiveFlags` mask. Fields a kind doesn't read may be omitted.
 */
export type PrimitiveWire = {
  kind: number;
  values?: Float64Array;
  values2?: Float64Array;
  breaks?: Uint8Array;
  shiftSlots?: number;
  color?: number;
  color2?: number;
  color3?: number;
  color4?: number;
  width?: number;
  opacity?: number;
  lineStyle?: number;
  level?: number;
  level2?: number;
  flags?: number;
  t0?: number;
  t1?: number;
  t2?: number;
  y0?: number;
  y1?: number;
  fontSize?: number;
  text?: string;
};

/** Mirrors `VroomLayer`. `slot` is a `VroomLayerSlot`; no `pane` = the price pane. */
export type LayerWire = {
  id: string;
  pane?: string;
  slot: number;
  futureSlots: number;
  primitives: PrimitiveWire[];
};

/** The layer calls every chart handle implements. */
export type LayerTarget = {
  setPanes(panes: PaneWire[]): void;
  setLayer(layer: LayerWire): void;
  removeLayer(id: string): void;
  clearLayers(): void;
};
