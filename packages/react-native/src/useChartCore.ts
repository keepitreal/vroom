import { useCallback, useEffect, useRef, useState } from 'react';
import type { MutableRefObject } from 'react';

import NativeVroomChart from './NativeVroomChart';
import type { DataTransition } from './dataTransitions';
import {
  classifyStream,
  classifyTransition,
  inferStepMs,
  isPinnedToLatest,
  timeframeWindow,
} from './dataTransitions';
import type { VroomIndicator } from '@vroomchart/types';

import { ease } from './easing';
import { IndicatorHost, indicatorTheme } from './indicatorHost';
import type { ChartFrame, ChartHandle } from './jsi.d';
import { packCandles } from './packCandles';
import { applyTheme, parseColor } from './theme';
import type {
  Candle,
  ChartType,
  PriceLine,
  PriceLinesStyle,
  Footprint,
  FootprintsStyle,
  TransitionEasing,
  IntervalTransition,
  StreamTransition,
  VisibleRange,
  VolumeConfig,
  VroomTheme,
} from './types';

// Unset style fields go down as the core's inherit sentinels (negative float,
// transparent color) rather than as literal defaults, so the theme keys stay in
// charge of anything the consumer didn't set.
function volumeToSpec(cfg: VolumeConfig | undefined) {
  return {
    enabled: cfg?.enabled ?? true,
    heightFrac: cfg?.height ?? -1,
    opacity: cfg?.opacity ?? -1,
    radiusPx: cfg?.radius ?? -1,
    upColor: (cfg?.upColor != null ? parseColor(cfg.upColor) : null) ?? 0,
    downColor: (cfg?.downColor != null ? parseColor(cfg.downColor) : null) ?? 0,
  };
}

// Price-line defaults: a soft red dotted rule with a dark translucent label,
// close in weight to the current-price indicator it sits beside.
const DEFAULT_PRICE_LINE_COLOR = 0xffef5350;
const DEFAULT_PRICE_LINE_BODY_BG = 0xd91c2128;
const DEFAULT_PRICE_LINE_HOVER_BOOST = 1.25;

const LINE_STYLES = { solid: 0, dotted: 1, dashed: 2 } as const;

// Mirrors VroomPriceLineFlags in packages/core/include/vroom/vroom_chart.h.
const PRICE_LINE_DRAGGABLE = 1 << 0;
const PRICE_LINE_CLOSABLE = 1 << 1;
const PRICE_LINE_AXIS_LABEL = 1 << 2;
const PRICE_LINE_EXTEND_LEFT = 1 << 3;

/** The price lines + their shared style, as the chart's props express them. */
export type PriceLinesProp = {
  lines: PriceLine[];
  style?: PriceLinesStyle;
  /**
   * Whether the host supplied a close handler. The close button is
   * callback-gated, so with nothing for it to do it isn't drawn at all.
   */
  hasCloseHandler: boolean;
};

function priceLinesToSpec(cfg: PriceLinesProp) {
  return {
    lines: cfg.lines.map((l) => ({
      price: l.price,
      color:
        (l.color != null ? parseColor(l.color) : null) ?? DEFAULT_PRICE_LINE_COLOR,
      width: l.width ?? 1,
      lineStyle: LINE_STYLES[l.lineStyle ?? 'dotted'],
      text: l.text ?? '',
      quantity: l.quantity ?? '',
      flags:
        (l.draggable ? PRICE_LINE_DRAGGABLE : 0) |
        (cfg.hasCloseHandler && l.closable !== false ? PRICE_LINE_CLOSABLE : 0) |
        (l.axisLabel !== false ? PRICE_LINE_AXIS_LABEL : 0) |
        (l.extendLeft !== false ? PRICE_LINE_EXTEND_LEFT : 0),
      badgeText: (l.badgeTextColor != null ? parseColor(l.badgeTextColor) : null) ?? 0,
    })),
    bodyBg:
      (cfg.style?.bodyBackground != null ? parseColor(cfg.style.bodyBackground) : null) ??
      DEFAULT_PRICE_LINE_BODY_BG,
    fontSizePx: cfg.style?.fontSize ?? 0,
    lineLengthFrac: cfg.style?.inset ?? 0,
    align: cfg.style?.align === 'left' ? 0 : cfg.style?.align === 'center' ? 1 : 2,
    hoverBoost: cfg.style?.hoverBoost ?? DEFAULT_PRICE_LINE_HOVER_BOOST,
    // Negative asks the core for the built-in 6px radius. 0 is square.
    cornerRadiusPx: cfg.style?.cornerRadius ?? -1,
  };
}

