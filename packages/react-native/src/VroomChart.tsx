// VroomChart — Phase 3.
//
// Owns SharedValues driven by:
//   - useChartCore's "initial" frame (when data/size/range change), AND
//   - Pan gesture callbacks that call handle.pan(dx, dy) → a fresh frame.
//
// iOS wraps an SkPicture in-process. Android rasterizes to an SkImage (the
// two Skia copies can't share a picture pointer) so pan/zoom don't serialize
// the scene — and the system typeface — on every frame.
//
// Reanimated 4 + RN-Skia 2/3 propagate SharedValue changes to <Picture>/<Image>
// without a React re-render, so gesture-driven redraws are cheap.
//
// On iOS every frame is drawn on the UI thread (see uiFrameLoop.ts), so the
// core's own animations keep their pace while JS is busy; the JS side only
// changes the core and asks for a frame. Android still draws on JS: its frames
// are rasterized through RN-Skia's JS API, which the UI runtime doesn't have.
// Gestures run on the JS thread for now (`runOnJS: true`).

import React, { useEffect, useLayoutEffect, useRef, useCallback, useState, useMemo } from 'react';
import { PixelRatio, Platform, View, type LayoutChangeEvent } from 'react-native';
import { createTransitionScheduler, type TransitionScheduler } from './transitionScheduler';
import {
  AlphaType,
  Canvas,
  ColorType,
  Image,
  Picture,
  Skia,
  makeRasterImage,
  type SkImage,
  type SkPicture,
} from './skia';
import {
  usePanGesture,
  usePinchGesture,
  useLongPressGesture,
  useTapGesture,
  useSimultaneousGestures,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import { runOnJS, runOnUI, useReducedMotion, useSharedValue } from 'react-native-reanimated';

import { useChartCore } from './useChartCore';
import { useDrawing } from './useDrawing';
import { barsBehindLatest, inferStepMs, latestWindow, scrollStartWindow } from './dataTransitions';
import { ease, easingIndex } from './easing';
import { FLOAT_REDUCE_MOTION, parseColor } from './theme';
import { drawUiFrames, LOOP_IDLE, LOOP_STOPPED } from './uiFrameLoop';
import type { ChartFrame, ChartHandle, CrosshairButtonHit } from './jsi.d';
import type {
  CrosshairButtonConfig,
  CrosshairButtonEvent,
  CrosshairConfig,
  CrosshairEvent,
  CrosshairLineStyle,
  CrosshairMode,
  CrosshairTimeFormat,
  Footprint,
  ScrollToLatestOptions,
  VisibleRange,
  VroomChartProps,
} from './types';
import type { IndicatorHost } from './indicatorHost';
import './jsi.d';

// Mirrors VroomFootprintSide in packages/core/include/vroom/vroom_chart.h.
const FOOTPRINT_SELL = 1;
const FOOTPRINT_BOTH = 2;

function crosshairEvent(
  info: ReturnType<ChartHandle['getCrosshairInfo']>,
  reason: CrosshairEvent['reason'],
  host?: IndicatorHost,
): CrosshairEvent {
  if (!info || reason === 'hide') {
    return {
      active: reason !== 'hide',
      candle: null,
      timeMs: null,
      price: null,
      indicator: null,
      readouts: [],
      reason,
    };
  }
  let indicator: CrosshairEvent['indicator'] = null;
  if (info.indicatorValue != null) {
    const owner = host?.paneAt(info.paneIndex);
    if (owner) indicator = { ...owner, value: info.indicatorValue };
  }
  const candle = info.candle ?? null;
  return {
    active: true,
    candle,
    timeMs: info.timeMs,
    price: info.price,
    indicator,
    readouts: candle && host ? host.readouts(host.indexOf(candle.timeMs)) : [],
    reason,
  };
}

// Unset fields go down as the core's sentinels so it owns the defaults.
function crosshairButtonToSpec(cfg: CrosshairButtonConfig | undefined) {
  return {
    enabled: cfg?.enabled ?? false,
    cornerRadiusPx: cfg?.cornerRadius ?? -1,
    hoverBoost: cfg?.hoverBoost ?? 0,
  };
}

// Mirror VroomCrosshairMode / LineStyle / TimeFormat in packages/core/include/vroom/vroom_chart.h.
const CROSSHAIR_MODES: readonly CrosshairMode[] = ['advanced', 'simple', 'none'];
const CROSSHAIR_LINE_STYLES: readonly CrosshairLineStyle[] = ['dashed', 'dotted', 'solid'];
const CROSSHAIR_TIME_FORMATS: readonly CrosshairTimeFormat[] = ['datetime', 'time', 'date'];

// Folds the `crosshair` prop (mode string or config) over the deprecated
// `crosshairOffset` / `crosshairButton` props. Unset style fields go down as
// the core's sentinels so it owns the per-mode defaults.
function resolveCrosshair(
  prop: VroomChartProps['crosshair'],
  legacyOffset: number | undefined,
  legacyButton: CrosshairButtonConfig | undefined,
): {
  mode: CrosshairMode;
  spec: Parameters<ChartHandle['setCrosshairStyle']>[0];
  offset: number;
  button: CrosshairButtonConfig | undefined;
} {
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

const UI_THREAD_FRAMES = Platform.OS === 'ios';

function isSkImage(frame: ChartFrame): frame is SkImage {
  return typeof (frame as SkImage).getImageInfo === 'function';
}

/**
 * Skia-rendered candlestick chart. Pass OHLCV `candles` and size it via `style`
 * (it fills its parent by default). Pan to scroll, pinch to zoom, drag the
 * price/time axes to rescale, and long-press for the crosshair. Indicator
 * plugins (`indicators`), colors (`theme`), and events (`onCrosshair`,
 * `onViewportChange`) are configured through props.
 *
 * @see {@link VroomChartProps} for the full prop reference.
 */
export function VroomChart(props: VroomChartProps) {
  const {
    candles,
    loading,
    seriesKey,
    width: widthProp,
    height: heightProp,
    style,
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
    reduceMotion: reduceMotionProp,
    theme,
    indicators,
    volume,
    crosshair: crosshairProp,
    crosshairOffset: legacyCrosshairOffset,
    onCrosshair,
    onViewportChange,
    priceLines,
    priceLinesStyle,
    onPriceLineDrag,
    onPriceLineDragEnd,
    onPriceLineClose,
    footprints,
    footprintsStyle,
    onFootprint,
    crosshairButton: legacyCrosshairButton,
    onCrosshairButton,
    chartRef,
    mode,
    tool,
    drawingStyle,
    drawings,
    onDrawingComplete,
    onDrawingChange,
    onSelectionChange,
    onModeChange,
    onDrawingProgress,
    drawingRef,
  } = props;
  const {
    mode: crosshairMode,
    spec: crosshairStyle,
    offset: crosshairOffset,
    button: crosshairButton,
  } = resolveCrosshair(crosshairProp, legacyCrosshairOffset, legacyCrosshairButton);

  // Fill the parent by default: measure via onLayout. Explicit width/height
  // props (if given) win per-axis. Until the first layout, dims are 0 and we
  // render nothing (one frame).
  const [measured, setMeasured] = useState({ width: 0, height: 0 });
  const width = widthProp ?? measured.width;
  const height = heightProp ?? measured.height;

  const applySize = useCallback((layoutWidth: number, layoutHeight: number) => {
    const w = Math.round(layoutWidth);
    const h = Math.round(layoutHeight);
    setMeasured((prev) =>
      prev.width === w && prev.height === h ? prev : { width: w, height: h },
    );
  }, []);
  const onLayout = useCallback(
    (e: LayoutChangeEvent) => applySize(e.nativeEvent.layout.width, e.nativeEvent.layout.height),
    [applySize],
  );
  // The New Architecture measures synchronously, so the first frame can be
  // drawn before the first paint. onLayout alone arrives as an event, which a
  // JS thread busy mounting the rest of a screen can hold back for frames.
  const viewRef = useRef<View>(null);
  useLayoutEffect(() => {
    const view = viewRef.current;
    view?.measureLayout(view, (_x, _y, w, h) => applySize(w, h));
  }, [applySize]);

  // The close button is callback-gated, so whether a handler exists is part of
  // what gets rendered.
  const priceLinesProp = useMemo(
    () =>
      priceLines
        ? {
            lines: priceLines,
            style: priceLinesStyle,
            hasCloseHandler: onPriceLineClose != null,
          }
        : undefined,
    [priceLines, priceLinesStyle, onPriceLineClose],
  );

  const footprintsProp = useMemo(
    () => (footprints ? { prints: footprints, style: footprintsStyle } : undefined),
    [footprints, footprintsStyle],
  );

  // RN-Skia's recorder reads these SharedValues on the UI/render runtime, a
  // beat behind JS-thread writes. If it ever reads null it throws ("Invalid
  // prop value for SkTextBlob received" — RN-Skia's mislabeled SkPicture
  // error), so we seed them and *never* assign null. Android writes the image
  // SV (raster path); iOS writes the picture SV. The unused layer stays a
  // transparent 1×1 so it doesn't cover the other.
  const emptyPicture = useMemo(() => {
    const rec = Skia.PictureRecorder();
    rec.beginRecording(Skia.XYWHRect(0, 0, 1, 1));
    return rec.finishRecordingAsPicture();
  }, []);
  const emptyImage = useMemo(() => {
    const data = Skia.Data.fromBytes(new Uint8Array(4));
    return makeRasterImage(
      {
        width: 1,
        height: 1,
        colorType: ColorType.RGBA_8888,
        alphaType: AlphaType.Premul,
      },
      data,
      4,
    )!;
  }, []);
  const pictureSV = useSharedValue<SkPicture>(emptyPicture);
  const imageSV = useSharedValue<SkImage>(emptyImage);
  const uiLoopState = useSharedValue(LOOP_IDLE);
  // Set once the chart exists, on iOS (see the header).
  const requestUiFrames = useRef<(() => void) | null>(null);
  // Frame-boundary disposal for superseded Android SkImages: JS is the sole writer
  // of `imageSV`, so `currentImageRef` avoids reading a SharedValue from JS, and
  // retired images wait two rAF ticks (at least one full frame interval) before
  // `.dispose()` so RN-Skia's render thread is never reading a freed image even
  // during multi-call JS bursts.
  const currentImageRef = useRef<SkImage | null>(null);
  const retiredNextRef = useRef<SkImage[]>([]);
  const retiredReadyRef = useRef<SkImage[]>([]);
  const disposeRafRef = useRef<number | null>(null);

  const disposeSkImages = useCallback((images: SkImage[]) => {
    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      if (typeof (img as SkImage & { dispose?: () => void }).dispose === 'function') {
        try {
          (img as SkImage & { dispose: () => void }).dispose();
        } catch {}
      }
    }
  }, []);

  const scheduleDisposeFlush = useCallback(() => {
    if (disposeRafRef.current != null) return;
    disposeRafRef.current = requestAnimationFrame(() => {
      disposeRafRef.current = null;
      const ready = retiredReadyRef.current;
      if (ready.length > 0) {
        retiredReadyRef.current = [];
        disposeSkImages(ready);
      }
      if (retiredNextRef.current.length > 0) {
        retiredReadyRef.current = retiredNextRef.current;
        retiredNextRef.current = [];
        scheduleDisposeFlush();
      }
    });
  }, [disposeSkImages]);

  useEffect(() => {
    return () => {
      if (disposeRafRef.current != null) {
        cancelAnimationFrame(disposeRafRef.current);
        disposeRafRef.current = null;
      }
      const stale = [
        ...retiredReadyRef.current.splice(0),
        ...retiredNextRef.current.splice(0),
      ];
      const current = currentImageRef.current;
      currentImageRef.current = null;
      imageSV.value = emptyImage;
      if (current && current !== emptyImage) stale.push(current);
      if (stale.length > 0) {
        setTimeout(() => disposeSkImages(stale), 100);
      }
    };
  }, [imageSV, emptyImage, disposeSkImages]);

  // Crosshair plus button. Open = the crosshair is pinned and the host's menu
  // is up. Refs, so applyFrame (which every gesture calls) can read them
  // without re-subscribing. `plusLast` is the geometry last reported, so a
  // frame only fires 'move' on a real change.
  const plusOpen = useRef(false);
  // Mirrors plusOpen for the UI thread, whose frames re-anchor the menu too.
  const plusOpenSV = useSharedValue(false);
  const plusLast = useRef<CrosshairButtonHit | null>(null);
  const plusHandle = useRef<ChartHandle | null>(null);
  const onCrosshairButtonRef = useRef(onCrosshairButton);
  onCrosshairButtonRef.current = onCrosshairButton;

  const closePlusRef = useRef<(redraw?: boolean) => void>(() => {});
  const closePlus = useCallback(() => closePlusRef.current(), []);
  const plusEvent = useCallback(
    (reason: CrosshairButtonEvent['reason'], hit: CrosshairButtonHit | null): CrosshairButtonEvent => ({
      open: reason !== 'close',
      reason,
      price: hit?.price ?? null,
      timeMs: hit?.timeMs ?? null,
      button: hit
        ? { left: hit.left, top: hit.top, right: hit.right, bottom: hit.bottom }
        : null,
      pane: hit?.pane ?? null,
      close: closePlus,
    }),
    [closePlus],
  );

  // Re-anchors the host's menu whenever a frame moved the pinned button (a
  // live tick re-fitting the price axis, a resize); closes it if it's gone.
  const reanchorPlus = useCallback(
    () => {
      if (!plusOpen.current) return;
      const hit = plusHandle.current?.getCrosshairButton() ?? null;
      if (!hit) {
        closePlusRef.current();
        return;
      }
      const prev = plusLast.current;
      if (
        prev &&
        prev.left === hit.left &&
        prev.top === hit.top &&
        prev.right === hit.right &&
        prev.bottom === hit.bottom &&
        prev.price === hit.price
      ) {
        return;
      }
      plusLast.current = hit;
      onCrosshairButtonRef.current?.(plusEvent('move', hit));
    },
    [plusEvent],
  );

  // Every frame goes through here. With UI-thread frames the one rendered on
  // JS is dropped and the UI thread draws the core as it is now instead, so
  // the SharedValues only ever have one writer and never step back a frame.
  // What scrollToLatest and the away check measure against, read at frame time.
  const candleStepMs = useMemo(() => inferStepMs(candles), [candles]);
  const latestRef = useRef({ candles, awayBars: props.awayFromLatestBars, stepMs: candleStepMs });
  latestRef.current = { candles, awayBars: props.awayFromLatestBars, stepMs: candleStepMs };
  const onAwayRef = useRef(props.onAwayFromLatestChange);
  onAwayRef.current = props.onAwayFromLatestChange;
  const awayRef = useRef(false);
  // The core handle for callbacks declared before useChartCore hands it over.
  const coreHandle = useRef<ChartHandle | null>(null);

  // Runs on every frame, since any of them can have moved the window, and
  // reports a flip.
  const checkAway = useCallback(() => {
    if (!onAwayRef.current) return;
    const h = coreHandle.current;
    if (!h) return;
    const { candles: c, awayBars, stepMs } = latestRef.current;
    if (stepMs == null || c.length === 0) return;
    const away =
      barsBehindLatest(h.getVisibleRange(), c[c.length - 1].timeMs, stepMs) >= (awayBars ?? 1);
    if (away === awayRef.current) return;
    awayRef.current = away;
    onAwayRef.current(away);
  }, []);

  const renderPendingRef = useRef(false);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      renderPendingRef.current = false;
    };
  }, []);

  const applyFrame = useCallback(
    (frame: ChartFrame | null) => {
      if (requestUiFrames.current) {
        renderPendingRef.current = false;
        requestUiFrames.current();
      } else if (!frame) {
        return;
      } else {
        renderPendingRef.current = false;
        if (isSkImage(frame)) {
          const prev = currentImageRef.current;
          currentImageRef.current = frame;
          imageSV.value = frame;
          if (prev && prev !== emptyImage && prev !== frame) {
            retiredNextRef.current.push(prev);
            scheduleDisposeFlush();
          }
        } else {
          pictureSV.value = frame;
        }
      }
      reanchorPlus();
      checkAway();
    },
    [imageSV, pictureSV, emptyImage, scheduleDisposeFlush, reanchorPlus, checkAway],
  );

  // Coalesces multiple prop-sync effects in the same React commit (e.g., 8 effects
  // on initial mount) into a single render on both iOS and Android, and skips
  // JS-thread handle.render() on iOS where the UI worklet renders and drives its
  // own animation loop.
  const requestRender = useCallback(() => {
    if (renderPendingRef.current) return;
    renderPendingRef.current = true;
    Promise.resolve().then(() => {
      if (!renderPendingRef.current || !mountedRef.current) return;
      renderPendingRef.current = false;
      if (requestUiFrames.current) {
        requestUiFrames.current();
        reanchorPlus();
        checkAway();
        return;
      }
      const h = coreHandle.current;
      if (!h) return;
      const frame = h.render();
      if (frame) applyFrame(frame);
      maybeStartAnimRef.current();
    });
  }, [applyFrame, reanchorPlus, checkAway]);

  // Immediate frame presentation (for rAF loops and gesture callbacks): skips
  // JS-thread handle.render() on iOS, renders synchronously on Android.
  const presentNow = useCallback(() => {
    if (requestUiFrames.current) {
      requestUiFrames.current();
      reanchorPlus();
      checkAway();
      return;
    }
    const h = coreHandle.current;
    if (!h) return;
    const frame = h.render();
    if (frame) applyFrame(frame);
  }, [applyFrame, reanchorPlus, checkAway]);

  // An OS reduced-motion preference, or the `reduceMotion` prop, snaps every
  // transition, the way prefers-reduced-motion does on web.
  const osReduceMotion = useReducedMotion();
  const reduceMotion = osReduceMotion || reduceMotionProp === true;

  // The interval morph starts inside the data effect (it needs the pre-swap
  // capture) but repaints every frame, so it writes straight into the SV rather
  // than through React state — the same bypass the gesture handlers use.
  const maybeStartAnimRef = useRef<() => void>(() => {});
  const onFrame = useCallback(
    (p: ChartFrame) => {
      applyFrame(p);
      maybeStartAnimRef.current();
    },
    [applyFrame],
  );

  const { handle, picture, volumeCollapseRef, settleStream, indicatorHost } = useChartCore(
    candles,
    { width, height, pxRatio: PixelRatio.get() },
    visibleRange,
    defaultCandleWidth,
    chartType,
    theme,
    volume,
    priceLinesProp,
    footprintsProp,
    {
      seriesKey,
      transitionMs,
      transitionEasing,
      intervalTransition,
      streamTransition,
      streamTransitionMs,
      reduceMotion,
      onFrame,
      onDirty: requestRender,
      uiThreadFrames: UI_THREAD_FRAMES,
    },
    loading,
    indicators,
  );
  coreHandle.current = handle;

  const uiFrames = useMemo(() => {
    if (!handle || !UI_THREAD_FRAMES) return null;
    // The worklet captures `handle` by reference: both runtimes reach the same
    // core, which serializes their calls (see VroomChartHostObject.h).
    const present = (frame: ChartFrame) => {
      'worklet';
      pictureSV.value = frame as SkPicture;
      if (plusOpenSV.value) runOnJS(reanchorPlus)();
    };
    return runOnUI(() => {
      'worklet';
      drawUiFrames(handle, uiLoopState, present);
    });
  }, [handle, pictureSV, plusOpenSV, uiLoopState, reanchorPlus]);
  requestUiFrames.current = uiFrames;
  useEffect(() => handle?.setGestureFrames(!uiFrames), [handle, uiFrames]);
  // A hidden <Activity> (or StrictMode's effect replay) runs this cleanup but
  // keeps the chart, so the setup has to reopen the loop for when it shows
  // again. The canvas is remounted then too: its native view was torn down
  // while hidden, and Skia drops the recording a revealed canvas sends before
  // that view is recreated.
  const [canvasKey, setCanvasKey] = useState(0);
  const wasHidden = useRef(false);
  useLayoutEffect(() => {
    uiLoopState.value = LOOP_IDLE;
    if (wasHidden.current) {
      wasHidden.current = false;
      setCanvasKey((key) => key + 1);
    }
    return () => {
      uiLoopState.value = LOOP_STOPPED;
      wasHidden.current = true;
    };
  }, [uiLoopState]);

  // Same condition useChartCore draws the line on: a refresh that still has
  // data keeps the chart interactive. Every gesture below is gated on this —
  // there's nothing to pan, zoom or inspect while the line is up, and a
  // crosshair reading prices off a placeholder walk would be actively wrong.
  const showLoadingLine = loading === true && candles.length === 0;

  // `redraw` is false for callers that render a frame of their own right after.
  closePlusRef.current = (redraw = true) => {
    if (!handle || !plusOpen.current) return;
    plusOpen.current = false;
    plusOpenSV.value = false;
    plusLast.current = null;
    handle.setCrosshairButtonState(false, false);
    if (redraw) {
      presentNow();
    }
    onCrosshairButtonRef.current?.(plusEvent('close', null));
  };
  plusHandle.current = handle;

  const openPlus = () => {
    if (!handle || plusOpen.current) return;
    plusOpen.current = true;
    plusOpenSV.value = true;
    handle.setCrosshairButtonState(false, true);
    const hit = handle.getCrosshairButton();
    plusLast.current = hit;
    presentNow();
    onCrosshairButtonRef.current?.(plusEvent('open', hit));
  };

  const crosshairButtonKey = crosshairButton ? JSON.stringify(crosshairButton) : '';
  useEffect(() => {
    if (!handle) return;
    handle.setCrosshairButton(crosshairButtonToSpec(crosshairButton));
    if (!crosshairButton?.enabled) closePlusRef.current(false);
    requestRender();
    // crosshairButton tracked via crosshairButtonKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handle, crosshairButtonKey, requestRender]);

  const crosshairStyleKey = JSON.stringify(crosshairStyle);
  useEffect(() => {
    if (!handle) return;
    handle.setCrosshairStyle(crosshairStyle);
    requestRender();
    // crosshairStyle tracked via crosshairStyleKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handle, crosshairStyleKey, requestRender]);

  useEffect(() => {
    closePlusRef.current();
  }, [seriesKey]);

  // When the crosshair is showing, pan moves it (instead of scrolling) and
  // pinch is disabled. A ref (not state) so gesture callbacks read it
  // synchronously without re-subscribing. Tap dismisses it.
  const crosshairActive = useRef(false);

  // Whether a footprint badge is currently open, so a tap that misses every badge
  // knows whether it has a tooltip to dismiss. A ref for the same reason as
  // crosshairActive: gesture callbacks read it synchronously.
  const footprintActive = useRef(false);
  // Backs chartRef's dismissFootprint. The dismissal is defined further down,
  // next to the gestures that also call it, and assigned each render.
  const dismissFootprintRef = useRef<(redraw?: boolean) => void>(() => {});
  const hostDismissFootprint = useCallback(() => dismissFootprintRef.current(), []);

  // The slot, price and indicator value last reported through onCrosshair, so
  // a drag fires 'move' only when one of them changes rather than every frame.
  // Null while the crosshair is hidden.
  const lastCrosshairKey = useRef<string | null>(null);

  useEffect(() => {
    if (crosshairMode !== 'none' || !handle || !crosshairActive.current) return;
    closePlusRef.current(false);
    crosshairActive.current = false;
    const ch = handle.clearCrosshair();
    applyFrame(ch);
    lastCrosshairKey.current = null;
    onCrosshair?.(crosshairEvent(null, 'hide'));
  }, [crosshairMode, handle, applyFrame, onCrosshair]);

  // Momentum scroll. After Pan ends with non-trivial velocity, we run a RAF
  // loop that calls handle.pan(dx, 0) each frame with an exponentially
  // decaying velocity. A new pan (or unmount) cancels the loop.
  const decayRaf = useRef<number | null>(null);
  const cancelDecay = useCallback(() => {
    if (decayRaf.current != null) {
      cancelAnimationFrame(decayRaf.current);
      decayRaf.current = null;
    }
  }, []);
  useEffect(() => cancelDecay, [cancelDecay]);

  // Axis-label fade animation loop. When a gesture changes which labels are
  // active, the C++ side starts ramping their opacities. We keep calling
  // render() on every frame until handle.isAnimating() returns false. The
  // loop is started by gesture callbacks (and the momentum tick) after they
  // update the picture, and self-stops when fades settle. Android only: on iOS
  // the UI thread runs it (uiFrameLoop.ts).
  const animRaf = useRef<number | null>(null);
  const transitionsRef = useRef<TransitionScheduler | null>(null);
  const animTick = useCallback(() => {
    animRaf.current = null;
    if (!handle || transitionsRef.current?.isActive()) return;
    const next = handle.render();
    if (next) applyFrame(next);
    if (handle.isAnimating()) {
      animRaf.current = requestAnimationFrame(animTick);
    }
  }, [handle, applyFrame]);
  const maybeStartAnim = useCallback(() => {
    if (animRaf.current != null || transitionsRef.current?.isActive()) return;
    if (!handle?.isAnimating()) return;
    if (uiFrames) uiFrames();
    else animRaf.current = requestAnimationFrame(animTick);
  }, [handle, animTick, uiFrames]);
  maybeStartAnimRef.current = maybeStartAnim;
  const transitions = useMemo(() => {
    if (!handle) return null;
    return createTransitionScheduler(
      () => {
        presentNow();
      },
      () => {
        maybeStartAnimRef.current();
      },
    );
  }, [handle, presentNow]);
  transitionsRef.current = transitions;
  useEffect(() => () => transitions?.cancelAll(), [transitions]);
  useEffect(() => {
    return () => {
      if (animRaf.current != null) {
        cancelAnimationFrame(animRaf.current);
        animRaf.current = null;
      }
    };
  }, []);

  // Glide back to the newest candle. Like the stream slide, it gets out of the
  // way as soon as anything else moves the window — a pan, a pinch, momentum —
  // and it re-aims every frame so a bar landing mid-glide doesn't leave it a
  // slot short.
  const scrollRaf = useRef<number | null>(null);
  const cancelScroll = useCallback(() => {
    if (scrollRaf.current != null) {
      cancelAnimationFrame(scrollRaf.current);
      scrollRaf.current = null;
    }
  }, []);
  useEffect(() => cancelScroll, [cancelScroll]);
  const scrollToLatest = useCallback(
    (options?: ScrollToLatestOptions) => {
      if (!handle) return;
      const targetFor = (): VisibleRange | null => {
        const { candles: c } = latestRef.current;
        const stepMs = inferStepMs(c);
        if (stepMs == null) return null;
        const futureMs = Math.max(0, indicatorHost.futureBars()) * stepMs;
        return latestWindow(handle.getVisibleRange(), c[c.length - 1].timeMs, stepMs, futureMs);
      };
      const target = targetFor();
      if (!target) return;
      cancelScroll();
      cancelDecay();
      settleStream();
      handle.resetPriceScale();
      const paint = () => {
        presentNow();
        maybeStartAnim();
      };
      const durationMs = Math.max(0, options?.durationMs ?? 500);
      if (options?.animated === false || durationMs === 0 || reduceMotion) {
        handle.setVisibleRange(target.startMs, target.endMs);
        paint();
        onViewportChange?.(0, 0);
        return;
      }
      const easing = options?.easing ?? 'ease-out';
      const from = scrollStartWindow(handle.getVisibleRange(), target);
      let applied: VisibleRange | null = null;
      const start = performance.now();
      const step = () => {
        if (applied) {
          const w = handle.getVisibleRange();
          if (w.startMs !== applied.startMs || w.endMs !== applied.endMs) {
            scrollRaf.current = null;
            return;
          }
        }
        const to = targetFor() ?? target;
        const p = Math.min(1, (performance.now() - start) / durationMs);
        const e = p < 1 ? ease(easing, p) : 1;
        applied = {
          startMs: Math.round(from.startMs + (to.startMs - from.startMs) * e),
          endMs: Math.round(from.endMs + (to.endMs - from.endMs) * e),
        };
        handle.setVisibleRange(applied.startMs, applied.endMs);
        paint();
        if (p < 1) {
          scrollRaf.current = requestAnimationFrame(step);
        } else {
          scrollRaf.current = null;
          onViewportChange?.(0, 0);
        }
      };
      scrollRaf.current = requestAnimationFrame(step);
    },
    [handle, indicatorHost, cancelScroll, cancelDecay, settleStream, applyFrame, maybeStartAnim, reduceMotion, onViewportChange],
  );
  useEffect(() => {
    if (!chartRef || !handle) return;
    chartRef.current = { scrollToLatest, dismissFootprint: hostDismissFootprint };
    return () => {
      chartRef.current = null;
    };
  }, [chartRef, handle, scrollToLatest, hostDismissFootprint]);

  // Sync the initial picture from useChartCore into the SV whenever it
  // refreshes (data load, size change, externally-controlled range change).
  // Only ever assign a non-null picture (see emptyPicture note above).
  //
  // Sits below maybeStartAnim so it can kick the loop: it's the only path a
  // non-gesture change has into it, which is what a theme that turns the line-tip
  // pulse on needs — otherwise the ring wouldn't move until you touched the
  // chart.
  useEffect(() => {
    if (picture) applyFrame(picture);
    maybeStartAnim();
  }, [picture, applyFrame, maybeStartAnim]);

  // Candle↔line morph. When `chartType` changes we drive the core per-frame with
  // a (collapse, fade) blend and push a fresh picture into the SV each frame — the
  // JS side owns the eased clock (see plan). A fresh handle snaps to the target;
  // transitionMs=0 snaps. Mirrors the web driver in react/src/useChartCore.ts.
  const morphFade = useRef<number | null>(null);
  const morphHandle = useRef<typeof handle>(null);
  // In a ref so changing the curve mid-animation doesn't restart the clock.
  const easingRef = useRef(transitionEasing);
  easingRef.current = transitionEasing;
  useEffect(() => {
    if (!handle || !transitions) return undefined;
    const target = chartType === 'line' ? 1 : 0;

    // Every exit below hands off to maybeStartAnim. Landing in line mode turns
    // tip_pulse_active() on, and the pulse only moves while that loop is
    // requeueing frames — this loop's own clock stops here. Without the handoff
    // the ring sits frozen until some gesture happens to restart the other loop.
    // It no-ops when a frame is already queued or nothing is animating, so
    // landing in candle mode costs nothing.

    // Fresh handle (first load / recreate): snap, don't animate.
    if (morphHandle.current !== handle || morphFade.current == null) {
      morphHandle.current = handle;
      morphFade.current = target;
      handle.setChartType(target);
      requestRender();
      maybeStartAnim();
      return undefined;
    }
    if (morphFade.current === target) {
      maybeStartAnim();
      return undefined;
    }

    transitions.cancel('morph');
    const dur = Math.max(0, transitionMs ?? 300);
    // Reduced motion lands the chart type at once, like transitionMs={0}.
    if (dur === 0 || reduceMotion) {
      morphFade.current = target;
      handle.setChartType(target);
      requestRender();
      maybeStartAnim();
      return undefined;
    }

    const from = morphFade.current;
    let startTs: number | null = null;
    transitions.start('morph', (now) => {
      if (startTs == null) startTs = now;
      const prog = Math.min(1, (now - startTs) / dur);
      if (prog < 1) {
        const fade = from + (target - from) * ease(easingRef.current, prog);
        morphFade.current = fade;
        handle.setMorph(fade, fade);
        return true;
      }
      morphFade.current = target;
      handle.setChartType(target); // lock the exact endpoint
      return false;
    });

    return () => {
      transitions.cancel('morph');
    };
    // maybeStartAnim is memoized on [handle, animTick] and animTick on
    // [handle, applyFrame], both already deps here — so it adds no new restarts
    // of this clock.
  }, [handle, transitions, chartType, transitionMs, reduceMotion, requestRender, maybeStartAnim]);

  useEffect(() => {
    if (!handle) return;
    handle.setPriceScaleMode(priceScaleMode === 'log' ? 1 : 0);
    requestRender();
  }, [handle, priceScaleMode, requestRender]);

  // The core paces the axis-label fades and the tip pulse itself, so it needs
  // the flag too rather than just the host-driven animations above.
  useEffect(() => {
    if (!handle) return;
    handle.setFloat(FLOAT_REDUCE_MOTION, reduceMotion ? 1 : 0);
    requestRender();
  }, [handle, reduceMotion, requestRender]);

  useEffect(() => {
    if (!handle) return;
    handle.setAutoscaleY(autoscaleY === true, !reduceMotion);
    requestRender();
  }, [handle, autoscaleY, reduceMotion, requestRender]);

  // Volume-bar collapse. The core staggers the bars itself — tallest falling
  // first, all landing together — so unlike the loop above this one hands it
  // *linear* progress plus the curve; pre-easing here would compound the two.
  // Hiding drives 0→1, revealing 1→0, which is the same cascade backwards.
  // Mirrors the web driver in react/src/useChartCore.ts.
  const volumeHandle = useRef<typeof handle>(null);
  useEffect(() => {
    if (!handle || !transitions) return undefined;
    const target = (volume?.enabled ?? true) ? 0 : 1;
    const easing = easingIndex(easingRef.current);

    // Fresh handle (first load / recreate): the data effect's setVolume already
    // snapped it, so a chart that mounts with bars doesn't animate them in.
    // Every exit below hands off to maybeStartAnim, for the same reason the
    // morph loop does: this clock stops here, and anything the core is still
    // animating (the line-tip pulse) needs the other loop requeueing frames.
    if (volumeHandle.current !== handle || volumeCollapseRef.current == null) {
      volumeHandle.current = handle;
      volumeCollapseRef.current = { t: target, easing };
      maybeStartAnim();
      return undefined;
    }
    if (volumeCollapseRef.current.t === target) {
      maybeStartAnim();
      return undefined;
    }

    transitions.cancel('volume');

    const dur = Math.max(0, transitionMs ?? 300);
    if (dur === 0 || reduceMotion) {
      volumeCollapseRef.current = { t: target, easing };
      handle.setVolumeCollapse(target, easing);
      requestRender();
      maybeStartAnim();
      return undefined;
    }

    // From wherever the last frame left off, so toggling mid-flight reverses
    // instead of jumping. A partial trip covers less ground in the same time.
    const from = volumeCollapseRef.current.t;
    let startTs: number | null = null;
    transitions.start('volume', (now) => {
      if (startTs == null) startTs = now;
      const prog = Math.min(1, (now - startTs) / dur);
      const t = prog < 1 ? from + (target - from) * prog : target;
      const kind = easingIndex(easingRef.current);
      volumeCollapseRef.current = { t, easing: kind };
      handle.setVolumeCollapse(t, kind);
      return prog < 1;
    });

    return () => {
      transitions.cancel('volume');
    };
  }, [
    handle,
    transitions,
    volume?.enabled,
    transitionMs,
    reduceMotion,
    requestRender,
    volumeCollapseRef,
    maybeStartAnim,
  ]);

  // Axis-strip collapse. Unlike the volume bars there is no per-element stagger
  // for the core to distribute, so this pre-eases in JS and hands over the eased
  // scalar. Both axes ride one clock so toggling them together stays in step.
  // This one moves the *layout* — the plot reflows into the reclaimed space
  // every frame. Mirrors the web driver in react/src/useChartCore.ts.
  const axisHandle = useRef<typeof handle>(null);
  const axisCollapse = useRef<{ y: number; x: number } | null>(null);
  const showYAxis = theme?.showYAxis ?? true;
  const showXAxis = theme?.showXAxis ?? true;
  useEffect(() => {
    if (!handle || !transitions) return undefined;
    const targetY = showYAxis ? 0 : 1;
    const targetX = showXAxis ? 0 : 1;

    // Fresh handle (first load / recreate): snap, so a chart that mounts with an
    // axis already hidden doesn't play it out.
    if (axisHandle.current !== handle || axisCollapse.current == null) {
      axisHandle.current = handle;
      axisCollapse.current = { y: targetY, x: targetX };
      handle.setAxisCollapse(targetY, targetX);
      requestRender();
      maybeStartAnim();
      return undefined;
    }

    const fromY = axisCollapse.current.y;
    const fromX = axisCollapse.current.x;
    if (fromY === targetY && fromX === targetX) {
      maybeStartAnim();
      return undefined;
    }

    transitions.cancel('axis');

    const dur = Math.max(0, transitionMs ?? 300);
    if (dur === 0 || reduceMotion) {
      axisCollapse.current = { y: targetY, x: targetX };
      handle.setAxisCollapse(targetY, targetX);
      requestRender();
      maybeStartAnim();
      return undefined;
    }

    // From wherever the last frame left off, so toggling mid-flight reverses
    // instead of jumping.
    let startTs: number | null = null;
    transitions.start('axis', (now) => {
      if (startTs == null) startTs = now;
      const prog = Math.min(1, (now - startTs) / dur);
      const e = ease(easingRef.current, prog);
      const y = prog < 1 ? fromY + (targetY - fromY) * e : targetY;
      const x = prog < 1 ? fromX + (targetX - fromX) * e : targetX;
      axisCollapse.current = { y, x };
      handle.setAxisCollapse(y, x);
      return prog < 1;
    });

    return () => {
      transitions.cancel('axis');
    };
  }, [
    handle,
    transitions,
    showYAxis,
    showXAxis,
    transitionMs,
    reduceMotion,
    requestRender,
    maybeStartAnim,
  ]);

  // Classifies a touch point into the candle area vs. an axis strip. Axis
  // strips always own their gesture (scale price/time) and take priority over
  // the crosshair: an axis touch never opens, moves, or dismisses it.
  const hitAxis = useCallback(
    (x: number, y: number): 'chart' | 'price-axis' | 'time-axis' | 'indicator' => {
      if (!handle) return 'chart';
      const { yAxisWidth, xAxisHeight, indicatorHeight } =
        handle.getAxisMetrics();
      if (x > width - yAxisWidth) return 'price-axis';
      if (y > height - xAxisHeight) return 'time-axis';
      // The indicator pane sits just above the time-axis strip. A drag here
      // scrolls the candles horizontally (no vertical price change).
      if (indicatorHeight > 0 && y > height - xAxisHeight - indicatorHeight) {
        return 'indicator';
      }
      return 'chart';
    },
    [handle, width, height],
  );

  // Hit-tests the price lines at a touch point, resolving the core's index back
  // to the line it belongs to. Null when nothing was hit.
  const hitPriceLine = useCallback(
    (x: number, y: number) => {
      if (!handle || !priceLines?.length) return null;
      const hit = handle.hitTestPriceLine(x, y);
      const line = hit ? priceLines[hit.index] : undefined;
      return hit && line ? { index: hit.index, part: hit.part, line } : null;
    },
    [handle, priceLines],
  );

  const drawing = useDrawing({
    handle,
    width,
    height,
    applyFrame,
    hitAxis,
    showCursorCrosshair: crosshairMode !== 'none',
    mode,
    tool,
    drawingStyle,
    drawings,
    onDrawingComplete,
    onDrawingChange,
    onSelectionChange,
    onModeChange,
    onDrawingProgress,
    drawingRef,
  });

  // A drawing tool takes the chart area over, so a press crosshair that was up
  // goes away rather than sitting under the draw cursor.
  const drawActive = drawing.drawActive;
  useEffect(() => {
    if (!drawActive || !crosshairActive.current) return;
    closePlusRef.current(false);
    crosshairActive.current = false;
    lastCrosshairKey.current = null;
    onCrosshair?.(crosshairEvent(null, 'hide'));
  }, [drawActive, onCrosshair]);

  // A price line being dragged vertically: its core index, its id, and the last
  // previewed price (the payload for the drop).
  const priceDrag = useRef<{ index: number; id: string; price: number } | null>(
    null,
  );

  // Pan routes to different C++ mutators depending on where it started: the
  // candle area (chart scroll / crosshair move), the y-axis strip (price
  // scale), the x-axis strip (time scale), the indicator pane (horizontal
  // scroll only), a draggable price line, or the drawing layer (placing a
  // drawing, or editing the selected one). We classify on activation.
  const panMode = useRef<
    'chart' | 'price-axis' | 'time-axis' | 'indicator' | 'price-line' | 'drawing'
  >('chart');

  // Whether the double tap below began on the price-axis strip. A drag or a
  // second finger clears it: the tap recognizer tolerates both, and neither a
  // tap followed by a quick drag nor a quick pinch there is a double tap.
  const axisTapBegan = useRef(false);

  // Closes an open footprint tooltip. Any viewport change slides the candles out
  // from under it and the crosshair replaces it outright, so the host is told to
  // take it down rather than left holding a position the badge has moved away
  // from. `redraw` is false for callers that render a frame of their own right
  // after — on Android that render rasterizes pixels, so the duplicate is worth
  // skipping.
  const dismissFootprint = (redraw = true) => {
    if (!handle || !footprintActive.current) return;
    footprintActive.current = false;
    handle.setFootprintHover(0, -1);
    if (redraw) {
      const frame = handle.render();
      if (frame) applyFrame(frame);
    }
    onFootprint?.({
      active: false,
      reason: 'hide',
      side: null,
      timeMs: null,
      footprints: [],
      badge: null,
      pane: null,
    });
  };
  dismissFootprintRef.current = dismissFootprint;

  const pan = usePanGesture({
    enabled: !showLoadingLine,
    runOnJS: true,
    maxPointers: 1, // don't fight Pinch's two-finger gesture
    // Where the finger first landed: activation only fires once it has moved a
    // few px, and hit-testing a drawing handle needs the original spot.
    onBegin: (e) => {
      drawing.panBegin(e.x, e.y);
    },
    onActivate: (e) => {
      cancelDecay();
      drawing.noteDrag();
      // Any drag closes the menu: it moves either the viewport or the crosshair
      // out from under it.
      closePlusRef.current();
      // Always classify — an axis drag controls the axis even while the
      // crosshair is up. Only a chart-area drag interacts with the crosshair.
      panMode.current = hitAxis(e.x, e.y);
      // A drag is not a tap, wherever it started.
      axisTapBegan.current = false;
      // A draggable price line takes the drag over from the chart. Seeding the
      // preview at the committed price puts the label in drag styling before the
      // first move, so the grab registers immediately.
      priceDrag.current = null;
      // A drawing tool owns chart-area drags; otherwise a drag that starts on
      // the selected drawing reshapes or moves it.
      if (panMode.current === 'chart' && !crosshairActive.current && drawing.panStart(e.x, e.y)) {
        panMode.current = 'drawing';
        return;
      }
      if (handle && panMode.current === 'chart' && !crosshairActive.current) {
        const pl = hitPriceLine(e.x, e.y);
        if (pl && pl.part === 0) {
          panMode.current = 'price-line';
          priceDrag.current = { index: pl.index, id: pl.line.id, price: pl.line.price };
          handle.setPriceLineDrag(pl.index, pl.line.price);
          const p = handle.render();
          if (p) applyFrame(p);
        }
      }
      // Every mode but a price-line drag moves the viewport, and this one call
      // covers the momentum fling too — decay only ever starts from a pan that
      // already began here.
      if (panMode.current !== 'price-line') dismissFootprint();
    },
    onUpdate: (e) => {
      if (!handle) return;
      if (panMode.current === 'drawing') {
        drawing.panMove(e);
        return;
      }
      let next: ReturnType<typeof handle.pan> = null;
      if (panMode.current === 'price-axis') {
        next = handle.scalePriceAxis(e.changeY);
      } else if (panMode.current === 'time-axis') {
        next = handle.scaleTimeAxis(e.changeX);
      } else if (panMode.current === 'indicator' && !crosshairActive.current) {
        // Drag in an indicator pane scrolls the candles horizontally only —
        // no vertical price slide (the pane's scale is fixed).
        next = handle.pan(e.changeX, 0);
      } else if (panMode.current === 'price-line') {
        // Preview the price under the finger; nothing is committed until the drop.
        const g = priceDrag.current;
        if (!g) return;
        const c = handle.coordAt(e.x, e.y);
        if (!c) return;
        g.price = c.price;
        handle.setPriceLineDrag(g.index, c.price);
        onPriceLineDrag?.(g.id, c.price);
        next = handle.render();
      } else if (crosshairActive.current) {
        // Chart area or an indicator pane + crosshair up → the drag moves the
        // crosshair instead of scrolling. Vertical line tracks the finger x; the
        // dot/horizontal line stay lifted `crosshairOffset` px above the
        // fingertip, and read whichever pane they land in.
        const ch = handle.setCrosshair(e.x, e.y - crosshairOffset);
        applyFrame(ch);
        // The line follows the finger every frame (above), but only notify the
        // host when what it reports changes: the slot (which has a timeMs even
        // in the empty space ahead of the last candle), the price, or the
        // pane and its value.
        const ev = crosshairEvent(handle.getCrosshairInfo(), 'move', indicatorHost);
        const key = `${ev.timeMs}|${ev.price}|${ev.indicator?.value ?? ''}|${ev.indicator?.indicatorId ?? ''}:${ev.indicator?.paneId ?? ''}`;
        if (key !== lastCrosshairKey.current) {
          lastCrosshairKey.current = key;
          onCrosshair?.(ev);
        }
        return;
      } else {
        // Chart area: 1-finger drag translates both axes. Horizontal
        // component scrolls time, vertical component slides price bounds
        // (axes follow). Diagonal works naturally.
        next = handle.translate(e.changeX, e.changeY);
      }
      applyFrame(next);
      maybeStartAnim();
      if (panMode.current !== 'price-line') drawing.afterViewportChange();
    },
    onDeactivate: (e) => {
      if (!handle) return;
      if (panMode.current === 'drawing') {
        drawing.panEnd();
        return;
      }
      // Price-line drop. The preview always clears here: the line is a controlled
      // prop, so it only really moves once the host restates it — which means a
      // rejected (or ignored) move reverts on its own.
      if (panMode.current === 'price-line') {
        const g = priceDrag.current;
        priceDrag.current = null;
        handle.setPriceLineDrag(-1, 0);
        const p = handle.render();
        if (p) applyFrame(p);
        if (g) onPriceLineDragEnd?.(g.id, g.price);
        return;
      }
      // A chart-area drag with the crosshair up just moved the crosshair —
      // nothing about the viewport changed, and no momentum.
      if (panMode.current === 'chart' && crosshairActive.current) return;
      onViewportChange?.(0, 0);

      // Axis drags don't get momentum — they're a precise size adjustment.
      // Chart and indicator-pane drags both get horizontal fling momentum.
      if (panMode.current !== 'chart' && panMode.current !== 'indicator') return;

      let velocity = e.velocityX;  // px/s
      const MIN_LAUNCH = 80;       // ignore tiny flicks
      const MIN_STOP = 8;          // px/s — stop threshold
      const HALF_LIFE_S = 0.35;    // velocity halves every 0.35s
      if (Math.abs(velocity) < MIN_LAUNCH || reduceMotion) return;

      let lastTime = performance.now();
      const tick = () => {
        const now = performance.now();
        const dt = (now - lastTime) / 1000;
        lastTime = now;

        // Frame-time-independent exponential decay.
        velocity *= Math.pow(0.5, dt / HALF_LIFE_S);
        const dx = velocity * dt;
        const next = handle.pan(dx, 0);
        applyFrame(next);
        maybeStartAnim();
        drawing.afterViewportChange();

        if (Math.abs(velocity) > MIN_STOP) {
          decayRaf.current = requestAnimationFrame(tick);
        } else {
          decayRaf.current = null;
        }
      };
      decayRaf.current = requestAnimationFrame(tick);
    },
  });

  // Directional pinch. A single Pinch scale is uniform, so we read the two
  // touch points and track their horizontal/vertical spans independently: a
  // vertical pinch scales price (y), a horizontal pinch scales the time window
  // (x), and a diagonal pinch does both. An axis whose initial span is tiny
  // (fingers ~collinear on that axis) is left alone.
  // Lock the scalable axes at gesture start by orientation: an axis only
  // scales if its initial span is meaningful AND at least AXIS_RATIO of the
  // other axis. This keeps a vertical pinch from ever touching x (and vice
  // versa) — critical because during a vertical pinch the fingers' x-coords
  // drift and cross, sending spanX through ~0 and otherwise exploding frameX.
  const MIN_SPAN = 24;     // px — minimum span for an axis to scale at all
  const AXIS_RATIO = 0.5;  // axis scales only if its span ≥ this × the other's
  const pinchStart = useRef({
    spanX: 1,
    spanY: 1,
    dist: 1,
    ratioX: 1,
    ratioY: 1,
    enableX: false,
    enableY: false,
  });
  const pinch = usePinchGesture({
    enabled: !showLoadingLine,
    runOnJS: true,
    onTouchesDown: (e) => {
      if (e.numberOfTouches < 2) return;
      // A second finger makes it a pinch, not a tap.
      axisTapBegan.current = false;
      dismissFootprint();
      closePlusRef.current();
      const [a, b] = e.allTouches;
      const spanX = Math.abs(a.x - b.x);
      const spanY = Math.abs(a.y - b.y);
      pinchStart.current = {
        spanX,
        spanY,
        dist: Math.max(Math.hypot(spanX, spanY), MIN_SPAN),
        ratioX: 1,
        ratioY: 1,
        enableX: spanX >= MIN_SPAN && spanX >= spanY * AXIS_RATIO,
        enableY: spanY >= MIN_SPAN && spanY >= spanX * AXIS_RATIO,
      };
    },
    onTouchesMove: (e) => {
      if (!handle || crosshairActive.current) return;
      if (e.numberOfTouches < 2) return;
      const [a, b] = e.allTouches;
      const start = pinchStart.current;
      const focalX = (a.x + b.x) * 0.5;
      const focalY = (a.y + b.y) * 0.5;

      // Per-frame factor = current cumulative ratio / previous. Floor the
      // current span at MIN_SPAN so a near-zero span (fingers crossing on that
      // axis) can't blow the ratio up.
      let frameX = 1;
      let frameY = 1;
      if (autoscaleY) {
        // autoscaleY owns the price range, so a pinch in any direction scales
        // time, by how far the fingers' distance has changed.
        const ratioX = Math.max(Math.hypot(a.x - b.x, a.y - b.y), MIN_SPAN) / start.dist;
        frameX = ratioX / start.ratioX;
        start.ratioX = ratioX;
      } else {
        if (start.enableX) {
          const ratioX = Math.max(Math.abs(a.x - b.x), MIN_SPAN) / start.spanX;
          frameX = ratioX / start.ratioX;
          start.ratioX = ratioX;
        }
        if (start.enableY) {
          const ratioY = Math.max(Math.abs(a.y - b.y), MIN_SPAN) / start.spanY;
          frameY = ratioY / start.ratioY;
          start.ratioY = ratioY;
        }
      }
      if (frameX === 1 && frameY === 1) return;

      const next = handle.zoom(frameX, frameY, focalX, focalY);
      applyFrame(next);
      maybeStartAnim();
      drawing.afterViewportChange();
    },
  });

  // Long press shows the crosshair at the press point. A stationary hold never
  // activates `pan` (it needs movement first), so the chart won't scroll under
  // the hold. The dot/horizontal line are lifted above the fingertip.
  const longPress = useLongPressGesture({
    enabled: !showLoadingLine && crosshairMode !== 'none' && !drawActive,
    runOnJS: true,
    onActivate: (e) => {
      if (!handle) return;
      // A long press on an axis strip controls the axis, never the crosshair.
      const region = hitAxis(e.x, e.y);
      if (region !== 'chart' && region !== 'indicator') return;
      // A press on a price line belongs to that line — dragging it or tapping its
      // close button — so it must not raise the crosshair over the top.
      if (hitPriceLine(e.x, e.y)) return;
      cancelDecay();
      // setCrosshair below re-places (and so unpins) the crosshair.
      closePlusRef.current(false);
      // The crosshair takes the pane over, so it can't share it with a tooltip.
      // No redraw: setCrosshair below returns a frame that already has the badge
      // un-highlighted.
      dismissFootprint(false);
      crosshairActive.current = true;
      const ch = handle.setCrosshair(e.x, e.y - crosshairOffset);
      applyFrame(ch);
      const ev = crosshairEvent(handle.getCrosshairInfo(), 'show', indicatorHost);
      lastCrosshairKey.current = `${ev.timeMs}|${ev.price}|${ev.indicator?.value ?? ''}`;
      onCrosshair?.(ev);
    },
  });

  // A tap activates a price line's close button, selects or dismisses a footprint
  // badge, and otherwise dismisses the crosshair while it's up. Any other tap is a
  // no-op, so it never interferes with normal pan/pinch.
  const tap = useTapGesture({
    enabled: !showLoadingLine,
    runOnJS: true,
    onActivate: (e) => {
      if (!handle) return;

      // The plus button sits on the crosshair, above everything else: a tap on
      // it toggles the host's menu. Any other tap while it's open just closes it.
      if (crosshairActive.current && handle.hitTestCrosshairButton(e.x, e.y)) {
        if (plusOpen.current) closePlusRef.current();
        else openPlus();
        return;
      }
      if (plusOpen.current) {
        closePlusRef.current();
        return;
      }

      // A drawing tool owns chart-area taps: each one places a point.
      if (drawActive) {
        drawing.tap(e.x, e.y);
        return;
      }

      // Badges get first refusal: one is a ~9px circle, while a price line's grab
      // band spans the pane and would otherwise swallow any badge it crosses.
      // Touch has no hover, so a tap is what opens a footprint here, and the next
      // tap anywhere closes it.
      const prints = footprints ?? [];
      const fp = prints.length ? handle.hitTestFootprint(e.x, e.y) : null;
      if (fp) {
        handle.setFootprintHover(fp.candleTimeMs, fp.side);
        const frame = handle.render();
        if (frame) applyFrame(frame);
        const wasActive = footprintActive.current;
        footprintActive.current = true;
        onFootprint?.({
          active: true,
          reason: wasActive ? 'move' : 'show',
          side: fp.side === FOOTPRINT_BOTH ? 'both' : fp.side === FOOTPRINT_SELL ? 'sell' : 'buy',
          timeMs: fp.candleTimeMs,
          // The core reports indices into the array we last pushed, which is this
          // same prop — so this rejoins each badge to the consumer's own objects.
          footprints: fp.indices
            .map((i) => prints[i])
            .filter((f): f is Footprint => f != null),
          badge: { x: fp.x, y: fp.y, radius: fp.radius },
          pane: fp.pane,
        });
        return;
      }
      // A tap that missed every badge dismisses the open one, so the host tooltip
      // goes away the same way the crosshair does.
      dismissFootprint();

      // The close button is a tap target whether or not the crosshair is up.
      const pl = hitPriceLine(e.x, e.y);
      if (pl && pl.part === 1) {
        onPriceLineClose?.(pl.line.id);
        return;
      }
      // Without a crosshair to dismiss, a tap selects the drawing under it, or
      // clears the selection when it misses.
      if (!crosshairActive.current) {
        if (hitAxis(e.x, e.y) === 'chart') drawing.tap(e.x, e.y);
        return;
      }
      // A tap on an axis strip controls the axis, never dismisses the crosshair.
      const tapRegion = hitAxis(e.x, e.y);
      if (tapRegion !== 'chart' && tapRegion !== 'indicator') return;
      crosshairActive.current = false;
      const ch = handle.clearCrosshair();
      applyFrame(ch);
      lastCrosshairKey.current = null;
      onCrosshair?.(crosshairEvent(null, 'hide'));
    },
  });

  // A double tap on the price-axis strip puts the price scale back to its
  // default: the fit `autoscaleY` starts from, or from a manual scale to the
  // auto-fit. A shortcut only — dragging the strip the other way gets there too.
  //
  // It recognizes alongside the other gestures and `tap` does not wait for it
  // to fail, so a single tap still fires on its own touch-up. Both taps have to
  // land on the strip; a double tap anywhere else is dropped here.
  const doubleTap = useTapGesture({
    enabled: !showLoadingLine,
    runOnJS: true,
    numberOfTaps: 2,
    onBegin: (e) => {
      axisTapBegan.current = hitAxis(e.x, e.y) === 'price-axis';
    },
    onActivate: (e) => {
      const began = axisTapBegan.current;
      axisTapBegan.current = false;
      if (!handle || !began || hitAxis(e.x, e.y) !== 'price-axis') return;
      // The plus button can overhang the strip; those taps were for it.
      if (crosshairActive.current && handle.hitTestCrosshairButton(e.x, e.y)) return;
      handle.resetPriceScale();
      const p = handle.render();
      if (p) applyFrame(p);
      maybeStartAnim();
    },
  });

  const gesture = useSimultaneousGestures(pan, pinch, longPress, tap, doubleTap);

  return (
    <GestureHandlerRootView
      onLayout={onLayout}
      style={[
        { width: widthProp, height: heightProp },
        widthProp == null && heightProp == null ? { flex: 1 } : null,
        style,
      ]}
    >
      <GestureDetector gesture={gesture}>
        <View ref={viewRef} style={{ flex: 1 }}>
          <Canvas key={canvasKey} style={{ flex: 1 }}>
            {width > 0 && height > 0 ? (
              <>
                <Picture picture={pictureSV} />
                <Image
                  image={imageSV}
                  x={0}
                  y={0}
                  width={width}
                  height={height}
                  fit="fill"
                />
              </>
            ) : null}
          </Canvas>
        </View>
      </GestureDetector>
    </GestureHandlerRootView>
  );
}
