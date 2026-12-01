// Owns one VroomChartHandle bound to a <canvas>: loads the core, measures the
// container (ResizeObserver), pushes data/size/theme/indicators on change, and
// drives a rAF-batched present() loop. The web analogue of
// packages/react-native/src/useChartCore.ts — but it paints the canvas via
// handle.present() instead of producing an SkPicture.

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  loadVroom,
  packCandles,
  applyTheme,
  parseColor,
  FloatKey,
  type LoadVroomOptions,
  type OverlaySpec,
  type BollingerSpec,
  type IchimokuSpec,
  type FairValueGapsSpec,
  type MACDSpec,
  type ATRSpec,
  type RSISpec,
  type VWAPSpec,
  type VolumeSpec,
  type DrawingSpec,
  type LiquiditySpec,
  type PriceLinesSpec,
  type FootprintsSpec,
  type CrosshairButtonSpec,
  type CrosshairStyleSpec,
  type VroomChartHandle,
  PRICE_LINE_AXIS_LABEL,
  PRICE_LINE_CLOSABLE,
  PRICE_LINE_DRAGGABLE,
  PRICE_LINE_EXTEND_LEFT,
  FOOTPRINT_BUY,
  FOOTPRINT_SELL,
} from '@vroomchart/core-wasm';
import type {
  CrosshairButtonConfig,
  CrosshairConfig,
  CrosshairLineStyle,
  CrosshairMode,
  CrosshairTimeFormat,
  Drawing,
  IntervalTransition,
  ScrollToLatestOptions,
  StreamTransition,
  TransitionEasing,
  VisibleRange,
  VroomChartCoreProps,
} from '@vroomchart/types';
import {
  barsBehindLatest,
  classifyStream,
  classifyTransition,
  inferStepMs,
  isPinnedToLatest,
  latestWindow,
  scrollStartWindow,
  timeframeWindow,
  type DataTransition,
} from './dataTransitions';
import { ease, easingIndex } from './easing';
import { isValidDrawing } from './drawingStorage';

// The drawings dependency key, stringified once per array: a controlled host
// hands over a new array only when the drawings change, so streaming re-renders
// don't re-serialize every pencil stroke.
const drawingsKeys = new WeakMap<readonly Drawing[], string>();
function drawingsKeyOf(drawings: readonly Drawing[] | undefined): string {
  if (!drawings) return '';
  let key = drawingsKeys.get(drawings);
  if (key === undefined) {
    key = JSON.stringify(drawings);
    drawingsKeys.set(drawings, key);
  }
  return key;
}