// Cleared overlay: no lines (the style values are irrelevant, but the spec shape
// requires them).
const EMPTY_PRICE_LINES = priceLinesToSpec({ lines: [], hasCloseHandler: false });

// Footprints share the price lines' hover weight so the two widgets light up
// alike. Zeroed geometry defers to the core's own defaults.
const DEFAULT_FOOTPRINT_HOVER_BOOST = 1.25;

// Mirrors VroomFootprintSide in packages/core/include/vroom/vroom_chart.h.
const FOOTPRINT_BUY = 0;
const FOOTPRINT_SELL = 1;

// A time no real series can contain (~273,000 BCE), still comfortably inside
// int64. Parks a malformed footprint where the core will never bucket it.
const UNBUCKETABLE_MS = -8.64e15;

/** The footprints + their shared style, as the chart's props express them. */
export type FootprintsProp = {
  prints: Footprint[];
  style?: FootprintsStyle;
};

function footprintsToSpec(cfg: FootprintsProp) {
  return {
    // Index alignment is load-bearing: the core reports hits as indices into this
    // array and the gesture layer maps them straight back to the consumer's
    // `footprints`. So a non-finite time — which can't be bucketed and would
    // reach the native side as a garbage int64 — is neutralized *in place* rather
    // than filtered out, which would shift every index after it onto the wrong
    // trade.
    prints: cfg.prints.map((f) => ({
      timeMs: Number.isFinite(f.timeMs) ? f.timeMs : UNBUCKETABLE_MS,
      side: f.side === 'sell' ? FOOTPRINT_SELL : FOOTPRINT_BUY,
    })),
    radiusPx: cfg.style?.radius ?? 0,
    gapPx: cfg.style?.gap ?? 0,
    marginPx: cfg.style?.margin ?? 0,
    hoverBoost: cfg.style?.hoverBoost ?? DEFAULT_FOOTPRINT_HOVER_BOOST,
  };
}

const EMPTY_FOOTPRINTS = footprintsToSpec({ prints: [] });

let installed = false;
function ensureInstalled(): void {
  if (installed) return;
  // The bindings are installed by the TurboModule itself, when the runtime
  // hands it over (installJSIBindingsWithRuntime:callInvoker: on iOS,
  // getBindingsInstaller() on Android). Touching the module is what forces
  // that to have happened; the global is the thing worth checking.
  NativeVroomChart.install();
  if (typeof globalThis.VroomChartJSI === 'undefined') {
    throw new Error(
      'global.VroomChartJSI is undefined — VroomChartModule did not install ' +
        'its JSI bindings. This requires react-native >= 0.78 with the New ' +
        'Architecture enabled.',
    );
  }
  installed = true;
}

/** Progress + curve of the staggered volume-bar collapse. See setVolumeCollapse. */
export type VolumeCollapse = { t: number; easing: number };

/**
 * How a data swap should animate, plus where its frames go. The interval morph
 * has to be started from inside the data effect (it needs the pre-swap capture),
 * but it repaints at 60fps — far too often for React state — so the host passes
 * a sink that writes straight into the picture SharedValue.
 */
export type TransitionOptions = {
  /** Identity of the series; a change forces a full view reset. */
  seriesKey?: string;
  /** Duration of the interval morph in ms. 0 snaps. Default 300. */
  transitionMs?: number;
  /** Curve applied to the morph's progress. Default 'ease-in-out'. */
  transitionEasing?: TransitionEasing;
  /** `'transform'` (default) slot-lerps; `'fade'` fades out then in. */
  intervalTransition?: IntervalTransition;
  /** `'transform'` eases live updates; `'none'` (default) snaps them. */
  streamTransition?: StreamTransition;
  /** Duration of the stream animation in ms. 0 snaps. Default 150. */
  streamTransitionMs?: number;
  /** OS reduced-motion preference: skips the capture and snaps. */
  reduceMotion?: boolean;
  /** Receives every morph frame. Without one, data swaps snap. */
  onFrame?: (picture: ChartFrame) => void;
  /** Notifies the host that C++ chart state changed and needs a coalesced frame. */
  onDirty?: () => void;
  /** When true (iOS UI-thread frames), skips JS-thread h.render() calls. */
  uiThreadFrames?: boolean;
};

export type ChartCoreState = {
  handle: ChartHandle | null;
  /** Picture freshly rendered after the latest data/size/range push. */
  picture: ChartFrame | null;
  /**
   * The last volume collapse handed to the core, or null before the first push.
   * VroomChart's animation loop owns this — it lives here only so the data effect
   * can restore it, since setVolume snaps the scalar (see below).
   */
  volumeCollapseRef: MutableRefObject<VolumeCollapse | null>;
  /** Lands any in-flight live-update slide, so another driver can take the window. */
  settleStream: () => void;
  /** Runs the `indicators` prop; the crosshair reads its panes and readouts. */
  indicatorHost: IndicatorHost;
};

const NO_INDICATORS: readonly VroomIndicator<unknown>[] = [];

function useStableJsonKey<T>(value: T | undefined): string {
  const ref = useRef<{ value: T | undefined; key: string }>({ value: undefined, key: '' });
  if (ref.current.value !== value) {
    ref.current = { value, key: value ? JSON.stringify(value) : '' };
  }
  return ref.current.key;
}

// Owns a ChartHandle and produces an "initial" picture whenever data, size,
// or the externally-controlled visible range changes. Gesture-driven updates
// happen outside this hook by calling handle.pan(...) directly and assigning
// the result into a SharedValue.
export function useChartCore(
  candles: Candle[],
  size: { width: number; height: number; pxRatio?: number },
  visibleRange?: VisibleRange,
  defaultCandleWidth?: number,
  chartType?: ChartType,
  theme?: VroomTheme,
  volume?: VolumeConfig,
  priceLines?: PriceLinesProp,
  footprints?: FootprintsProp,
  transition?: TransitionOptions,
  // Trails the config params because it's data state, not configuration: it
  // pairs with `candles` above (see showLoadingLine below).
  loading?: boolean,
  indicators: readonly VroomIndicator<unknown>[] = NO_INDICATORS,
): ChartCoreState {
  const handleRef = useRef<ChartHandle | null>(null);
  const indicatorHostRef = useRef<IndicatorHost>(null!);
  indicatorHostRef.current ??= new IndicatorHost();
  // Push setDefaultCandleWidth only once (first load): setCandles re-runs on
  // every data change, and the core setter re-frames when candles are present,
  // so re-pushing would snap the view away from the user's pan/zoom.
  const defaultWidthAppliedRef = useRef(false);
  const volumeCollapseRef = useRef<VolumeCollapse | null>(null);
  // What the core currently holds, for classifying the next data change. Keyed
  // by handle so a recreated core is treated as a fresh initial load.
  const prevDataRef = useRef<{
    handle: ChartHandle;
    candles: Candle[];
    seriesKey?: string;
    // Set while the loading line has replaced these candles in the core: the
    // view they were framed in, kept so the series that lands next can be
    // re-anchored from it rather than inheriting a window in another
    // interval's units.
    beforeLoading?: { window: VisibleRange; envelope: { low: number; high: number } | null };
  } | null>(null);
  // The chart type the theme was last pushed for, keyed by handle like
  // prevDataRef, so the data effect can tell a candle↔line switch apart.
  const themedTypeRef = useRef<{ handle: ChartHandle; line: boolean } | null>(null);
  const intervalMorphRaf = useRef<number | null>(null);
  const streamRaf = useRef<number | null>(null);
  // Where an in-flight stream shift is headed, so cancelling it can land there
  // rather than stranding the view mid-slide.
  const streamWindowRef = useRef<VisibleRange | null>(null);
  // Whether that loop is the one driving the morph scalar, so settling it never
  // cuts short a timeframe switch that happens to overlap.
  const streamMorphRef = useRef(false);
  const [picture, setPicture] = useState<ChartFrame | null>(null);
  // The core starts as candlesticks. VroomChart applies `chartType` in an effect
  // that runs after this one stores its picture, so that first frame would be
  // candles even when the prop is already 'line', and the next commit paints it.
  // Snap once per handle, before any picture from this effect. Later toggles stay
  // with VroomChart's morph: re-applying here on a data refresh would cut it.
  const chartTypeHandleRef = useRef<ChartHandle | null>(null);
  const lastSizeRef = useRef<{ handle: ChartHandle; w: number; h: number; r: number } | null>(null);
  const lastThemeRef = useRef<{
    handle: ChartHandle;
    key: string;
    fontData: ArrayBuffer | undefined;
    badgeFontData: ArrayBuffer | undefined;
  } | null>(null);
  const lastVolumeRef = useRef<{ handle: ChartHandle; key: string } | null>(null);
  const lastPriceLinesRef = useRef<{ handle: ChartHandle; key: string } | null>(null);
  const lastFootprintsRef = useRef<{ handle: ChartHandle; key: string } | null>(null);

  if (!handleRef.current && size.width > 0 && size.height > 0) {
    ensureInstalled();
    handleRef.current = globalThis.VroomChartJSI!.create();
  }

  // Animation config and frame sink in refs, refreshed each render, so changing
  // the duration, curve or callback identity doesn't re-run the data effect
  // below (which would re-push every candle).
  const animRef = useRef<{
    ms: number;
    easing: TransitionEasing | undefined;
    reduceMotion: boolean;
    interval: IntervalTransition;
    stream: StreamTransition;
    streamMs: number;
  }>({
    ms: 300,
    easing: undefined,
    reduceMotion: false,
    interval: 'transform',
    stream: 'none',
    streamMs: 150,
  });
  animRef.current = {
    ms: Math.max(0, transition?.transitionMs ?? 300),
    easing: transition?.transitionEasing,
    reduceMotion: transition?.reduceMotion ?? false,
    interval: transition?.intervalTransition === 'fade' ? 'fade' : 'transform',
    stream: transition?.streamTransition === 'transform' ? 'transform' : 'none',
    // Shorter than transitionMs by default: ticks can land faster than a 300ms
    // curve, and every one that does interrupts the last.
    streamMs: Math.max(0, transition?.streamTransitionMs ?? 150),
  };
  const onFrameRef = useRef(transition?.onFrame);
  onFrameRef.current = transition?.onFrame;
  const onDirtyRef = useRef(transition?.onDirty);
  onDirtyRef.current = transition?.onDirty;
  const uiThreadFramesRef = useRef(transition?.uiThreadFrames === true);
  uiThreadFramesRef.current = transition?.uiThreadFrames === true;
  const seriesKey = transition?.seriesKey;

  // Stop an in-flight interval morph and land the core on the new candles.
  const endIntervalMorph = useCallback(() => {
    if (intervalMorphRaf.current != null) {
      cancelAnimationFrame(intervalMorphRaf.current);
      intervalMorphRaf.current = null;
    }
    handleRef.current?.setIntervalMorph(1);
  }, []);

  // Runs the interval morph clock. The core holds the pre-swap geometry (see
  // beginIntervalMorph) and reshapes each candle slot toward its new counterpart.
  const startIntervalMorph = useCallback((h: ChartHandle) => {
    const { ms, easing } = animRef.current;
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      h.setIntervalMorph(p < 1 ? ease(easing, p) : 1);
      if (uiThreadFramesRef.current && onDirtyRef.current) {
        onDirtyRef.current();
      } else {
        const pic = h.render();
        if (pic) onFrameRef.current?.(pic);
      }
      intervalMorphRaf.current = p < 1 ? requestAnimationFrame(step) : null;
    };
    intervalMorphRaf.current = requestAnimationFrame(step);
  }, []);

  // Hands the loading line over to the data that just landed: the line
  // resolves onto the closes while the candles grow out of it. The core runs
  // the reveal on its own clock, Liveline's, and reports it through
  // isAnimating, so the chart's animation loop carries it from here.
  const startLoadingHandoff = useCallback((h: ChartHandle) => {
    h.beginLoadingMorph();
    h.beginLoadingReveal();
  }, []);

  // Stops an in-flight stream animation and puts the chart somewhere coherent.
  //
  // A pending window shift always lands on its target: abandoned mid-slide it
  // would strand the view between two bars, half a candle off the grid.
  //
  // `keepMorph` is for a tick restarting on top of one already running —
  // beginStreamMorph blends out of the geometry currently on screen, so landing
  // that geometry first would throw away the very thing it resumes from.
  const settleStream = useCallback((keepMorph = false) => {
    if (streamRaf.current != null) {
      cancelAnimationFrame(streamRaf.current);
      streamRaf.current = null;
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
    (h: ChartHandle, morphing: boolean, window: VisibleRange | null) => {
      const { streamMs, easing } = animRef.current;
      let from = window ? h.getVisibleRange() : null;
      // What the previous frame left the window at. Anything else — a pan, a
      // pinch — lands somewhere different, which is how the slide notices it is
      // no longer the only thing moving the view and gets out of the way.
      // Cheaper than teaching every gesture to cancel it, and it can't miss one.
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
        if (uiThreadFramesRef.current && onDirtyRef.current) {
          onDirtyRef.current();
        } else {
          const pic = h.render();
          if (pic) onFrameRef.current?.(pic);
        }
        if (p < 1) {
          streamRaf.current = requestAnimationFrame(step);
        } else {
          streamRaf.current = null;
          streamWindowRef.current = null;
          streamMorphRef.current = false;
        }
      };
      streamRaf.current = requestAnimationFrame(step);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (intervalMorphRaf.current != null) {
        cancelAnimationFrame(intervalMorphRaf.current);
        intervalMorphRaf.current = null;
      }
      if (streamRaf.current != null) {
        cancelAnimationFrame(streamRaf.current);
        streamRaf.current = null;
      }
    };
  }, []);

  // When no visibleRange is provided, leave the range entirely to the C++
  // side (which defaults to a sensible recent window on first setCandles).
  // Only push setVisibleRange when the caller is actively controlling it,
  // so it doesn't clobber the default or fight gesture-driven pans.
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
  // Set when the line was asked for before the chart had a size to draw it in.
  // Data from a cache can land before the first layout, and the hand-off should
  // still play rather than the series appearing as if nothing had been loading.
  const lineMissedRef = useRef(false);
  if (showLoadingLine && !handleRef.current) lineMissedRef.current = true;

  // Stable deps so inline `theme={{...}}` / `volume={{...}}` literals don't re-run
  // the effect every render — only when the actual values change.
  const themeKey = useStableJsonKey(theme);
  // An indicator recomputes when its `key` changes, so that's what the data
  // effect has to notice.
  const indicatorsKey = indicators.map((i) => `${i.id}\u0000${i.key ?? ''}`).join('\u0001');
  const volumeKey = useStableJsonKey(volume);
  const priceLinesKey = useStableJsonKey(priceLines);
  const footprintsKey = useStableJsonKey(footprints);

  useEffect(() => {
    const h = handleRef.current;
    if (!h) return;
    if (chartTypeHandleRef.current !== h) {
      chartTypeHandleRef.current = h;
      // 0 = candles (the core default, also when the prop is omitted), 1 = line.
      h.setChartType(chartType === 'line' ? 1 : 0);
      // Same race for the axis strips: VroomChart snaps them only after this
      // effect stores its picture, which the next commit would repaint.
      h.setAxisCollapse(theme?.showYAxis === false ? 1 : 0, theme?.showXAxis === false ? 1 : 0);
    }
    const pxRatio = size.pxRatio ?? 1;
    const prevSize = lastSizeRef.current;
    if (
      !prevSize ||
      prevSize.handle !== h ||
      prevSize.w !== size.width ||
      prevSize.h !== size.height ||
      prevSize.r !== pxRatio
    ) {
      h.setSize(size.width, size.height, pxRatio);
      lastSizeRef.current = { handle: h, w: size.width, h: size.height, r: pxRatio };
    }
    // Drive the initial zoom from a target candle width. Pushed once, before the
    // first setCandles (while the core window is still 0/0), and only when the
    // caller isn't explicitly controlling the range.
    if (
      !defaultWidthAppliedRef.current &&
      !explicit &&
      defaultCandleWidth != null &&
      defaultCandleWidth > 0
    ) {
      h.setDefaultCandleWidth(defaultCandleWidth);
      defaultWidthAppliedRef.current = true;
    }
    // How the new candles relate to what the core holds decides what happens to
    // the viewport: a stream leaves it alone, a timeframe switch re-anchors and
    // morphs into it, a different asset resets it.
    let morphing = false;

    const lineMissed = lineMissedRef.current && candles.length > 0;
    lineMissedRef.current = false;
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
      h.setLoading(true, !animRef.current.reduceMotion);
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
        // A fresh core frames itself (its window starts at 0/0); an explicit
        // visibleRange prop overrides any auto behavior, so treat the change
        // like a stream and let the range application below win.
        const classified: DataTransition = freshHandle
          ? 'initial'
          : classifyTransition(prev.candles, candles, seriesKey !== prev.seriesKey);
        const transitionKind: DataTransition = freshHandle ? 'initial' : explicit ? 'stream' : classified;

        // Capture the outgoing view before setCandles re-infers the candle
        // period from the new data.
        let tfArgs: {
          oldWindow: VisibleRange;
          oldStepMs: number;
          oldLastMs: number;
        } | null = null;
        // The pre-swap candle envelope, used to scale-lock the y-axis below.
        let prevEnvelope: { low: number; high: number } | null = null;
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
        if (transitionKind === 'stream' && classified === 'stream' && prev != null && !beforeLoading) {
          const { stream: mode, streamMs, reduceMotion } = animRef.current;
          const stepMs = inferStepMs(candles);
          if (
            mode === 'transform' &&
            streamMs > 0 &&
            stepMs != null &&
            !reduceMotion &&
            onFrameRef.current != null
          ) {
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
        } else if (transitionKind === 'stream') {
          settleStream();
        }
        if (transitionKind === 'timeframe' && prev != null) {
          const oldWindow = beforeLoading?.window ?? h.getVisibleRange();
          const oldStepMs = inferStepMs(prev.candles);
          if (oldWindow.endMs > oldWindow.startMs && oldStepMs != null) {
            tfArgs = {
              oldWindow,
              oldStepMs,
              oldLastMs: prev.candles[prev.candles.length - 1].timeMs,
            };
          }
          prevEnvelope = beforeLoading ? beforeLoading.envelope : h.getVisiblePriceEnvelope();
          // Capture the outgoing candle geometry, but only when it will actually
          // be animated so a disabled animation costs no snapshot. A switch
          // during a morph restarts from the data the core currently holds.
          morphing =
            animRef.current.ms > 0 &&
            !animRef.current.reduceMotion &&
            onFrameRef.current != null &&
            !beforeLoading;
          if (morphing) {
            endIntervalMorph();
            h.beginIntervalMorph(animRef.current.interval);
          }
        } else if (transitionKind === 'initial' || transitionKind === 'reset') {
          // Wholesale reframing — the slot pairing no longer holds, so land any
          // in-flight morph rather than reshaping into unrelated data.
          endIntervalMorph();
        }

        // The loading line's data has landed, so it hands over to the series
        // instead of the chart cutting to it. Whatever the classification, the
        // loading branch above already landed any in-flight morph.
        if (lineUpRef.current) {
          lineUpRef.current = false;
          handOff =
            animRef.current.ms > 0 &&
            !animRef.current.reduceMotion &&
            onFrameRef.current != null;
          // Snap path only. The hand-off itself starts after setCandles and the
          // framing below: it aims at where the candles will actually sit, so
          // it can't be set up until they're there.
          if (!handOff) h.setLoading(false, true);
        }
        // A fresh core frames itself inside setCandles, so it has to hold the
        // layers by then to leave the room they draw into past the newest bar.
        if (freshHandle) indicatorHostRef.current.sync(h, indicators, candles, indicatorTheme(theme));

        h.setCandles(packCandles(candles));

        if (transitionKind === 'timeframe') {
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
          if (morphing) startIntervalMorph(h);
        } else if (stream) {
          // After setCandles, so the capture (and the window it slides from) is
          // measured against the data the animation is heading toward.
          startStreamAnim(h, stream.morph, stream.window);
        } else if (transitionKind === 'reset') {
          h.resetView();
        }
        // After setCandles and the framing, explicit range included, so the
        // candles grow from the slots each bar will actually occupy.
        if (handOff) {
          if (explicit) h.setVisibleRange(startMs, endMs);
          startLoadingHandoff(h);
        }
        prevDataRef.current = { handle: h, candles, seriesKey };
      }
    }
    if (explicit) {
      h.setVisibleRange(startMs, endMs);
    }
    // Later chartType changes are driven by VroomChart's morph. This effect only
    // snaps a fresh handle (above) so the picture stored below matches the prop.
    //
    // A switch usually brings its own price-line style and accents, so the core
    // captures the outgoing look before the sweep below replaces it and blends
    // between them on that morph's fade. A fresh handle, transitionMs=0 and
    // reduced motion snap.
    const line = chartType === 'line';
    const themed = themedTypeRef.current;
    if (
      themed?.handle === h &&
      themed.line !== line &&
      animRef.current.ms > 0 &&
      !animRef.current.reduceMotion
    ) {
      h.beginPriceIndicatorMorph(line ? 1 : 0);
    }
    themedTypeRef.current = { handle: h, line };
    const prevTheme = lastThemeRef.current;
    if (
      theme &&
      (!prevTheme ||
        prevTheme.handle !== h ||
        prevTheme.key !== themeKey ||
        prevTheme.fontData !== theme.fontData ||
        prevTheme.badgeFontData !== theme.badgeFontData)
    ) {
      applyTheme(h, theme);
      lastThemeRef.current = {
        handle: h,
        key: themeKey,
        fontData: theme.fontData,
        badgeFontData: theme.badgeFontData,
      };
    }
    // Against the candles the core holds, which an empty push leaves in place.
    // After setCandles above: the core only draws a series that lines up with
    // its candles, so the layers have to be restated before the next render.
    const held = prevDataRef.current?.handle === h ? prevDataRef.current.candles : [];
    indicatorHostRef.current.sync(h, indicators, held, indicatorTheme(theme));
    const prevVol = lastVolumeRef.current;
    if (!prevVol || prevVol.handle !== h || prevVol.key !== volumeKey) {
      h.setVolume(volumeToSpec(volume));
      // setVolume snaps the collapse scalar to its `enabled`, which would cut a
      // toggle animation short whenever this effect re-runs (a streaming candle, a
      // resize). Hand the in-flight value back; VroomChart's loop drives it from
      // there.
      const collapse = volumeCollapseRef.current;
      if (collapse) h.setVolumeCollapse(collapse.t, collapse.easing);
      lastVolumeRef.current = { handle: h, key: volumeKey };
    }
    const prevPL = lastPriceLinesRef.current;
    if (!prevPL || prevPL.handle !== h || prevPL.key !== priceLinesKey) {
      h.setPriceLines(
        priceLines?.lines.length ? priceLinesToSpec(priceLines) : EMPTY_PRICE_LINES,
      );
      lastPriceLinesRef.current = { handle: h, key: priceLinesKey };
    }
    const prevFP = lastFootprintsRef.current;
    if (!prevFP || prevFP.handle !== h || prevFP.key !== footprintsKey) {
      h.setFootprints(
        footprints?.prints.length ? footprintsToSpec(footprints) : EMPTY_FOOTPRINTS,
      );
      lastFootprintsRef.current = { handle: h, key: footprintsKey };
    }
    // TODO(rn-parity): mirror the web `liquidity` overlay here (setLiquidity +
    // the VroomBand structs in the JSI handle) — web-only for now.
    // A just-started morph is already pushing frames straight to the host sink;
    // this snapshot would land on top of them a frame or two later. The morph's
    // frame 0 is pixel-identical to what's on screen, so there's nothing to show
    // in the meantime anyway.
    if (!morphing) {
      if (onDirtyRef.current) {
        onDirtyRef.current();
      } else {
        const frame = h.render();
        if (onFrameRef.current) {
          if (frame) onFrameRef.current(frame);
        } else {
          setPicture(frame);
        }
      }
    }
    // theme/indicators/volume/priceLines/footprints are represented by their
    // *Key deps. chartType is omitted on purpose: only a fresh handle and the
    // price-line morph capture read it, and a later change belongs to
    // VroomChart's morph.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [candles, showLoadingLine, seriesKey, size.width, size.height, size.pxRatio, explicit, startMs, endMs, defaultCandleWidth, themeKey, theme?.fontData, theme?.badgeFontData, indicatorsKey, volumeKey, priceLinesKey, footprintsKey, startIntervalMorph, startLoadingHandoff, endIntervalMorph, startStreamAnim, settleStream]);

  return {
    handle: handleRef.current,
    picture,
    volumeCollapseRef,
    settleStream,
    indicatorHost: indicatorHostRef.current,
  };
}