function prefersReducedMotion(): boolean {
  return !!(
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

// Mirrors vroom::ma::Source order (packages/core/src/ma.h).
const MA_SOURCES = ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4'] as const;

// Mirrors vroom::atr::Smoothing order (packages/core/src/atr.h).
const ATR_SMOOTHINGS = ['rma', 'sma', 'ema'] as const;

// An unset style color marshals as the core's transparent inherit sentinel.
const inheritColor = (v: string | number | undefined): number =>
  (v != null ? parseColor(v) : null) ?? 0;

function overlayToNumeric(
  o: NonNullable<VroomChartCoreProps['movingAverages']>[number],
): OverlaySpec {
  const srcIdx = o.source ? MA_SOURCES.indexOf(o.source) : 0;
  return {
    kind: o.maType === 'ema' ? 1 : 0,
    period: o.period,
    source: srcIdx < 0 ? 0 : srcIdx,
    color: (o.color != null ? parseColor(o.color) : null) ?? 0xff2962ff,
    width: o.width ?? 1.5,
  };
}

function rsiToSpec(cfg: VroomChartCoreProps['rsi']): RSISpec {
  return {
    enabled: cfg?.enabled ?? false,
    period: cfg?.period ?? 14,
    upperBand: cfg?.upperBand ?? 70,
    lowerBand: cfg?.lowerBand ?? 30,
    maPeriod: cfg?.maPeriod ?? 14,
    maKind: cfg?.maType === 'ema' ? 1 : 0,
    maVisible: cfg?.maVisible ?? true,
    lineColor: inheritColor(cfg?.lineColor),
    lineWidth: cfg?.lineWidth ?? -1,
    lineVisible: cfg?.lineVisible ?? true,
    maColor: inheritColor(cfg?.maColor),
    maWidth: cfg?.maWidth ?? -1,
    bandColor: inheritColor(cfg?.bandColor),
    bandsVisible: cfg?.bandsVisible ?? true,
    extremeFill: cfg?.extremeFill ?? true,
  };
}

function vwapToSpec(cfg: VroomChartCoreProps['vwap']): VWAPSpec {
  return {
    enabled: cfg?.enabled ?? false,
    resetOffsetMin: cfg?.resetMinutes ?? 0,
    color: inheritColor(cfg?.color),
    width: cfg?.width ?? -1,
  };
}

// Bollinger defaults: blue bands / orange basis, matching the repo palette.
const DEFAULT_BB_BAND_COLOR = 0xff2962ff;
const DEFAULT_BB_BASIS_COLOR = 0xffff6d00;

function bollingerToSpec(
  cfg: VroomChartCoreProps['bollingerBands'],
): BollingerSpec {
  const srcIdx = cfg?.source ? MA_SOURCES.indexOf(cfg.source) : 0;
  return {
    enabled: cfg?.enabled ?? false,
    period: cfg?.period ?? 20,
    mult: cfg?.stdDev ?? 2,
    source: srcIdx < 0 ? 0 : srcIdx,
    basisKind: cfg?.maType === 'ema' ? 1 : 0,
    upperColor:
      (cfg?.upperColor != null ? parseColor(cfg.upperColor) : null) ?? DEFAULT_BB_BAND_COLOR,
    upperWidth: cfg?.upperWidth ?? 1,
    middleColor:
      (cfg?.middleColor != null ? parseColor(cfg.middleColor) : null) ?? DEFAULT_BB_BASIS_COLOR,
    middleWidth: cfg?.middleWidth ?? 1,
    lowerColor:
      (cfg?.lowerColor != null ? parseColor(cfg.lowerColor) : null) ?? DEFAULT_BB_BAND_COLOR,
    lowerWidth: cfg?.lowerWidth ?? 1,
    fillEnabled: cfg?.fillVisible ?? true,
    fillOpacity: cfg?.fillOpacity ?? 0.1,
  };
}

// Ichimoku defaults. Green and red do double duty: they color span A and kijun,
// and tint the cloud for whichever span is on top.
const DEFAULT_ICH_GREEN = 0xff26a69a;
const DEFAULT_ICH_RED = 0xffef5350;
const DEFAULT_ICH_BLUE = 0xff2962ff;
const DEFAULT_ICH_ORANGE = 0xffff6d00;
const DEFAULT_ICH_TEAL = 0xff00bcd4;

function ichimokuToSpec(cfg: VroomChartCoreProps['ichimoku']): IchimokuSpec {
  const color = (v: string | number | undefined, fallback: number) =>
    (v != null ? parseColor(v) : null) ?? fallback;
  return {
    enabled: cfg?.enabled ?? false,
    tenkanPeriod: cfg?.tenkanPeriod ?? 9,
    kijunPeriod: cfg?.kijunPeriod ?? 26,
    senkouBPeriod: cfg?.senkouBPeriod ?? 52,
    displacement: cfg?.displacement ?? 26,
    tenkanColor: color(cfg?.tenkanColor, DEFAULT_ICH_BLUE),
    tenkanWidth: cfg?.tenkanWidth ?? 1,
    tenkanEnabled: cfg?.tenkanVisible ?? true,
    kijunColor: color(cfg?.kijunColor, DEFAULT_ICH_RED),
    kijunWidth: cfg?.kijunWidth ?? 1,
    kijunEnabled: cfg?.kijunVisible ?? true,
    senkouAColor: color(cfg?.senkouAColor, DEFAULT_ICH_GREEN),
    senkouAWidth: cfg?.senkouAWidth ?? 1,
    senkouAEnabled: cfg?.senkouAVisible ?? true,
    senkouBColor: color(cfg?.senkouBColor, DEFAULT_ICH_ORANGE),
    senkouBWidth: cfg?.senkouBWidth ?? 1,
    senkouBEnabled: cfg?.senkouBVisible ?? true,
    chikouColor: color(cfg?.chikouColor, DEFAULT_ICH_TEAL),
    chikouWidth: cfg?.chikouWidth ?? 1,
    chikouEnabled: cfg?.chikouVisible ?? true,
    cloudEnabled: cfg?.cloudVisible ?? true,
    bullishCloudColor: color(cfg?.bullishCloudColor, DEFAULT_ICH_GREEN),
    bearishCloudColor: color(cfg?.bearishCloudColor, DEFAULT_ICH_RED),
    cloudOpacity: cfg?.cloudOpacity ?? 0.15,
  };
}

// Fair Value Gap defaults. The border colors fall back to the fill color, so a
// config that only restyles the fill keeps its outline in the same hue.
const DEFAULT_FVG_GREEN = 0xff26a69a;
const DEFAULT_FVG_RED = 0xffef5350;
const FVG_FILL_TYPES = ['close', 'wick'] as const;
const FVG_BORDER_STYLES = ['solid', 'dotted', 'dashed'] as const;

function fvgToSpec(
  cfg: VroomChartCoreProps['fairValueGaps'],
): FairValueGapsSpec {
  const color = (v: string | number | undefined, fallback: number) =>
    (v != null ? parseColor(v) : null) ?? fallback;
  const bullish = color(cfg?.bullishColor, DEFAULT_FVG_GREEN);
  const bearish = color(cfg?.bearishColor, DEFAULT_FVG_RED);
  return {
    enabled: cfg?.enabled ?? false,
    maxBarsBack: cfg?.maxBarsBack ?? 300,
    waitForClose: cfg?.waitForClose ?? false,
    fillType: Math.max(0, FVG_FILL_TYPES.indexOf(cfg?.fillType ?? 'close')),
    deleteAfterFill: cfg?.deleteAfterFill ?? true,
    extendBoxes: cfg?.extendBoxes ?? false,
    boxLength: cfg?.boxLength ?? 20,
    bullishColor: bullish,
    bearishColor: bearish,
    opacity: cfg?.opacity ?? 0.15,
    borderEnabled: cfg?.borderVisible ?? true,
    borderStyle: Math.max(
      0,
      FVG_BORDER_STYLES.indexOf(cfg?.borderStyle ?? 'solid'),
    ),
    borderWidth: cfg?.borderWidth ?? 1,
    bullishBorderColor: color(cfg?.bullishBorderColor, bullish),
    bearishBorderColor: color(cfg?.bearishBorderColor, bearish),
    labelsEnabled: cfg?.showLabels ?? true,
    label: cfg?.label ?? 'FVG',
    labelDistance: cfg?.labelDistance ?? 10,
    // Alpha 0 is the core's "inherit the border color" sentinel.
    labelColor: color(cfg?.labelColor, 0),
    labelFontSize: cfg?.labelFontSize ?? 0,
    showInverse: cfg?.showInverse ?? false,
    inverseBullishColor: color(cfg?.inverseBullishColor, bullish),
    inverseBearishColor: color(cfg?.inverseBearishColor, bearish),
    inverseLabel: cfg?.inverseLabel ?? 'iFVG',
  };
}

function macdToSpec(cfg: VroomChartCoreProps['macd']): MACDSpec {
  const srcIdx = cfg?.source ? MA_SOURCES.indexOf(cfg.source) : 0;
  return {
    enabled: cfg?.enabled ?? false,
    fast: cfg?.fast ?? 12,
    slow: cfg?.slow ?? 26,
    signal: cfg?.signal ?? 9,
    source: srcIdx < 0 ? 0 : srcIdx,
    maKind: cfg?.maType === 'sma' ? 0 : 1,
    signalMaKind: cfg?.signalMaType === 'sma' ? 0 : 1,
    lineColor: inheritColor(cfg?.lineColor),
    lineWidth: cfg?.lineWidth ?? -1,
    lineVisible: cfg?.lineVisible ?? true,
    signalColor: inheritColor(cfg?.signalColor),
    signalWidth: cfg?.signalWidth ?? -1,
    signalVisible: cfg?.signalVisible ?? true,
    histVisible: cfg?.histogramVisible ?? true,
    histUpColor: inheritColor(cfg?.histogramUpColor),
    histUpFadingColor: inheritColor(cfg?.histogramUpFadingColor),
    histDownColor: inheritColor(cfg?.histogramDownColor),
    histDownFadingColor: inheritColor(cfg?.histogramDownFadingColor),
    zeroColor: inheritColor(cfg?.zeroLineColor),
    zeroVisible: cfg?.zeroLineVisible ?? true,
  };
}

function atrToSpec(cfg: VroomChartCoreProps['atr']): ATRSpec {
  return {
    enabled: cfg?.enabled ?? false,
    period: cfg?.period ?? 14,
    smoothing: Math.max(0, ATR_SMOOTHINGS.indexOf(cfg?.smoothing ?? 'rma')),
    lineColor: inheritColor(cfg?.lineColor),
    lineWidth: cfg?.lineWidth ?? -1,
  };
}

// Unset style fields go down as the core's inherit sentinels (negative float,
// transparent color) rather than as literal defaults, so the theme keys stay in
// charge of anything the consumer didn't set.
function volumeToSpec(cfg: VroomChartCoreProps['volume']): VolumeSpec {
  return {
    enabled: cfg?.enabled ?? true,
    heightFrac: cfg?.height ?? -1,
    opacity: cfg?.opacity ?? -1,
    radiusPx: cfg?.radius ?? -1,
    upColor: (cfg?.upColor != null ? parseColor(cfg.upColor) : null) ?? 0,
    downColor: (cfg?.downColor != null ? parseColor(cfg.downColor) : null) ?? 0,
  };
}

function drawingToSpec(
  d: NonNullable<VroomChartCoreProps['drawings']>[number],
): DrawingSpec {
  // a/b are the first and last anchor — the two endpoints of a line, the two
  // opposite corners of a box, or the ends of a pencil stroke or path (whose
  // full point list rides along in `points`).
  const first = d.points[0];
  const last = d.points[d.points.length - 1];
  const multiPoint = d.type === 'pencil' || d.type === 'path';
  return {
    aTime: first.timeMs,
    aPrice: first.price,
    bTime: last.timeMs,
    bPrice: last.price,
    color: (d.color != null ? parseColor(d.color) : null) ?? 0xff2962ff,
    width: d.width ?? 2,
    kind: d.type === 'box' ? 1 : d.type === 'pencil' ? 2 : d.type === 'path' ? 3 : 0,
    // 0 is the core's "unset" sentinel: a box with no fill keeps its default
    // tint rather than turning transparent.
    fill: (d.type === 'box' && d.fill != null ? parseColor(d.fill) : null) ?? 0,
    locked: d.locked ?? false,
    ...(multiPoint
      ? { points: d.points.map((p) => ({ timeMs: p.timeMs, price: p.price })) }
      : {}),
  };
}

// Default buy/sell colors (teal-green / red), matching the accent palette.
const DEFAULT_BUY_COLOR = 0xff26a69a;
const DEFAULT_SELL_COLOR = 0xffef5350;

function liquidityToSpec(
  cfg: NonNullable<VroomChartCoreProps['liquidity']>,
): LiquiditySpec {
  return {
    bands: cfg.bands.map((b) => ({
      minPrice: b.minPrice,
      maxPrice: b.maxPrice,
      side: b.side === 'sell' ? 1 : 0,
      volume: b.volume,
    })),
    buyColor: (cfg.buyColor != null ? parseColor(cfg.buyColor) : null) ?? DEFAULT_BUY_COLOR,
    sellColor:
      (cfg.sellColor != null ? parseColor(cfg.sellColor) : null) ?? DEFAULT_SELL_COLOR,
    maxVolume: cfg.maxVolume ?? 0,
    minOpacity: cfg.minOpacity ?? 0.05,
    maxOpacity: cfg.maxOpacity ?? 0.8,
    widthPx: cfg.widthPx ?? 300,
    widthFrac: cfg.widthFrac ?? 0.25,
  };
}

// Cleared overlay: an empty band set (style values are irrelevant when there are
// no bands, but the spec shape requires them).
const EMPTY_LIQUIDITY: LiquiditySpec = {
  bands: [],
  buyColor: DEFAULT_BUY_COLOR,
  sellColor: DEFAULT_SELL_COLOR,
  maxVolume: 0,
  minOpacity: 0.05,
  maxOpacity: 0.8,
  widthPx: 300,
  widthFrac: 0.25,
};

// Price-line defaults: a soft red dotted rule with a dark translucent label,
// close in weight to the current-price indicator it sits beside.
const DEFAULT_PRICE_LINE_COLOR = 0xffef5350;
const DEFAULT_PRICE_LINE_BODY_BG = 0xd91c2128;
const DEFAULT_PRICE_LINE_HOVER_BOOST = 1.25;

const LINE_STYLES = { solid: 0, dotted: 1, dashed: 2 } as const;

function priceLinesToSpec(
  lines: NonNullable<VroomChartCoreProps['priceLines']>,
  style: VroomChartCoreProps['priceLinesStyle'],
  // Whether a close handler exists. The button is callback-gated: with nothing
  // for it to do, it isn't drawn at all.
  hasCloseHandler: boolean,
): PriceLinesSpec {
  return {
    lines: lines.map((l) => ({
      price: l.price,
      color: (l.color != null ? parseColor(l.color) : null) ?? DEFAULT_PRICE_LINE_COLOR,
      width: l.width ?? 1,
      lineStyle: LINE_STYLES[l.lineStyle ?? 'dotted'],
      text: l.text ?? '',
      quantity: l.quantity ?? '',
      flags:
        (l.draggable ? PRICE_LINE_DRAGGABLE : 0) |
        (hasCloseHandler && l.closable !== false ? PRICE_LINE_CLOSABLE : 0) |
        (l.axisLabel !== false ? PRICE_LINE_AXIS_LABEL : 0) |
        (l.extendLeft !== false ? PRICE_LINE_EXTEND_LEFT : 0),
      badgeText: (l.badgeTextColor != null ? parseColor(l.badgeTextColor) : null) ?? 0,
    })),
    bodyBg:
      (style?.bodyBackground != null ? parseColor(style.bodyBackground) : null) ??
      DEFAULT_PRICE_LINE_BODY_BG,
    fontSizePx: style?.fontSize ?? 0,
    lineLengthFrac: style?.inset ?? 0,
    align: style?.align === 'left' ? 0 : style?.align === 'center' ? 1 : 2,
    hoverBoost: style?.hoverBoost ?? DEFAULT_PRICE_LINE_HOVER_BOOST,
    // Negative asks the core for the built-in 6px radius. 0 is square.
    cornerRadiusPx: style?.cornerRadius ?? -1,
  };
}

// Cleared overlay: no lines (the style values are irrelevant, but the spec shape
// requires them).
const EMPTY_PRICE_LINES: PriceLinesSpec = {
  lines: [],
  bodyBg: DEFAULT_PRICE_LINE_BODY_BG,
  fontSizePx: 0,
  lineLengthFrac: 0,
  align: 2,
  hoverBoost: DEFAULT_PRICE_LINE_HOVER_BOOST,
  cornerRadiusPx: -1,
};

// Footprints share the price lines' hover weight so the two widgets light up
// alike. Zeroed geometry defers to the core's own defaults.
const DEFAULT_FOOTPRINT_HOVER_BOOST = 1.25;

// A time no real series can contain (~273,000 BCE), still comfortably inside
// int64. Parks a malformed footprint where the core will never bucket it.
const UNBUCKETABLE_MS = -8.64e15;

function footprintsToSpec(
  prints: NonNullable<VroomChartCoreProps['footprints']>,
  style: VroomChartCoreProps['footprintsStyle'],
): FootprintsSpec {
  return {
    // Index alignment is load-bearing: the core reports hits as indices into this
    // array and the gesture layer maps them straight back to the consumer's
    // `footprints`. So a non-finite time — which can't be bucketed and would
    // reach WASM as a garbage int64 — is neutralized *in place* rather than
    // filtered out, which would shift every index after it onto the wrong trade.
    prints: prints.map((f) => ({
      timeMs: Number.isFinite(f.timeMs) ? f.timeMs : UNBUCKETABLE_MS,
      side: f.side === 'sell' ? FOOTPRINT_SELL : FOOTPRINT_BUY,
    })),
    radiusPx: style?.radius ?? 0,
    gapPx: style?.gap ?? 0,
    marginPx: style?.margin ?? 0,
    hoverBoost: style?.hoverBoost ?? DEFAULT_FOOTPRINT_HOVER_BOOST,
  };
}

const EMPTY_FOOTPRINTS: FootprintsSpec = {
  prints: [],
  radiusPx: 0,
  gapPx: 0,
  marginPx: 0,
  hoverBoost: DEFAULT_FOOTPRINT_HOVER_BOOST,
};

// Unset fields go down as the core's sentinels so it owns the defaults.
function crosshairButtonToSpec(
  cfg: VroomChartCoreProps['crosshairButton'],
): CrosshairButtonSpec {
  return {
    enabled: cfg?.enabled ?? false,
    cornerRadiusPx: cfg?.cornerRadius ?? -1,
    hoverBoost: cfg?.hoverBoost ?? 0,
  };
}

const CROSSHAIR_MODES: readonly CrosshairMode[] = ['advanced', 'simple', 'none'];
const CROSSHAIR_LINE_STYLES: readonly CrosshairLineStyle[] = ['dashed', 'dotted', 'solid'];
const CROSSHAIR_TIME_FORMATS: readonly CrosshairTimeFormat[] = ['datetime', 'time', 'date'];

export type ResolvedCrosshair = {
  mode: CrosshairMode;
  spec: CrosshairStyleSpec;
  /** Touch lift px. */
  offset: number;
  /** The plus button, only ever set in advanced mode. */
  button: CrosshairButtonConfig | undefined;
};

/**
 * Folds the `crosshair` prop (mode string or config) over the deprecated
 * `crosshairOffset` / `crosshairButton` props. Unset style fields go down as the
 * core's sentinels so it owns the per-mode defaults.
 */
export function resolveCrosshair(
  prop: VroomChartCoreProps['crosshair'],
  legacyOffset: number | undefined,
  legacyButton: CrosshairButtonConfig | undefined,
): ResolvedCrosshair {
  const cfg: CrosshairConfig = typeof prop === 'string' ? { mode: prop } : prop ?? {};
  const mode = cfg.mode ?? 'advanced';
  return {
    mode,
    spec: {
      mode: CROSSHAIR_MODES.indexOf(mode),
      lineStyle: cfg.lineStyle ? CROSSHAIR_LINE_STYLES.indexOf(cfg.lineStyle) : -1,
      lineWidthPx: cfg.lineWidth ?? 0,
      timeFormat: cfg.timeFormat ? CROSSHAIR_TIME_FORMATS.indexOf(cfg.timeFormat) : -1,
      hour12: cfg.hour12 === true,
      simpleHeight: cfg.simple?.height ?? -1,
      dimAhead: cfg.simple?.dimAhead !== false,
      dimOpacity: cfg.simple?.dimOpacity ?? -1,
      badgeColor: (cfg.badgeColor != null ? parseColor(cfg.badgeColor) : null) ?? 0,
      badgeText: (cfg.badgeTextColor != null ? parseColor(cfg.badgeTextColor) : null) ?? 0,
    },
    offset: cfg.offset ?? legacyOffset ?? 40,
    button: mode === 'advanced' ? cfg.button ?? legacyButton : undefined,
  };
}

export type UseChartCore = {
  containerRef: React.RefObject<HTMLDivElement | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  handleRef: React.RefObject<VroomChartHandle | null>;
  /** Schedules a rAF-batched repaint (and keeps ticking while animating). */
  scheduleRender: () => void;
  /**
   * Called right after each paint. Assign to observe the geometry the core just
   * drew, whatever caused it to change.
   */
  afterPresentRef: React.RefObject<(() => void) | null>;
  /**
   * Called right after the committed drawings are pushed to the core, with the
   * list that was pushed (core index order). Assign to restate an edit in
   * progress, which that push would otherwise wipe.
   */
  resyncEditRef: React.RefObject<((list: Drawing[]) => void) | null>;
  /**
   * Backs `chartRef`'s `dismissFootprint`. Assigned by the gesture layer, which
   * owns the hovered badge.
   */
  dismissFootprintRef: React.RefObject<(() => void) | null>;
  /** Measured CSS size of the container (0 until first layout). */
  size: { width: number; height: number };
};

export function useChartCore(
  props: VroomChartCoreProps,
  loadOpts?: LoadVroomOptions,
): UseChartCore {
  const {
    candles,
    loading,
    seriesKey,
    width: widthProp,
    height: heightProp,
    visibleRange,
    defaultCandleWidth,
    chartType,
    priceScaleMode,
    autoscaleY,
    transitionMs,
    transitionEasing,
    intervalTransition,
    streamTransition,
    streamTransitionMs,
    reduceMotion,
    theme,
    rsi,
    macd,
    atr,
    movingAverages,
    vwap,
    bollingerBands,
    ichimoku,
    fairValueGaps,
    volume,
    drawings,
    liquidity,
    priceLines,
    priceLinesStyle,
    onPriceLineClose,
    footprints,
    footprintsStyle,
    crosshairButton,
  } = props;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const handleRef = useRef<VroomChartHandle | null>(null);
  // What the core currently holds, for classifying the next data change.
  // Keyed by handle so a recreated core is treated as a fresh initial load.
  const prevDataRef = useRef<{
    handle: VroomChartHandle;
    candles: VroomChartCoreProps['candles'];
    seriesKey?: string;
    // Set while the loading line has replaced these candles in the core: the
    // view they were framed in, kept so the series that lands next can be
    // re-anchored from it rather than inheriting a window in another
    // interval's units.
    beforeLoading?: { window: VisibleRange; envelope: { low: number; high: number } | null };
  } | null>(null);
  // The controlled visibleRange last pushed to the core, to tell a host moving
  // the range apart from one leaving it where it was.
  const appliedRangeRef = useRef<VisibleRange | null>(null);
  const onViewportChangeRef = useRef(props.onViewportChange);
  onViewportChangeRef.current = props.onViewportChange;
  const rafRef = useRef<number | null>(null);
  const intervalMorphRafRef = useRef<number | null>(null);
  const streamRafRef = useRef<number | null>(null);
  // Where an in-flight stream shift is headed, so cancelling it can land there
  // rather than stranding the view mid-slide.
  const streamWindowRef = useRef<VisibleRange | null>(null);
  // Whether that loop is the one driving the morph scalar, so settling it never
  // cuts short a timeframe switch that happens to overlap.
  const streamMorphRef = useRef(false);
  // Volume-bar collapse: the last value handed to the core (null until the first
  // sync), so the data effect can restore it and a toggle mid-animation can
  // reverse from where it is. Declared up here because the data effect reads it.
  const volumeCollapseRef = useRef<number | null>(null);
  const [ready, setReady] = useState(false);
  const [measured, setMeasured] = useState({ width: 0, height: 0 });

  // Animation config in a ref, refreshed each render, so changing the duration
  // or easing doesn't re-run the data-push effect below (which would re-push
  // every candle).
  const animRef = useRef<{
    ms: number;
    easing: TransitionEasing | undefined;
    interval: IntervalTransition;
    stream: StreamTransition;
    streamMs: number;
  }>({
    ms: 300,
    easing: undefined,
    interval: 'transform',
    stream: 'none',
    streamMs: 150,
  });
  animRef.current = {
    ms: Math.max(0, transitionMs ?? 300),
    easing: transitionEasing,
    interval: intervalTransition === 'fade' ? 'fade' : 'transform',
    stream: streamTransition === 'transform' ? 'transform' : 'none',
    // Shorter than transitionMs by default: ticks can land faster than a 300ms
    // curve, and every one that does interrupts the last.
    streamMs: Math.max(0, streamTransitionMs ?? 150),
  };
  // The prop forces reduced motion on; otherwise the OS preference decides. In a
  // ref so the effects that read it at run time don't re-run when it flips.
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const reducedMotion = useCallback(
    () => reduceMotionRef.current === true || prefersReducedMotion(),
    [],
  );

  // Captured at mount: which core to load (stub vs Skia-WASM). Changing it after
  // mount has no effect — the core is created once and shared process-wide.
  const loadOptsRef = useRef(loadOpts);
  loadOptsRef.current = loadOpts;

  const width = widthProp ?? measured.width;
  const height = heightProp ?? measured.height;

  // Runs right after each paint. Every visual change — pan, zoom, resize, a
  // drag in flight, a selection — reaches the screen through this one rAF, so a
  // hook here sees them all without subscribing to each individually. Used by
  // the gesture layer to report the selection's on-screen rect (which is only
  // meaningful once the frame it belongs to has been laid out).
  const afterPresentRef = useRef<(() => void) | null>(null);
  const resyncEditRef = useRef<((list: Drawing[]) => void) | null>(null);
  const dismissFootprintRef = useRef<(() => void) | null>(null);

  // What scrollToLatest and the away check measure against, read at frame time.
  const latestRef = useRef({ candles, ichimoku, awayBars: props.awayFromLatestBars });
  latestRef.current = { candles, ichimoku, awayBars: props.awayFromLatestBars };
  const onAwayRef = useRef(props.onAwayFromLatestChange);
  onAwayRef.current = props.onAwayFromLatestChange;
  const awayRef = useRef(false);
  const scrollRafRef = useRef<number | null>(null);

  // The window scrollToLatest lands on, or null with too little data to place it.
  const latestTarget = useCallback((h: VroomChartHandle): VisibleRange | null => {
    const { candles: c, ichimoku: ich } = latestRef.current;
    const stepMs = inferStepMs(c);
    if (stepMs == null) return null;
    const displacement = ich?.enabled ? ich.displacement ?? 26 : 0;
    const futureMs = Math.max(0, displacement) * stepMs;
    return latestWindow(h.getVisibleRange(), c[c.length - 1].timeMs, stepMs, futureMs);
  }, []);

  // Runs after every paint that can have moved the window, and reports a flip.
  const checkAway = useCallback((h: VroomChartHandle) => {
    const { candles: c, awayBars } = latestRef.current;
    const stepMs = inferStepMs(c);
    const away =
      stepMs != null &&
      barsBehindLatest(h.getVisibleRange(), c[c.length - 1].timeMs, stepMs) >= (awayBars ?? 1);
    if (away === awayRef.current) return;
    awayRef.current = away;
    onAwayRef.current?.(away);
  }, []);

  const scheduleRender = useCallback(() => {
    if (rafRef.current != null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const h = handleRef.current;
      if (!h) return;
      h.present();
      afterPresentRef.current?.();
      checkAway(h);
      if (h.isAnimating()) scheduleRender();
    });
  }, [checkAway]);

  // Stop an in-flight interval morph and land the core on the new candles.
  const endIntervalMorph = useCallback(() => {
    if (intervalMorphRafRef.current != null) {
      cancelAnimationFrame(intervalMorphRafRef.current);
      intervalMorphRafRef.current = null;
    }
    handleRef.current?.setIntervalMorph(1);
  }, []);

  // Runs the interval morph clock. The core holds the pre-swap geometry (see
  // beginIntervalMorph) and reshapes each candle slot toward its new counterpart.
  const startIntervalMorph = useCallback((h: VroomChartHandle) => {
    const { ms, easing } = animRef.current;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      h.setIntervalMorph(p < 1 ? ease(easing, p) : 1);
      h.present();
      intervalMorphRafRef.current = p < 1 ? requestAnimationFrame(step) : null;
    };
    intervalMorphRafRef.current = requestAnimationFrame(step);
  }, []);

  // Hands the loading line over to the data that just landed: the line
  // resolves onto the closes while the candles grow out of it. The core runs
  // the reveal on its own clock, Liveline's, and reports it through
  // isAnimating, so the render loop carries it from here.
  const startLoadingHandoff = useCallback(
    (h: VroomChartHandle) => {
      h.beginLoadingMorph();
      h.beginLoadingReveal();
      scheduleRender();
    },
    [scheduleRender],
  );

  // Stops an in-flight stream animation and puts the chart somewhere coherent.
  //
  // A pending window shift always lands on its target: abandoned mid-slide it
  // would strand the view between two bars, half a candle off the grid.
  //
  // `keepMorph` is for a tick restarting on top of one already running —
  // beginStreamMorph blends out of the geometry currently on screen, so landing
  // that geometry first would throw away the very thing it resumes from.
  const settleStream = useCallback((keepMorph = false) => {
    if (streamRafRef.current != null) {
      cancelAnimationFrame(streamRafRef.current);
      streamRafRef.current = null;
    }
    const h = handleRef.current;
    const target = streamWindowRef.current;
    streamWindowRef.current = null;
    if (target) h?.setVisibleRange(target.startMs, target.endMs);
    if (streamMorphRef.current && !keepMorph) {
      streamMorphRef.current = false;
      h?.setIntervalMorph(1);
    }
  }, []);

  // Runs the clock for a live update. One loop drives both halves so they land
  // on the same frame.
  //
  // `window` is null for a plain tick; for an append it is where the view has to
  // end up. The slide is measured from wherever the window is *now*, so a shift
  // interrupting another continues from the current position instead of
  // snapping back to the start of the last one.
  const startStreamAnim = useCallback(
    (h: VroomChartHandle, morphing: boolean, window: VisibleRange | null) => {
      const { streamMs, easing } = animRef.current;
      let from = window ? h.getVisibleRange() : null;
      // What the previous frame left the window at. Anything else — a pan, a
      // pinch, a wheel — lands somewhere different, which is how the slide
      // notices it is no longer the only thing moving the view and gets out of
      // the way. Cheaper than teaching every gesture to cancel it, and it can't
      // miss one.
      let applied: VisibleRange | null = null;
      streamWindowRef.current = window;
      streamMorphRef.current = morphing;
      const start = performance.now();
      const step = (now: number) => {
        if (from && applied) {
          const now_w = h.getVisibleRange();
          if (now_w.startMs !== applied.startMs || now_w.endMs !== applied.endMs) {
            from = null;
            streamWindowRef.current = null;
          }
        }
        const p = Math.min(1, (now - start) / streamMs);
        const e = p < 1 ? ease(easing, p) : 1;
        if (morphing) h.setIntervalMorph(e);
        if (from && window) {
          applied = {
            startMs: Math.round(from.startMs + (window.startMs - from.startMs) * e),
            endMs: Math.round(from.endMs + (window.endMs - from.endMs) * e),
          };
          h.setVisibleRange(applied.startMs, applied.endMs);
        }
        h.present();
        checkAway(h);
        if (p < 1) {
          streamRafRef.current = requestAnimationFrame(step);
        } else {
          streamRafRef.current = null;
          streamWindowRef.current = null;
          streamMorphRef.current = false;
        }
      };
      streamRafRef.current = requestAnimationFrame(step);
    },
    [checkAway],
  );

  const cancelScroll = useCallback(() => {
    if (scrollRafRef.current != null) {
      cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = null;
    }
  }, []);

  // Glides the window to the newest candle. Like the stream slide, it gets out
  // of the way as soon as anything else moves the window, and it re-aims every
  // frame so a bar landing mid-glide doesn't leave it a slot short.
  const scrollToLatest = useCallback(
    (options?: ScrollToLatestOptions) => {
      const h = handleRef.current;
      if (!h) return;
      const target = latestTarget(h);
      if (!target) return;
      cancelScroll();
      settleStream();
      h.resetPriceScale();
      const durationMs = Math.max(0, options?.durationMs ?? 500);
      const land = () => {
        const w = h.getVisibleRange();
        onViewportChangeRef.current?.(w.startMs, w.endMs);
      };
      if (options?.animated === false || durationMs === 0 || reducedMotion()) {
        h.setVisibleRange(target.startMs, target.endMs);
        scheduleRender();
        land();
        return;
      }
      const easing = options?.easing ?? 'ease-out';
      const from = scrollStartWindow(h.getVisibleRange(), target);
      let applied: VisibleRange | null = null;
      const start = performance.now();
      const step = (now: number) => {
        if (applied) {
          const w = h.getVisibleRange();
          if (w.startMs !== applied.startMs || w.endMs !== applied.endMs) {
            scrollRafRef.current = null;
            return;
          }
        }
        const to = latestTarget(h) ?? target;
        const p = Math.min(1, (now - start) / durationMs);
        const e = p < 1 ? ease(easing, p) : 1;
        applied = {
          startMs: Math.round(from.startMs + (to.startMs - from.startMs) * e),
          endMs: Math.round(from.endMs + (to.endMs - from.endMs) * e),
        };
        h.setVisibleRange(applied.startMs, applied.endMs);
        h.present();
        afterPresentRef.current?.();
        checkAway(h);
        if (p < 1) {
          scrollRafRef.current = requestAnimationFrame(step);
        } else {
          scrollRafRef.current = null;
          // Hands anything the core is still easing (the autoscaleY refit,
          // label fades) back to the render loop.
          scheduleRender();
          land();
        }
      };
      scrollRafRef.current = requestAnimationFrame(step);
    },
    [latestTarget, cancelScroll, settleStream, reducedMotion, scheduleRender, checkAway],
  );

  const dismissFootprint = useCallback(() => dismissFootprintRef.current?.(), []);

  const chartRef = props.chartRef;
  useEffect(() => {
    if (!chartRef || !ready) return;
    chartRef.current = { scrollToLatest, dismissFootprint };
    return () => {
      chartRef.current = null;
    };
  }, [chartRef, ready, scrollToLatest, dismissFootprint]);

  // Create the handle once the canvas exists; destroy on unmount.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    loadVroom(loadOptsRef.current).then((mod) => {
      if (disposed) return;
      handleRef.current = mod.create(canvas);
      setReady(true);
    });
    return () => {
      disposed = true;
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
      if (intervalMorphRafRef.current != null) cancelAnimationFrame(intervalMorphRafRef.current);
      intervalMorphRafRef.current = null;
      if (streamRafRef.current != null) cancelAnimationFrame(streamRafRef.current);
      streamRafRef.current = null;
      if (scrollRafRef.current != null) cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = null;
      handleRef.current?.destroy();
      handleRef.current = null;
      setReady(false);
    };
  }, []);

  // Measure the container (unless both dims are pinned via props).
  useEffect(() => {
    const el = containerRef.current;
    if (!el || (widthProp != null && heightProp != null)) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (!r) return;
      const w = Math.round(r.width);
      const h = Math.round(r.height);
      setMeasured((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [widthProp, heightProp]);

  // Stable deps so inline object/array literals don't re-run every render.
  const themeKey = theme ? JSON.stringify(theme) : '';
  const rsiKey = rsi ? JSON.stringify(rsi) : '';
  const macdKey = macd ? JSON.stringify(macd) : '';
  const atrKey = atr ? JSON.stringify(atr) : '';
  const maKey = movingAverages ? JSON.stringify(movingAverages) : '';
  const vwapKey = vwap ? JSON.stringify(vwap) : '';
  const bollingerKey = bollingerBands ? JSON.stringify(bollingerBands) : '';
  const ichimokuKey = ichimoku ? JSON.stringify(ichimoku) : '';
  const fvgKey = fairValueGaps ? JSON.stringify(fairValueGaps) : '';
  const volumeKey = volume ? JSON.stringify(volume) : '';
  const drawingsKey = drawingsKeyOf(drawings);
  const liquidityKey = liquidity ? JSON.stringify(liquidity) : '';
  // Whether a close handler exists is part of the rendered output (it gates the
  // button), so it belongs in the key alongside the lines themselves.
  const priceLinesKey = priceLines
    ? JSON.stringify([priceLines, priceLinesStyle ?? null, onPriceLineClose != null])
    : '';
  const footprintsKey = footprints
    ? JSON.stringify([footprints, footprintsStyle ?? null])
    : '';
  const crosshair = resolveCrosshair(props.crosshair, props.crosshairOffset, crosshairButton);
  const crosshairButtonKey = crosshair.button ? JSON.stringify(crosshair.button) : '';
  const crosshairStyleKey = JSON.stringify(crosshair.spec);
  const explicit = visibleRange != null;
  const startMs = visibleRange?.startMs ?? 0;
  const endMs = visibleRange?.endMs ?? 0;

  // The core trusts `setLoading` outright, so the "and no data yet" half of the
  // condition is decided here. Both halves matter: without `loading` a chart
  // that legitimately has no bars would wave a placeholder forever, and without
  // the emptiness check a background refresh of a loaded series would blank the
  // chart the user is already reading.
  const showLoadingLine = loading === true && candles.length === 0;
  // Tracks whether the *core* is currently showing the line, which is what
  // decides if the next data push is a hand-off. Distinct from `showLoadingLine`:
  // that is this render's intent, this is what's on screen.
  const lineUpRef = useRef(false);
  // Set when the line was asked for before the core could draw it (WASM still
  // loading, or no size yet). Data from a cache can land first, and the
  // hand-off should still play rather than the series appearing as if nothing
  // had been loading.
  const lineMissedRef = useRef(false);
  if (showLoadingLine && (!ready || width <= 0 || height <= 0)) {
    lineMissedRef.current = true;
  }

  // Push everything into the core whenever data/size/config changes, then paint.
  useEffect(() => {
    const h = handleRef.current;
    if (!h || width <= 0 || height <= 0) return;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    h.setSize(width, height, dpr);
    // Ahead of setCandles, like setDefaultCandleWidth below: the default framing
    // runs inside setCandles and reserves room past the newest candle for
    // Ichimoku's leading spans, so it has to already know they're coming.
    h.setIchimoku(ichimokuToSpec(ichimoku));

    const lineMissed = lineMissedRef.current && candles.length > 0;
    lineMissedRef.current = false;
    // Set when a controlled range was re-anchored for a timeframe switch: the
    // prop is stale until the host takes the new window from onViewportChange.
    let reanchoredRange: VisibleRange | null = null;
    if (showLoadingLine || lineMissed) {
      // Clear the core's buffer, which the `candles.length > 0` gate below
      // otherwise never does: pushing an empty array is treated as "hold the
      // last frame" everywhere else, so a chart switching assets would still be
      // holding the previous one's bars underneath the line — and would
      // classify the incoming series as a timeframe switch rather than a fresh
      // load. Scoped to the loading case so that hold-the-last-frame behavior
      // is untouched for every other empty push.
      //
      // The outgoing series stays the reference for classifying what lands
      // next, along with the view it was framed in: the core keeps that window
      // through the clear, and a different interval landing in it as-is would
      // be crushed or blown up by the ratio of the two steps.
      if (!lineUpRef.current) {
        endIntervalMorph();
        settleStream();
        const prev = prevDataRef.current;
        prevDataRef.current =
          prev && prev.handle === h
            ? {
                ...prev,
                beforeLoading: prev.beforeLoading ?? {
                  window: h.getVisibleRange(),
                  envelope: h.getVisiblePriceEnvelope(),
                },
              }
            : null;
        h.setCandles(packCandles([]));
      }
      h.setLoading(true, !reducedMotion());
      lineUpRef.current = true;
    } else if (lineUpRef.current && candles.length === 0) {
      // Loading resolved to nothing — an empty result, or an error the consumer
      // handled. There's no geometry to morph into, so drop the line rather
      // than leaving it waving at data that isn't coming.
      h.setLoading(false, true);
      lineUpRef.current = false;
    }

    if (candles.length > 0) {
      const prev = prevDataRef.current;
      const freshHandle = prev == null || prev.handle !== h;
      // The line's buffer clear left the core empty, so a series that comes back
      // as the same reference still has to be pushed.
      if (freshHandle || lineUpRef.current || prev.candles !== candles || prev.seriesKey !== seriesKey) {
        // A fresh core frames itself (its window starts at 0/0). An explicit
        // visibleRange prop overrides any auto behavior, so the change is
        // treated like a stream and the range application below wins — except
        // for a timeframe switch the host didn't move the range for: its range
        // is in the old interval's milliseconds, so the switch re-anchors as it
        // would uncontrolled and reports the result through onViewportChange.
        const classified: DataTransition = freshHandle
          ? 'initial'
          : classifyTransition(prev.candles, candles, seriesKey !== prev.seriesKey);
        const rangeHeld =
          appliedRangeRef.current?.startMs === startMs && appliedRangeRef.current?.endMs === endMs;
        const transition: DataTransition =
          !explicit || classified === 'initial' || (classified === 'timeframe' && rangeHeld)
            ? classified
            : 'stream';

        // Capture the outgoing view before setCandles re-infers the candle
        // period from the new data.
        let tfArgs: { oldWindow: { startMs: number; endMs: number }; oldStepMs: number; oldLastMs: number } | null =
          null;
        // The pre-swap candle envelope, used to scale-lock the y-axis below.
        let prevEnvelope: { low: number; high: number } | null = null;
        let willMorph = false;
        // Set when this push is the loading line's hand-off to real data.
        let handOff = false;
        // Set for an animated live update: whether the last bar reshapes, and
        // the window an appended bar should pull the view to.
        let stream: { morph: boolean; window: VisibleRange | null } | null = null;
        // The loading line is what's on screen, not these candles, so there is
        // nothing to morph or slide from; the hand-off reveals the new series.
        const beforeLoading = freshHandle ? undefined : prev?.beforeLoading;
        // Only a genuine live update animates: with an explicit range every
        // change is treated as a stream, including a swap to unrelated data.
        if (transition === 'stream' && classified === 'stream' && prev != null && !beforeLoading) {
          const { stream: mode, streamMs } = animRef.current;
          const stepMs = inferStepMs(candles);
          if (mode === 'transform' && streamMs > 0 && stepMs != null && !reducedMotion()) {
            const lastMs = candles[candles.length - 1].timeMs;
            const prevLastMs = prev.candles[prev.candles.length - 1].timeMs;
            if (classifyStream(prev.candles, candles) === 'append') {
              // Pull the window along by exactly what the data advanced, so the
              // series translates a whole slot and the newest bar holds its
              // place on screen. Only for a view still following the newest bar
              // — someone reading history keeps their window, and an explicit
              // visibleRange is the host's to move.
              //
              // No capture here: slots pair from the right edge, so the new bar
              // would take the previous one's geometry and drag every candle
              // onto its neighbour. Translating the window moves them by their
              // own timestamps instead.
              const w = h.getVisibleRange();
              const prevStepMs = inferStepMs(prev.candles) ?? stepMs;
              if (!explicit && isPinnedToLatest(w, prevLastMs, prevStepMs)) {
                const by = lastMs - prevLastMs;
                stream = {
                  morph: false,
                  window: { startMs: w.startMs + by, endMs: w.endMs + by },
                };
              }
            } else {
              stream = { morph: true, window: null };
            }
          }
          if (stream?.morph) {
            // Keep the geometry on screen for beginStreamMorph to resume from:
            // at any real tick rate most ticks interrupt the previous one, and
            // that continuity is what keeps the bar from stuttering.
            settleStream(true);
            h.beginStreamMorph();
          } else {
            // An append has no use for a capture — it would pair the new bar
            // with the old one's geometry and drag the whole series along.
            settleStream();
          }
        } else if (transition === 'stream') {
          settleStream();
        }
        if (transition === 'timeframe' && prev != null) {
          const oldWindow = beforeLoading?.window ?? h.getVisibleRange();
          const oldStepMs = inferStepMs(prev.candles);
          if (oldWindow.endMs > oldWindow.startMs && oldStepMs != null) {
            tfArgs = { oldWindow, oldStepMs, oldLastMs: prev.candles[prev.candles.length - 1].timeMs };
          }
          prevEnvelope = beforeLoading ? beforeLoading.envelope : h.getVisiblePriceEnvelope();
          // Capture the outgoing candle geometry, but only when it will actually
          // be animated so a disabled animation costs no snapshot. A switch
          // during a morph restarts from the data the core currently holds.
          willMorph = animRef.current.ms > 0 && !reducedMotion() && !beforeLoading;
          if (willMorph) {
            endIntervalMorph();
            h.beginIntervalMorph(animRef.current.interval);
          }
        } else if (transition === 'initial' || transition === 'reset') {
          // Wholesale reframing — the slot pairing no longer holds, so land any
          // in-flight morph rather than reshaping into unrelated data.
          endIntervalMorph();
        }

        // The loading line's data has landed, so it hands over to the series
        // instead of the chart cutting to it. Whatever the classification, the
        // loading branch above already landed any in-flight morph.
        if (lineUpRef.current) {
          lineUpRef.current = false;
          handOff = animRef.current.ms > 0 && !reducedMotion();
          // Snap path only. The hand-off itself starts after setCandles and the
          // framing below: it aims at where the candles will actually sit, so
          // it can't be set up until they're there.
          if (!handOff) h.setLoading(false, true);
        }

        // Drive the initial zoom from a target candle width, but only on a
        // fresh handle and only when the caller isn't explicitly controlling the
        // range. Pushed before setCandles so the core's default framing (run
        // inside setCandles while the window is still 0/0) picks it up.
        if (
          freshHandle &&
          !explicit &&
          defaultCandleWidth != null &&
          defaultCandleWidth > 0
        ) {
          h.setDefaultCandleWidth(defaultCandleWidth);
        }

        h.setCandles(packCandles(candles));

        if (transition === 'timeframe') {
          const newStepMs = inferStepMs(candles);
          if (tfArgs && newStepMs != null) {
            const w = timeframeWindow(
              tfArgs.oldWindow,
              tfArgs.oldStepMs,
              tfArgs.oldLastMs,
              newStepMs,
              candles[candles.length - 1].timeMs,
            );
            h.setVisibleRange(w.startMs, w.endMs);
            if (explicit) reanchoredRange = w;
          }
          // Scale-lock the y-axis: the same price action re-buckets into a
          // smaller/larger high-low span, so a manual price range is rescaled to
          // keep the candle envelope at the pixel height it just had instead of
          // snapping back to auto-fit. A no-op in auto-y mode, which is already
          // span-invariant.
          if (prevEnvelope) h.preservePriceEnvelope(prevEnvelope.low, prevEnvelope.high);
          else h.resetPriceScale();
          // Started after the new bounds are in place: the snapshot is in band
          // fractions, so frame 0 still matches the pre-switch pixels exactly.
          if (willMorph) startIntervalMorph(h);
        } else if (stream) {
          // After setCandles, so the capture (and the window it slides from) is
          // measured against the data the animation is heading toward.
          startStreamAnim(h, stream.morph, stream.window);
        } else if (transition === 'reset') {
          h.resetView();
        }
        // After setCandles and the framing, explicit range included, so the
        // candles grow from the slots each bar will actually occupy.
        if (handOff) {
          if (explicit && !reanchoredRange) h.setVisibleRange(startMs, endMs);
          startLoadingHandoff(h);
        }
        prevDataRef.current = { handle: h, candles, seriesKey };
      }
    }
    if (explicit && !reanchoredRange) {
      h.setVisibleRange(startMs, endMs);
      appliedRangeRef.current = { startMs, endMs };
    } else if (!explicit) {
      appliedRangeRef.current = null;
    }
    if (reanchoredRange) {
      onViewportChangeRef.current?.(reanchoredRange.startMs, reanchoredRange.endMs);
    }
    if (theme) applyTheme(h, theme);
    // The tip dot stays, only its animation drops. Also stops the pulse from
    // pinning a rAF loop for a user who asked for less motion.
    if (reducedMotion()) h.setFloat(FloatKey.LineTipPulse, 0);
    h.setRSI(rsiToSpec(rsi));
    h.setMACD(macdToSpec(macd));
    h.setATR(atrToSpec(atr));
    h.setOverlays((movingAverages ?? []).map(overlayToNumeric));
    h.setVWAP(vwapToSpec(vwap));
    h.setBollinger(bollingerToSpec(bollingerBands));
    h.setFairValueGaps(fvgToSpec(fairValueGaps));
    h.setVolume(volumeToSpec(volume));
    // setVolume snaps the collapse scalar to its `enabled`, which would cut a
    // toggle animation short whenever this effect re-runs (a streaming candle,
    // a resize). Hand the in-flight value back. On the toggle itself this runs
    // before the driver effect below, so what lands here is the pre-toggle value
    // the animation starts from — no flash either way.
    if (volumeCollapseRef.current != null) {
      h.setVolumeCollapse(volumeCollapseRef.current, easingIndex(animRef.current.easing));
    }
    // The controlled `drawings` prop is consumer-supplied — filter malformed
    // entries (wrong arity, non-finite anchors) before they reach the WASM
    // boundary, matching the validation the managed store path already does.
    const pushedDrawings = (drawings ?? []).filter(isValidDrawing);
    h.setDrawings(pushedDrawings.map(drawingToSpec));
    resyncEditRef.current?.(pushedDrawings);
    h.setLiquidity(
      liquidity?.bands?.length ? liquidityToSpec(liquidity) : EMPTY_LIQUIDITY,
    );
    h.setPriceLines(
      priceLines?.length
        ? priceLinesToSpec(priceLines, priceLinesStyle, onPriceLineClose != null)
        : EMPTY_PRICE_LINES,
    );
    h.setFootprints(
      footprints?.length
        ? footprintsToSpec(footprints, footprintsStyle)
        : EMPTY_FOOTPRINTS,
    );
    scheduleRender();
    // theme/rsi/macd/atr/movingAverages/vwap/bollingerBands/ichimoku/
    // fairValueGaps/volume/drawings/liquidity/priceLines/footprints tracked via
    // *Key deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, width, height, candles, showLoadingLine, seriesKey, explicit, startMs, endMs, defaultCandleWidth, themeKey, rsiKey, macdKey, atrKey, maKey, vwapKey, bollingerKey, ichimokuKey, fvgKey, volumeKey, drawingsKey, liquidityKey, priceLinesKey, footprintsKey, scheduleRender, startIntervalMorph, startLoadingHandoff, endIntervalMorph, startStreamAnim, settleStream]);

  // Animate the candle↔line transition when `chartType` changes. The core is
  // driven per-frame with a (collapse, fade) blend; we own the eased clock here
  // in JS (see plan) so it works identically on the web direct-draw path. A new
  // handle applies the target instantly; reduced motion / transitionMs=0 snaps
  // (reduced motion still cross-fades opacity but skips the vertical collapse).
  const morphRafRef = useRef<number | null>(null);
  const morphFadeRef = useRef<number | null>(null);
  const morphHandleRef = useRef<VroomChartHandle | null>(null);
  useEffect(() => {
    if (!ready) return;
    const h = handleRef.current;
    if (!h) return;
    const target = chartType === 'line' ? 1 : 0;

    // Every exit below goes through scheduleRender, whose rAF re-queues itself
    // while the core reports animating. Landing in line mode turns the line-tip
    // pulse on, and this loop's own clock stops here — without that handoff the
    // ring would sit frozen until an unrelated repaint happened along.

    // Fresh handle (first load or remount): snap, don't animate.
    if (morphHandleRef.current !== h || morphFadeRef.current == null) {
      morphHandleRef.current = h;
      morphFadeRef.current = target;
      h.setChartType(target);
      scheduleRender();
      return;
    }
    if (morphFadeRef.current === target) {
      scheduleRender();
      return;
    }

    const reduce = reducedMotion();
    const dur = Math.max(0, transitionMs ?? 300);

    if (morphRafRef.current != null) {
      cancelAnimationFrame(morphRafRef.current);
      morphRafRef.current = null;
    }
    // Reduced motion lands the chart type at once, like transitionMs={0}.
    if (dur === 0 || reduce) {
      morphFadeRef.current = target;
      h.setChartType(target);
      scheduleRender();
      return;
    }

    const from = morphFadeRef.current;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const fade = from + (target - from) * ease(animRef.current.easing, p);
      morphFadeRef.current = fade;
      h.setMorph(fade, fade);
      h.present();
      if (p < 1) {
        morphRafRef.current = requestAnimationFrame(step);
      } else {
        morphRafRef.current = null;
        morphFadeRef.current = target;
        h.setChartType(target); // lock the exact endpoint
        h.present();
        scheduleRender();
      }
    };
    morphRafRef.current = requestAnimationFrame(step);

    return () => {
      if (morphRafRef.current != null) {
        cancelAnimationFrame(morphRafRef.current);
        morphRafRef.current = null;
      }
    };
  }, [ready, chartType, transitionMs, scheduleRender]);

  useEffect(() => {
    if (!ready) return;
    const h = handleRef.current;
    if (!h) return;
    h.setPriceScaleMode(priceScaleMode === 'log' ? 1 : 0);
    scheduleRender();
  }, [ready, priceScaleMode, scheduleRender]);

  // The core paces the axis-label fades and the tip pulse itself, so it needs
  // the flag too rather than just the host-driven animations.
  useEffect(() => {
    if (!ready) return;
    const h = handleRef.current;
    if (!h) return;
    const reduced = reducedMotion();
    h.setFloat(FloatKey.ReduceMotion, reduced ? 1 : 0);
    // The data effect clamps the pulse to 0 under reduced motion and only re-runs
    // with the data, so hand the themed value back when motion returns.
    h.setFloat(FloatKey.LineTipPulse, !reduced && theme?.lineTipPulse ? 1 : 0);
    scheduleRender();
  }, [ready, reduceMotion, reducedMotion, theme?.lineTipPulse, scheduleRender]);

  useEffect(() => {
    if (!ready) return;
    const h = handleRef.current;
    if (!h) return;
    h.setAutoscaleY(autoscaleY === true, !reducedMotion());
    scheduleRender();
  }, [ready, autoscaleY, reduceMotion, reducedMotion, scheduleRender]);

  useEffect(() => {
    if (!ready) return;
    const h = handleRef.current;
    if (!h) return;
    h.setCrosshairButton(crosshairButtonToSpec(crosshair.button));
    scheduleRender();
    // crosshair.button tracked via crosshairButtonKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, crosshairButtonKey, scheduleRender]);

  useEffect(() => {
    if (!ready) return;
    const h = handleRef.current;
    if (!h) return;
    h.setCrosshairStyle(crosshair.spec);
    scheduleRender();
    // crosshair.spec tracked via crosshairStyleKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, crosshairStyleKey, scheduleRender]);

  // Animate the volume bars in and out when `volume.enabled` flips. The core
  // staggers the bars itself — tallest falling first, all landing together — so
  // unlike the loops above this one hands it *linear* progress plus the curve;
  // pre-easing here would compound the two. Hiding drives 0→1, revealing 1→0,
  // which is the same cascade backwards.
  const volumeRafRef = useRef<number | null>(null);
  const volumeHandleRef = useRef<VroomChartHandle | null>(null);
  useEffect(() => {
    if (!ready) return;
    const h = handleRef.current;
    if (!h) return;
    const target = (volume?.enabled ?? true) ? 0 : 1;

    // Fresh handle (first load or remount): the data effect's setVolume already
    // snapped it, so a chart that mounts with bars doesn't animate them in.
    if (volumeHandleRef.current !== h || volumeCollapseRef.current == null) {
      volumeHandleRef.current = h;
      volumeCollapseRef.current = target;
      scheduleRender();
      return;
    }
    if (volumeCollapseRef.current === target) {
      scheduleRender();
      return;
    }

    if (volumeRafRef.current != null) {
      cancelAnimationFrame(volumeRafRef.current);
      volumeRafRef.current = null;
    }

    const dur = Math.max(0, transitionMs ?? 300);
    if (dur === 0 || reducedMotion()) {
      volumeCollapseRef.current = target;
      h.setVolumeCollapse(target, easingIndex(animRef.current.easing));
      scheduleRender();
      return;
    }

    // From wherever the last frame left off, so toggling mid-flight reverses
    // instead of jumping. A partial trip covers less ground in the same time.
    const from = volumeCollapseRef.current;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const t = p < 1 ? from + (target - from) * p : target;
      volumeCollapseRef.current = t;
      h.setVolumeCollapse(t, easingIndex(animRef.current.easing));
      h.present();
      if (p < 1) {
        volumeRafRef.current = requestAnimationFrame(step);
      } else {
        volumeRafRef.current = null;
        // This clock stops here; hand back to the render loop so anything the
        // core is still animating keeps its frames.
        scheduleRender();
      }
    };
    volumeRafRef.current = requestAnimationFrame(step);

    return () => {
      if (volumeRafRef.current != null) {
        cancelAnimationFrame(volumeRafRef.current);
        volumeRafRef.current = null;
      }
    };
  }, [ready, volume?.enabled, transitionMs, scheduleRender]);

  // Animate the axis strips out and back when `theme.showYAxis` / `showXAxis`
  // flip. Unlike the volume collapse there is no per-element stagger for the
  // core to distribute, so this pre-eases in JS and hands over the eased scalar.
  // Both axes ride one clock, so toggling them together stays in step.
  //
  // This one moves the *layout*: the plot reflows into the reclaimed space every
  // frame. Nothing in the core snaps these scalars (setVolume's counterpart to
  // setVolumeCollapse has no equivalent here), so the ref below is the only
  // record of where the strips are and survives unrelated data pushes.
  const axisRafRef = useRef<number | null>(null);
  const axisHandleRef = useRef<VroomChartHandle | null>(null);
  const axisCollapseRef = useRef<{ y: number; x: number } | null>(null);
  useEffect(() => {
    if (!ready) return;
    const h = handleRef.current;
    if (!h) return;
    const targetY = (theme?.showYAxis ?? true) ? 0 : 1;
    const targetX = (theme?.showXAxis ?? true) ? 0 : 1;

    // Fresh handle (first load or remount): snap, so a chart that mounts with an
    // axis already hidden doesn't play it out.
    if (axisHandleRef.current !== h || axisCollapseRef.current == null) {
      axisHandleRef.current = h;
      axisCollapseRef.current = { y: targetY, x: targetX };
      h.setAxisCollapse(targetY, targetX);
      scheduleRender();
      return;
    }

    const fromY = axisCollapseRef.current.y;
    const fromX = axisCollapseRef.current.x;
    if (fromY === targetY && fromX === targetX) {
      scheduleRender();
      return;
    }

    if (axisRafRef.current != null) {
      cancelAnimationFrame(axisRafRef.current);
      axisRafRef.current = null;
    }

    const dur = Math.max(0, transitionMs ?? 300);
    if (dur === 0 || reducedMotion()) {
      axisCollapseRef.current = { y: targetY, x: targetX };
      h.setAxisCollapse(targetY, targetX);
      scheduleRender();
      return;
    }

    // From wherever the last frame left off, so toggling mid-flight reverses
    // instead of jumping.
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const e = ease(animRef.current.easing, p);
      const y = p < 1 ? fromY + (targetY - fromY) * e : targetY;
      const x = p < 1 ? fromX + (targetX - fromX) * e : targetX;
      axisCollapseRef.current = { y, x };
      h.setAxisCollapse(y, x);
      h.present();
      if (p < 1) {
        axisRafRef.current = requestAnimationFrame(step);
      } else {
        axisRafRef.current = null;
        // This clock stops here; hand back to the render loop so anything the
        // core is still animating (the line-tip pulse) keeps its frames.
        scheduleRender();
      }
    };
    axisRafRef.current = requestAnimationFrame(step);

    return () => {
      if (axisRafRef.current != null) {
        cancelAnimationFrame(axisRafRef.current);
        axisRafRef.current = null;
      }
    };
  }, [ready, theme?.showYAxis, theme?.showXAxis, transitionMs, scheduleRender]);

  return {
    containerRef,
    canvasRef,
    handleRef,
    scheduleRender,
    afterPresentRef,
    resyncEditRef,
    dismissFootprintRef,
    size: { width, height },
  };
}
