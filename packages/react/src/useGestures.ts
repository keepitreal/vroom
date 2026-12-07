// Pointer/wheel gesture controller for the web chart. Maps input to the same
// VroomChartHandle mutators the React Native gestures use (see
// packages/react-native/src/VroomChart.tsx), so behavior matches across
// platforms. Listeners are attached natively (not via React props) so wheel can
// be non-passive and call preventDefault.

import { useCallback, useEffect, useRef } from 'react';
import type {
  BoxDrawing,
  ChartMode,
  CrosshairButtonConfig,
  CrosshairButtonEvent,
  CrosshairEvent,
  CrosshairMode,
  DefaultDrawingStyle,
  Drawing,
  DrawingSelection,
  DrawPoint,
  DrawTool,
  Footprint,
  FootprintEvent,
  PositionDrawing,
  PositionLayout,
  PriceLine,
} from '@vroomchart/types';
import {
  DRAW_PART_VERTEX,
  PATH_MAX_POINTS,
  FOOTPRINT_SELL,
  FOOTPRINT_BOTH,
} from '@vroomchart/core-wasm';
import type {
  CrosshairButtonHit,
  CrosshairInfo,
  FootprintHit,
  VroomChartHandle,
} from '@vroomchart/core-wasm';

import { newDrawingAttrs, resolveDrawingStyle } from './drawingStyle';
import type { IndicatorHost } from './indicatorHost';
import {
  POSITION_BODY_PART,
  applyPositionGeometry,
  isPositionHandle,
  makeDefaultPosition,
  resizePosition,
  translatePosition,
} from './position';
import { simplifyIndices } from './simplify';

type Region = 'chart' | 'price-axis' | 'time-axis' | 'indicator' | 'separator' | 'indicator-axis';

function crosshairIndicator(
  info: CrosshairInfo | null,
  host: IndicatorHost | undefined,
): CrosshairEvent['indicator'] {
  if (!info || info.indicatorValue == null) return null;
  const owner = host?.paneAt(info.paneIndex);
  return owner ? { ...owner, value: info.indicatorValue } : null;
}

function crosshairReadouts(
  info: CrosshairInfo | null,
  host: IndicatorHost | undefined,
): CrosshairEvent['readouts'] {
  if (!info?.candle || !host) return [];
  return host.readouts(host.indexOf(info.candle.timeMs));
}

export type GestureOptions = {
  crosshairOffset: number;
  /** 'none' keeps hover / press from raising the crosshair. See VroomChartCoreProps. */
  crosshairMode?: CrosshairMode;
  /**
   * Chart is showing the loading line. Suppresses every pointer and wheel
   * gesture: there is no data to pan, zoom, inspect or draw against, and a
   * crosshair reading prices off a placeholder walk would be actively wrong.
   */
  loading?: boolean;
  /** Interaction mode. In 'draw' mode panning/zooming/crosshair are suppressed. */
  mode?: ChartMode;
  /** Active drawing tool while in 'draw' mode. */
  tool?: DrawTool;
  /** Default appearance for newly drawn shapes (not paste). */
  drawingStyle?: DefaultDrawingStyle;
  onCrosshair?: (e: CrosshairEvent) => void;
  /** Maps the crosshair's layer pane to its indicator, and supplies readouts. */
  indicatorHost?: IndicatorHost;
  /** External crosshair to mirror (data space), or null. See VroomChartCoreProps. */
  crosshairOverride?: { timeMs: number; price: number } | null;
  onViewportChange?: (startMs: number, endMs: number) => void;
  /** Committed drawings (controlled). Used to hit-test/select/drag/delete. */
  drawings?: Drawing[];
  /** Fired with the finished line when the user places its second point. */
  onDrawingComplete?: (drawing: Drawing) => void;
  /** Fired after a selected line's endpoint is dragged (same id, new points). */
  onDrawingChange?: (drawing: Drawing) => void;
  /** Fired when the selected line is deleted (Backspace/Delete). */
  onDrawingDelete?: (id: string) => void;
  /** Fired on select/deselect and whenever the selection's screen rect moves. */
  onSelectionChange?: (selection: DrawingSelection | null) => void;
  /** Fired with every position's screen layout whenever it changes. */
  onPositionLayout?: (positions: PositionLayout[]) => void;
  /** Fired on the undo shortcut (⌘Z / Ctrl+Z). */
  onUndo?: () => void;
  /** Fired on the redo shortcut (⇧⌘Z / Ctrl+Shift+Z / Ctrl+Y). */
  onRedo?: () => void;
  /** Fired when the chart wants the host to change mode (e.g. exit on click-away). */
  onRequestMode?: (mode: ChartMode) => void;
  /**
   * Price status lines (controlled). Used to hit-test/drag/close, and to map the
   * core's hit index back to the line's id.
   */
  priceLines?: PriceLine[];
  /** Fired continuously while a price line is dragged. */
  onPriceLineDrag?: (id: string, price: number) => void;
  /** Fired once when a dragged price line is dropped. */
  onPriceLineDragEnd?: (id: string, price: number) => void;
  /** Fired when a price line's close button is activated. */
  onPriceLineClose?: (id: string) => void;
  /**
   * Footprints (controlled). Used to map the core's hit indices back to the
   * consumer's own trade objects, so `onFootprint` reports what it was given.
   */
  footprints?: Footprint[];
  /** Fired when a footprint badge is hovered or left. */
  onFootprint?: (e: FootprintEvent) => void;
  /** Crosshair plus button config. Only `enabled` matters here. */
  crosshairButton?: CrosshairButtonConfig;
  /** Fired when the plus button opens, its anchor moves, or it closes. */
  onCrosshairButton?: (e: CrosshairButtonEvent) => void;
  /** Identity of the series; a change closes an open plus button. */
  seriesKey?: string;
};

const MIN_SPAN = 24; // px — minimum two-finger span for an axis to scale
const AXIS_RATIO = 0.5; // an axis scales only if its span ≥ this × the other's
const LONG_PRESS_MS = 350;
const MOVE_THRESH = 6; // px before a press becomes a drag
const WHEEL_K = 0.0015; // wheel delta → zoom factor exponent
// Drag px per unit of axis scale. Must match kAxisDragSensitivity in
// packages/core/src/chart_facade.cpp.
const AXIS_DRAG_SENSITIVITY = 300;
const WHEEL_SETTLE_MS = 150; // quiet period after wheel input before onViewportChange
const SEP_HIT = 4; // px band around the indicator separator for hit-testing

// Freehand capture tuning. PENCIL_MIN_DIST drops samples the pointer barely
// moved between (browsers fire moves far faster than the stroke changes);
// PENCIL_EPSILON is the RDP tolerance applied on commit, in px — roughly "no
// point may pull the rendered stroke more than a pixel off".
const PENCIL_MIN_DIST = 2;
const PENCIL_EPSILON = 1;

// How close (px) the second click of a double-click must land to the vertex the
// first one placed for the duplicate to be dropped on commit. See commitPath.
const PATH_DEDUPE_DIST = 4;

// Stable unique id for a freshly drawn line.
function drawingId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `draw-${Math.random().toString(36).slice(2)}`;
}

// The core's hit-test `part` that means "the body of this shape" (as opposed to
// a grab handle). See packages/core/src/drawings.h for the full part encoding.
function bodyPart(type: Drawing['type']): number {
  if (type === 'position') return POSITION_BODY_PART;
  return type === 'box' ? 4 : type === 'pencil' ? 5 : type === 'path' ? 6 : 2;
}

// Whether a draw tool places a position, and which side.
function positionSide(tool: DrawTool | undefined): PositionDrawing['side'] | null {
  return tool === 'long-position' ? 'long' : tool === 'short-position' ? 'short' : null;
}

// Every position drawing's on-screen layout, or null when the viewport can't be
// projected. `live` replaces the stored geometry of the position being edited.
function positionLayouts(
  h: VroomChartHandle,
  list: readonly Drawing[],
  selectedId: string | null,
  live: PositionDrawing | null,
): PositionLayout[] | null {
  const out: PositionLayout[] = [];
  for (const stored of list) {
    if (stored.type !== 'position') continue;
    const d = live && live.id === stored.id ? live : stored;
    const a = h.project(d.points[0].timeMs, d.points[0].price);
    const b = h.project(d.points[1].timeMs, d.points[0].price);
    if (!a || !b) return null;
    const level = (price: number) => ({
      price,
      y: h.project(d.points[0].timeMs, price)?.y ?? a.y,
    });
    out.push({
      id: d.id,
      side: d.side,
      drawing: d,
      left: Math.min(a.x, b.x),
      right: Math.max(a.x, b.x),
      entry: { price: d.points[0].price, y: a.y },
      targets: d.targets.map(level),
      stops: d.stops.map(level),
      selected: d.id === selectedId,
      dragging: d === live,
    });
  }
  return out;
}

// Whether a shape holds a variable number of points (vs an exact two-anchor
// tuple). Drives both the `Drawing` union narrowing and the body-drag strategy:
// a long point list is translated by relative deltas rather than restated.
function isMultiPoint(type: Drawing['type']): boolean {
  return type === 'pencil' || type === 'path';
}

// Rebuilds a drawing of `type` from a point array. `Drawing` is a discriminated
// union where line/box carry an exact two-point tuple and pencil/path are
// variable-length, so this is where an array is narrowed back to the right
// variant. Returns null for a degenerate (< 2 point) shape.
function makeDrawing(
  base: {
    id: string;
    color?: Drawing['color'];
    width?: number;
    fill?: BoxDrawing['fill'];
    locked?: boolean;
    label?: string;
    meta?: Drawing['meta'];
  },
  type: Drawing['type'],
  pts: DrawPoint[],
): Drawing | null {
  // A position carries levels besides its points, so it's never rebuilt here.
  if (pts.length < 2 || type === 'position') return null;
  const style = {
    ...(base.color != null ? { color: base.color } : {}),
    ...(base.width != null ? { width: base.width } : {}),
    ...(base.locked != null ? { locked: base.locked } : {}),
    ...(base.label != null ? { label: base.label } : {}),
    ...(base.meta != null ? { meta: base.meta } : {}),
  };
  if (type === 'pencil' || type === 'path') {
    return { id: base.id, type, points: pts, ...style };
  }
  const ends: [DrawPoint, DrawPoint] = [pts[0]!, pts[pts.length - 1]!];
  if (type === 'box') {
    return {
      id: base.id,
      type,
      points: ends,
      ...style,
      ...(base.fill != null ? { fill: base.fill } : {}),
    };
  }
  return { id: base.id, type, points: ends, ...style };
}

// Everything about a drawing except its geometry, for rebuilding it after a
// move or reshape. Without this a drag would quietly strip whatever the host
// had styled the shape with.
function styleOf(d: Drawing): Parameters<typeof makeDrawing>[0] {
  return {
    id: d.id,
    color: d.color,
    width: d.width,
    locked: d.locked,
    label: d.label,
    meta: d.meta,
    ...(d.type === 'box' ? { fill: d.fill } : {}),
  };
}

// The four corners of a box (given its two opposite-corner `points`), in the
// same order the core's hit-test reports: a, (b.time,a.price), b,
// (a.time,b.price). Corner k's diagonal is corner (k+2)%4.
function boxCorners(
  points: readonly [DrawPoint, DrawPoint],
): [DrawPoint, DrawPoint, DrawPoint, DrawPoint] {
  const [a, b] = points;
  return [
    { timeMs: a.timeMs, price: a.price },
    { timeMs: b.timeMs, price: a.price },
    { timeMs: b.timeMs, price: b.price },
    { timeMs: a.timeMs, price: b.price },
  ];
}

export function useGestures(
  containerRef: React.RefObject<HTMLElement | null>,
  handleRef: React.RefObject<VroomChartHandle | null>,
  scheduleRender: () => void,
  afterPresentRef: React.RefObject<(() => void) | null>,
  resyncEditRef: React.RefObject<((list: Drawing[]) => void) | null>,
  dismissFootprintRef: React.RefObject<(() => void) | null>,
  opts: GestureOptions,
): void {
  // Keep latest opts in a ref so the effect's listeners stay stable.
  const optsRef = useRef(opts);
  optsRef.current = opts;

  // An explicit dep rather than a read through optsRef: this one has to detach
  // and reattach the listeners, which the ref deliberately avoids doing.
  const gesturesOff = opts.loading === true;

  // Fresh each call, so a host changing `drawingStyle` mid-draw updates the
  // next preview / the object handed to onDrawingComplete. Paste ignores this.
  const liveDrawStyle = useCallback(
    () => resolveDrawingStyle(optsRef.current.drawingStyle),
    [],
  );
  const liveDrawAttrs = useCallback(
    (type: Drawing['type']) => newDrawingAttrs(optsRef.current.drawingStyle, type),
    [],
  );

  // Drawing-tool state (live in refs so the mode-change effect can reset it and
  // it survives the gesture effect's stable-listener lifecycle).
  //   drawAnchor — first point placed, awaiting the second (data coords).
  const drawAnchorRef = useRef<{ timeMs: number; price: number } | null>(null);

  // Editing state for committed drawings (pan-mode select / drag / delete).
  //   selectedId — the selected Drawing.id (data-space identity; survives
  //                pan/zoom + list changes). The core is told the matching index.
  //   grab — the endpoint being dragged { index, endpoint: 0|1 }, or null.
  //   dragLine — the whole selected line being translated by its body, or null.
  //   downHit — the hit under the last pointerdown, resolved to select/deselect
  //             on a stationary release.
  //   lastCoord — the last coordAt during a handle drag, for the release payload.
  const selectedIdRef = useRef<string | null>(null);
  // The endpoint/corner/vertex being dragged. `fixed` is the anchor that stays
  // put (the other line endpoint, or — for a box — the diagonally opposite
  // corner). For a box we normalize the core so `endpoint` is always 0 (the
  // grabbed corner) and `fixed` is stored as endpoint 1, so the line's
  // endpoint-drag path drives it. For a path `endpoint` is the vertex index and
  // there is no partner anchor, so `fixed` is unused.
  const grabRef = useRef<{
    index: number;
    id: string;
    endpoint: number;
    fixed: DrawPoint;
    isBox: boolean;
    isPath?: boolean;
  } | null>(null);
  // A position being reshaped by a handle or moved by its body. `part` is the
  // hit-test part grabbed (POSITION_BODY_PART for a body drag), `start` the
  // data coord under the press, `d0` the geometry at the press and `live` what
  // the core is currently painting.
  const posEditRef = useRef<{
    index: number;
    id: string;
    part: number;
    start: DrawPoint;
    d0: PositionDrawing;
    live: PositionDrawing;
  } | null>(null);
  // A whole shape being translated by its body. Line/box restate both anchors
  // absolutely from a0/b0; a pencil or path can't (a whole point list), so it
  // carries `points0` and is driven by relative translateDrawing calls instead.
  const dragLineRef = useRef<{
    index: number;
    id: string;
    startTime: number;
    startPrice: number;
    a0: DrawPoint;
    b0: DrawPoint;
    lastA: DrawPoint;
    lastB: DrawPoint;
    points0?: DrawPoint[];
    /** Total delta applied to the core so far, for the incremental translate. */
    appliedTime?: number;
    appliedPrice?: number;
  } | null>(null);
  // An in-progress freehand stroke: the captured data-space points plus their
  // pixel positions, which drive the min-distance sampling and the RDP pass.
  const pencilRef = useRef<{ pts: DrawPoint[]; px: { x: number; y: number }[] } | null>(
    null,
  );
  // An in-progress multi-segment path: the vertices placed so far, one per
  // click. Unlike the two-click tools a path has no fixed end, so it lives here
  // until the user finishes it (Escape / double-click / right-click) — which
  // also means the keyboard handler can pop the last vertex off for undo.
  const pathRef = useRef<{ pts: DrawPoint[] } | null>(null);
  // The last cursor position the path's rubber band ran to (data space), so a
  // keyboard undo can restate the draft without dropping the preview segment.
  const pathCursorRef = useRef<DrawPoint | null>(null);
  // Price-line interaction. A drag carries the line's core index + id and the
  // last previewed price (the drop payload); `cancelled` is set by Escape so the
  // release knows to submit nothing. A press on the close button is recorded here
  // and only acted on if the pointer comes up without moving.
  const priceDragRef = useRef<{
    index: number;
    id: string;
    price: number;
    cancelled?: boolean;
  } | null>(null);
  const priceCloseRef = useRef<{ id: string } | null>(null);
  const downHitRef = useRef<{ index: number; part: number; t: number } | null>(null);
  const lastCoordRef = useRef<{ timeMs: number; price: number } | null>(null);
  // Where along the selected line it was grabbed (0..1, A→B), and the in-memory
  // clipboard for copy/paste (color/width + the grab t + the crosshair at copy).
  const selectedTRef = useRef(0.5);
  const clipboardRef = useRef<{
    type: Drawing['type'];
    points: DrawPoint[];
    color?: Drawing['color'];
    width?: number;
    fill?: BoxDrawing['fill'];
    t: number;
    crosshair: { timeMs: number; price: number } | null;
  } | null>(null);

  // Push the current selection (id → core index) and grabbed-handle state into
  // the core. Reads live refs/opts so a captured instance is never stale. Runs
  // after useChartCore's setDrawings (declared earlier in VroomChart) so the
  // index is valid whenever the drawings list changes.
  const applySelection = useCallback(() => {
    const h = handleRef.current;
    if (!h) return;
    const id = selectedIdRef.current;
    const list = optsRef.current.drawings ?? [];
    let index = -1;
    if (id != null) {
      index = list.findIndex((d) => d.id === id);
      if (index < 0) selectedIdRef.current = null;
    }
    const pe = posEditRef.current;
    const grabbed =
      grabRef.current?.endpoint ?? (pe && pe.part !== POSITION_BODY_PART ? pe.part : -1);
    h.setSelectedDrawing(index, index >= 0 ? grabbed : -1);
    scheduleRender();
  }, [handleRef, scheduleRender]);

  // Re-assert selection whenever the drawings list changes (add / delete / the
  // just-dragged update), so the core index tracks the selected id.
  useEffect(() => {
    applySelection();
  }, [opts.drawings, applySelection]);

  // useChartCore re-pushes the committed drawings whenever any prop changes (a
  // streamed candle, a resize), which wipes the live preview of an edit still
  // in progress. It calls this right after, with the list it pushed, so the
  // edit is restated before anything paints.
  useEffect(() => {
    resyncEditRef.current = (list) => {
      const h = handleRef.current;
      const pe = posEditRef.current;
      if (h && pe) {
        const index = list.findIndex((d) => d.id === pe.id);
        if (index < 0) {
          posEditRef.current = null;
          if (containerRef.current) containerRef.current.style.cursor = '';
        } else {
          pe.index = index;
          applyPositionGeometry(h, index, pe.live);
        }
        applySelection();
        return;
      }
      const grab = grabRef.current;
      const drag = dragLineRef.current;
      const edit = grab ?? drag;
      if (!h || !edit) return;
      const index = list.findIndex((d) => d.id === edit.id);
      if (index < 0) {
        // The host removed the drawing mid-drag: drop the edit, commit nothing.
        grabRef.current = null;
        dragLineRef.current = null;
        if (containerRef.current) containerRef.current.style.cursor = '';
        applySelection();
        return;
      }
      edit.index = index;
      if (grab) {
        const c = lastCoordRef.current;
        if (grab.isBox) {
          // Restate the grab-start normalization: endpoint 0 is the grabbed
          // corner, endpoint 1 its fixed diagonal.
          if (c) h.moveDrawingEndpoint(index, 0, c.timeMs, c.price);
          h.moveDrawingEndpoint(index, 1, grab.fixed.timeMs, grab.fixed.price);
        } else if (c) {
          if (grab.isPath) h.moveDrawingVertex(index, grab.endpoint, c.timeMs, c.price);
          else h.moveDrawingEndpoint(index, grab.endpoint, c.timeMs, c.price);
        }
      } else if (drag) {
        if (drag.points0) {
          // The core is back at points0; apply the whole delta so it agrees
          // with the counters the next incremental move builds on.
          const dT = drag.appliedTime ?? 0;
          const dP = drag.appliedPrice ?? 0;
          if (dT !== 0 || dP !== 0) h.translateDrawing(index, dT, dP);
        } else {
          h.moveDrawingEndpoint(index, 0, drag.lastA.timeMs, drag.lastA.price);
          h.moveDrawingEndpoint(index, 1, drag.lastB.timeMs, drag.lastB.price);
        }
      }
      applySelection();
    };
    return () => {
      resyncEditRef.current = null;
    };
  }, [resyncEditRef, handleRef, containerRef, applySelection]);

  // The last payload handed to onSelectionChange, so repeated frames that leave
  // the selection where it was stay silent.
  const lastSelectionRef = useRef<DrawingSelection | null>(null);

  // Reports the selection and its screen rect. Runs after every paint rather
  // than off the gestures that cause movement, because the rect changes for
  // reasons no single gesture owns — a pan, a pinch, a container resize, an
  // endpoint being dragged. Anchoring to the paint catches all of them at
  // exactly the moment the geometry is on screen.
  //
  // The rect comes from the core, not from `drawings`: mid-drag the host's array
  // still holds the pre-drag geometry (it's updated on release), while the core
  // holds what it just painted.
  const reportSelection = useCallback(() => {
    const cb = optsRef.current.onSelectionChange;
    if (!cb) return;
    const h = handleRef.current;
    const id = selectedIdRef.current;
    const list = optsRef.current.drawings ?? [];
    const index = id != null ? list.findIndex((d) => d.id === id) : -1;
    const drawing = index >= 0 ? list[index] : undefined;
    const rect = h && index >= 0 ? h.drawingBounds(index) : null;
    const prev = lastSelectionRef.current;

    if (!drawing || !rect) {
      if (prev == null) return;
      lastSelectionRef.current = null;
      cb(null);
      return;
    }
    if (
      prev != null &&
      prev.drawing === drawing &&
      prev.rect.x === rect.x &&
      prev.rect.y === rect.y &&
      prev.rect.width === rect.width &&
      prev.rect.height === rect.height
    ) {
      return;
    }
    const next: DrawingSelection = { drawing, rect };
    lastSelectionRef.current = next;
    cb(next);
  }, [handleRef]);

  // The last position layouts reported, serialized, so frames that leave every
  // position where it was stay silent.
  const lastPositionsRef = useRef('[]');

  // Reports every position's screen layout after each paint, for the same
  // reasons as reportSelection: pans, zooms, resizes and live edits all move it.
  const reportPositions = useCallback(() => {
    const cb = optsRef.current.onPositionLayout;
    const h = handleRef.current;
    if (!cb || !h) return;
    const layouts = positionLayouts(
      h,
      optsRef.current.drawings ?? [],
      selectedIdRef.current,
      posEditRef.current?.live ?? null,
    );
    if (!layouts) return;
    const key = JSON.stringify(layouts);
    if (key === lastPositionsRef.current) return;
    lastPositionsRef.current = key;
    cb(layouts);
  }, [handleRef]);

  // Crosshair plus button. Open = the crosshair is pinned and the host's menu is
  // up. `plusLast` is the geometry last reported, so post-paint checks only
  // fire 'move' on a real change. The close itself lives in the gesture effect
  // (it needs that effect's crosshair state); `closePlus` is the stable entry
  // point handed to the host.
  const plusOpenRef = useRef(false);
  const plusLastRef = useRef<CrosshairButtonHit | null>(null);
  const plusCloseImplRef = useRef<(() => void) | null>(null);
  const closePlus = useCallback(() => plusCloseImplRef.current?.(), []);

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

  // Re-anchors the host's menu after any paint that moved the pinned button —
  // a live tick re-fitting the price axis, a resize. Closes if the button is
  // gone (series cleared, crosshair taken down).
  const reportPlus = useCallback(() => {
    if (!plusOpenRef.current) return;
    const hit = handleRef.current?.getCrosshairButton() ?? null;
    if (!hit) {
      closePlus();
      return;
    }
    const prev = plusLastRef.current;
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
    plusLastRef.current = hit;
    optsRef.current.onCrosshairButton?.(plusEvent('move', hit));
  }, [handleRef, closePlus, plusEvent]);

  useEffect(() => {
    afterPresentRef.current = () => {
      reportSelection();
      reportPositions();
      reportPlus();
    };
    return () => {
      afterPresentRef.current = null;
    };
  }, [afterPresentRef, reportSelection, reportPositions, reportPlus]);

  const plusEnabled = opts.crosshairButton?.enabled === true;
  useEffect(() => {
    if (!plusEnabled) closePlus();
  }, [plusEnabled, closePlus]);
  useEffect(() => {
    closePlus();
  }, [opts.seriesKey, closePlus]);

  // Price precision at which the rounding error stays well under a pixel, so
  // the persisted shape renders identically to the drawn one while shedding
  // float noise (54812.34567890123 → 54812.345679) from the stored payload.
  const priceDecimals = useCallback((): number => {
    const h = handleRef.current;
    const el = containerRef.current;
    if (!h || !el) return 6;
    const rect = el.getBoundingClientRect();
    const m = h.getAxisMetrics();
    const priceBottom = rect.height - m.xAxisHeight - m.indicatorHeight;
    if (priceBottom <= 0) return 6;
    const top = h.coordAt(rect.width / 2, 0);
    const bot = h.coordAt(rect.width / 2, priceBottom);
    if (!top || !bot || top.price <= bot.price) return 6;
    const pricePerPx = (top.price - bot.price) / priceBottom;
    const d = Math.ceil(-Math.log10(pricePerPx / 100));
    return Math.max(0, Math.min(12, Number.isFinite(d) ? d : 6));
  }, [containerRef, handleRef]);

  // Quantize a shape's points so the persisted payload stays compact. Applied
  // wherever a multi-point shape is emitted (commit and translate) so stored
  // coordinates never re-accumulate float noise.
  const roundPoints = useCallback(
    (pts: DrawPoint[]): DrawPoint[] => {
      const dp = priceDecimals();
      return pts.map((p) => ({
        timeMs: Math.round(p.timeMs),
        price: Number(p.price.toFixed(dp)),
      }));
    },
    [priceDecimals],
  );

  // Push the in-progress path to the core: the vertices placed so far plus an
  // optional rubber-band end at `cursor` (which carries the arrow tip). The
  // cursor is remembered so a keyboard undo can restate the draft without
  // waiting for the next pointer move to put the rubber band back.
  const syncPathDraft = useCallback(
    (cursor: DrawPoint | null) => {
      const h = handleRef.current;
      if (!h) return;
      pathCursorRef.current = cursor;
      const s = pathRef.current;
      if (!s || s.pts.length === 0) h.clearDraft();
      else {
        const s0 = liveDrawStyle();
        h.setDraftPath(s.pts, cursor, s0.packed, s0.width);
      }
      scheduleRender();
    },
    [handleRef, scheduleRender, liveDrawStyle],
  );

  // Finish the in-progress path and hand it to the host. Fewer than two
  // vertices is not a shape, so it's dropped rather than committed as a speck —
  // which is also how Escape-with-one-point ends up discarding.
  //
  // A double-click finishes the path, but its second click already ran through
  // the normal click handler and appended a vertex on top of the first's, so a
  // duplicated trailing vertex is dropped here.
  const commitPath = useCallback(() => {
    const h = handleRef.current;
    const s = pathRef.current;
    pathRef.current = null;
    pathCursorRef.current = null;
    if (!h) return;
    h.clearDraft();
    scheduleRender();
    if (!s) return;

    const pts = [...s.pts];
    if (pts.length >= 2) {
      const last = h.project(pts[pts.length - 1]!.timeMs, pts[pts.length - 1]!.price);
      const prev = h.project(pts[pts.length - 2]!.timeMs, pts[pts.length - 2]!.price);
      if (last && prev && Math.hypot(last.x - prev.x, last.y - prev.y) <= PATH_DEDUPE_DIST) {
        pts.pop();
      }
    }
    const path = makeDrawing(
      { id: drawingId(), ...liveDrawAttrs('path') },
      'path',
      roundPoints(pts),
    );
    if (path) optsRef.current.onDrawingComplete?.(path);
  }, [handleRef, scheduleRender, roundPoints, liveDrawAttrs]);

  // Keyboard: delete the selected line (Backspace/Delete) and copy/paste it
  // (Cmd/Ctrl+C / +V). Skipped while focus is in a field / a real text selection.
  useEffect(() => {
    const isEditableTarget = () => {
      const ae = document.activeElement as HTMLElement | null;
      const tag = ae?.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || !!ae?.isContentEditable;
    };
    const findSelected = (): Drawing | null => {
      const id = selectedIdRef.current;
      if (id == null) return null;
      return (optsRef.current.drawings ?? []).find((x) => x.id === id) ?? null;
    };

    // Points for a pasted copy: under the crosshair (intersecting at the same
    // grab t), else offset above/below the original, kept within the viewport.
    // Works for any point count — a line/box's two anchors or a whole pencil path.
    const placePaste = (clip: NonNullable<typeof clipboardRef.current>): DrawPoint[] | null => {
      const h = handleRef.current;
      if (!h) return null;
      const pts = clip.points;
      if (pts.length < 2) return null;
      const a = pts[0]!;
      const b = pts[pts.length - 1]!;
      const t = clip.t;
      // Reference point that lands under the cursor: where the shape was grabbed
      // along first→last (t is 0 for a pencil, i.e. its starting point).
      const pSel = {
        timeMs: a.timeMs + t * (b.timeMs - a.timeMs),
        price: a.price + t * (b.price - a.price),
      };
      const info = h.getCrosshairInfo();
      // Only a price-pane reading anchors a paste; over an indicator pane the
      // price is just the candle's close, not where the cursor is.
      const cur =
        info && info.price != null && info.paneIndex < 0
          ? { timeMs: info.timeMs, price: info.price }
          : null;
      const moved =
        cur != null &&
        (clip.crosshair == null ||
          cur.timeMs !== clip.crosshair.timeMs ||
          cur.price !== clip.crosshair.price);
      if (moved && cur) {
        const dt = cur.timeMs - pSel.timeMs;
        const dp = cur.price - pSel.price;
        return pts.map((q) => ({ timeMs: q.timeMs + dt, price: q.price + dp }));
      }
      // Above/below the original. Derive the visible price range + px scale.
      const el = containerRef.current;
      const shift = (dp: number): DrawPoint[] =>
        pts.map((q) => ({ timeMs: q.timeMs, price: q.price + dp }));
      // Full price extent of the shape, so the copy clears the original.
      const prices = pts.map((q) => q.price);
      const span = Math.max(...prices) - Math.min(...prices);
      if (!el) return shift(-(span || 1));
      const rect = el.getBoundingClientRect();
      const m = h.getAxisMetrics();
      const priceBottom = rect.height - m.xAxisHeight - m.indicatorHeight;
      const top = h.coordAt(rect.width / 2, 0);
      const bot = h.coordAt(rect.width / 2, priceBottom);
      if (!top || !bot || priceBottom <= 0 || top.price <= bot.price) return shift(-(span || 1));
      const vTop = top.price; // higher price = screen top
      const vBot = bot.price; // lower price = screen bottom
      const pricePerPx = (vTop - vBot) / priceBottom;
      const GAP_PX = 30;
      const offset = (span / pricePerPx + GAP_PX) * pricePerPx; // clear the original
      const pMin = Math.min(...prices);
      const pMax = Math.max(...prices);
      const upFits = pMax + offset <= vTop;
      const downFits = pMin - offset >= vBot;
      let dir: 1 | -1;
      if (upFits && !downFits) dir = 1;
      else if (downFits && !upFits) dir = -1;
      else if (upFits && downFits) {
        dir = vTop - (pMax + offset) >= pMin - offset - vBot ? 1 : -1; // more edge margin
      } else {
        const upVis = Math.min(pMax + offset, vTop) - Math.max(pMin + offset, vBot);
        const dnVis = Math.min(pMax - offset, vTop) - Math.max(pMin - offset, vBot);
        dir = upVis >= dnVis ? 1 : -1; // larger visible portion
      }
      return shift(dir * offset);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableTarget()) return;

      // Escape mid-drag on a price line abandons the move: the preview drops and
      // the line snaps back to its committed price without submitting anything.
      // The ref is kept (flagged) rather than cleared so the eventual release
      // knows this pointer was a cancelled drag, not a pan.
      if (e.key === 'Escape' && priceDragRef.current && !priceDragRef.current.cancelled) {
        e.preventDefault();
        priceDragRef.current.cancelled = true;
        const h = handleRef.current;
        if (h) {
          h.setPriceLineDrag(-1, 0);
          scheduleRender();
        }
        return;
      }

      // Mid-path: Escape finishes it where it stands (a path has no fixed end,
      // so ending it *is* the gesture — the same as double-clicking the last
      // vertex). One lone vertex isn't a shape, so that case discards instead.
      if (pathRef.current && e.key === 'Escape') {
        e.preventDefault();
        commitPath();
        return;
      }

      // Mid-path: Backspace/Delete take back the last vertex, like ⌘Z below.
      // Removing the only one leaves nothing to draw from, so the path ends.
      if (pathRef.current && (e.key === 'Backspace' || e.key === 'Delete')) {
        e.preventDefault();
        const s = pathRef.current;
        s.pts.pop();
        if (s.pts.length === 0) pathRef.current = null;
        syncPathDraft(pathRef.current ? pathCursorRef.current : null);
        return;
      }

      // Mid-draw (first anchor placed, awaiting the second): Escape/Delete/
      // Backspace cancels the in-progress anchor but keeps draw mode active.
      if (
        drawAnchorRef.current &&
        (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'Delete')
      ) {
        e.preventDefault();
        drawAnchorRef.current = null;
        const h = handleRef.current;
        if (h) {
          h.clearDraft();
          scheduleRender();
        }
        return;
      }

      if (e.key === 'Backspace' || e.key === 'Delete') {
        const id = selectedIdRef.current;
        if (id == null) return;
        // A locked drawing stays selected (so it can be unlocked) but resists
        // being deleted, which is the point of locking it.
        if (findSelected()?.locked) return;
        e.preventDefault();
        optsRef.current.onDrawingDelete?.(id);
        selectedIdRef.current = null;
        grabRef.current = null;
        dragLineRef.current = null;
        posEditRef.current = null;
        const h = handleRef.current;
        if (h) {
          h.setSelectedDrawing(-1, -1);
          scheduleRender();
        }
        return;
      }

      if (!(e.metaKey || e.ctrlKey)) return;
      const key = e.key.toLowerCase();
      if (key === 'z' || key === 'y') {
        // ⌘Z mid-path takes back the last vertex rather than undoing a
        // previously committed drawing — the path being drawn is what the user
        // is looking at, so that's what "undo" means here.
        if (key === 'z' && !e.shiftKey && pathRef.current) {
          e.preventDefault();
          const s = pathRef.current;
          s.pts.pop();
          if (s.pts.length === 0) pathRef.current = null;
          syncPathDraft(pathRef.current ? pathCursorRef.current : null);
          return;
        }
        // ⌘Z with a pending first anchor undoes the point placement (like
        // Escape), not the previous committed drawing.
        if (key === 'z' && !e.shiftKey && drawAnchorRef.current) {
          e.preventDefault();
          drawAnchorRef.current = null;
          const h = handleRef.current;
          if (h) {
            h.clearDraft();
            scheduleRender();
          }
          return;
        }
        const redo = key === 'y' || e.shiftKey;
        const fn = redo ? optsRef.current.onRedo : optsRef.current.onUndo;
        if (!fn) return; // unhandled — leave the event to the page
        e.preventDefault();
        fn();
      } else if (key === 'c') {
        if (window.getSelection()?.toString()) return; // don't hijack a real text copy
        const d = findSelected();
        // Paste rebuilds shapes from points alone, which a position outgrows.
        if (!d || d.type === 'position') return;
        e.preventDefault();
        const info = handleRef.current?.getCrosshairInfo() ?? null;
        clipboardRef.current = {
          type: d.type,
          points: d.points.map((q) => ({ timeMs: q.timeMs, price: q.price })),
          color: d.color,
          width: d.width,
          ...(d.type === 'box' ? { fill: d.fill } : {}),
          t: selectedTRef.current,
          crosshair:
            info && info.price != null && info.paneIndex < 0
              ? { timeMs: info.timeMs, price: info.price }
              : null,
        };
      } else if (key === 'v') {
        const clip = clipboardRef.current;
        if (!clip) return;
        const pts = placePaste(clip);
        if (!pts) return;
        const id = drawingId();
        // Deliberately not `locked`: a copy the user just placed should be
        // movable, whatever the original was.
        const copy = makeDrawing(
          { id, color: clip.color, width: clip.width, fill: clip.fill },
          clip.type,
          pts,
        );
        if (!copy) return;
        e.preventDefault();
        optsRef.current.onDrawingComplete?.(copy);
        // The drawings-change effect selects the new id once it's appended.
        selectedIdRef.current = id;
        selectedTRef.current = clip.t;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [containerRef, handleRef, scheduleRender, commitPath, syncPathDraft]);

  // True while a local pointer (hover/press) owns the crosshair. Lets the
  // crosshair-override effect below know to stand down (local input wins).
  const localCrosshairActiveRef = useRef(false);
  const hideCrosshairImplRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (opts.crosshairMode === 'none') hideCrosshairImplRef.current?.();
  }, [opts.crosshairMode]);

  // Reset the in-progress draft whenever no draw tool is active (e.g. the host
  // toggled the tool off, or switched tools, mid-draw), so re-entering draw mode
  // starts clean.
  useEffect(() => {
    const active =
      opts.mode === 'draw' &&
      (opts.tool === 'line' ||
        opts.tool === 'box' ||
        opts.tool === 'pencil' ||
        opts.tool === 'path' ||
        positionSide(opts.tool) != null);
    if (active) return;
    drawAnchorRef.current = null;
    pencilRef.current = null;
    // An unfinished path is discarded, matching the two-click tools: switching
    // tools mid-shape is a change of mind, not a way to commit one.
    pathRef.current = null;
    const h = handleRef.current;
    if (h) {
      h.clearDraft();
      scheduleRender();
    }
  }, [opts.mode, opts.tool, handleRef, scheduleRender]);

  // Apply the controlled crosshair override (cross-chart sync). A local
  // hover/press always wins, so we stand down while one is active; the override
  // is (re)applied on local release inside hideCrosshair. This path is silent —
  // it never calls onCrosshair — so two charts driving each other can't loop.
  // (If the override is set before the WASM handle finishes loading it applies
  // on its next change; in the sync use case the initial value is null.)
  useEffect(() => {
    const h = handleRef.current;
    if (!h || localCrosshairActiveRef.current) return;
    const ov = opts.crosshairOverride;
    if (ov) h.setCrosshairData(ov.timeMs, ov.price);
    else h.clearCrosshair();
    scheduleRender();
  }, [opts.crosshairOverride, handleRef, scheduleRender]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || gesturesOff) return;

    const pointers = new Map<number, { x: number; y: number }>();
    let panMode: Region = 'chart';
    let crosshairActive = false;
    let crosshairSource: 'press' | 'hover' | null = null;
    let lastCrosshairTime: number | null = null;
    let lastCrosshairPrice: number | null = null;
    let lastCrosshairIndicator: number | null = null;
    let lastCrosshairPane: string | null = null;
    let longPressTimer: ReturnType<typeof setTimeout> | null = null;
    let downX = 0;
    let downY = 0;
    let moved = false;
    // Shift-constrain state: whether Shift is held, and the last cursor position
    // (so a Shift press/release with the mouse still can re-snap live).
    let shiftHeld = false;
    let lastX = 0;
    let lastY = 0;
    const pinch = { spanX: 1, spanY: 1, ratioX: 1, ratioY: 1, enableX: false, enableY: false, active: false };
    // Which price-line segment is currently highlighted, so a hover that hasn't
    // changed doesn't push state (hover fires on every mouse move).
    const priceHover = { index: -1, part: -1 };
    // Likewise for the hovered footprint badge, keyed the way the core reports it.
    const footprintHover: { timeMs: number; side: number } = { timeMs: 0, side: -1 };
    // Plus button: hovered (highlight), a press that started on it (resolved
    // on a stationary release), and whether the mouse is over the chart — a
    // close with the pointer elsewhere also takes the crosshair down.
    let plusHover = false;
    let plusPress = false;
    let pointerInside = false;
    // The window when the current gesture began. onViewportChange fires when the
    // gesture settles (pointer release, or a pause in wheel input) and only if
    // the window ended up somewhere else.
    let gestureViewport: { startMs: number; endMs: number } | null = null;
    let wheelSettleTimer: ReturnType<typeof setTimeout> | null = null;
    const markViewport = () => {
      gestureViewport = handleRef.current?.getVisibleRange() ?? null;
    };
    const reportViewport = () => {
      const from = gestureViewport;
      gestureViewport = null;
      const h = handleRef.current;
      const cb = optsRef.current.onViewportChange;
      if (!h || !cb || !from) return;
      const { startMs, endMs } = h.getVisibleRange();
      if (startMs === from.startMs && endMs === from.endMs) return;
      cb(startMs, endMs);
    };

    const rel = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    // Data coord to use for a moving point at pixel (x,y) relative to `fixed`.
    // With Shift held, snaps to the nearest 45° *screen* angle from `fixed`.
    const snapToLine = (
      fixed: DrawPoint,
      x: number,
      y: number,
    ): { timeMs: number; price: number } | null => {
      const h = handleRef.current;
      if (!h) return null;
      const free = h.coordAt(x, y);
      if (!shiftHeld || !free) return free;
      const f = h.project(fixed.timeMs, fixed.price);
      if (!f) return free;
      const dx = x - f.x;
      const dy = y - f.y;
      if (dx === 0 && dy === 0) return free;
      const step = Math.PI / 4;
      const ang = Math.round(Math.atan2(dy, dx) / step) * step; // nearest 45°
      const ux = Math.cos(ang);
      const uy = Math.sin(ang);
      const len = dx * ux + dy * uy; // project the cursor onto the snapped ray
      return h.coordAt(f.x + len * ux, f.y + len * uy) ?? free;
    };

    // Data coord for a moving box corner at pixel (x,y), opposite the `fixed`
    // corner. With Shift held, constrains the box to a perfect square (equal side
    // lengths in px), enclosing the cursor — the box analogue of snapToLine's 45°.
    const snapToSquare = (
      fixed: DrawPoint,
      x: number,
      y: number,
    ): { timeMs: number; price: number } | null => {
      const h = handleRef.current;
      if (!h) return null;
      const free = h.coordAt(x, y);
      if (!shiftHeld || !free) return free;
      const f = h.project(fixed.timeMs, fixed.price);
      if (!f) return free;
      const dx = x - f.x;
      const dy = y - f.y;
      const side = Math.max(Math.abs(dx), Math.abs(dy)); // equal side = larger delta
      if (side === 0) return free;
      const nx = f.x + (dx < 0 ? -side : side);
      const ny = f.y + (dy < 0 ? -side : side);
      return h.coordAt(nx, ny) ?? free;
    };

    const setPriceHover = (index: number, part: number) => {
      if (priceHover.index === index && priceHover.part === part) return;
      priceHover.index = index;
      priceHover.part = part;
      handleRef.current?.setPriceLineHover(index, part);
      scheduleRender();
    };

    // Highlights the hovered badge and tells the host, which is what draws the
    // actual tooltip. Deduped on (candle, side): the pointer fires constantly and
    // a host that re-renders on every event would thrash.
    const setFootprintHover = (hit: FootprintHit | null) => {
      const side = hit?.side ?? -1;
      const timeMs = hit?.candleTimeMs ?? 0;
      if (footprintHover.side === side && footprintHover.timeMs === timeMs) return;
      const wasActive = footprintHover.side >= 0;
      footprintHover.side = side;
      footprintHover.timeMs = timeMs;
      handleRef.current?.setFootprintHover(timeMs, side);
      scheduleRender();

      const onFootprint = optsRef.current.onFootprint;
      if (!onFootprint) return;
      if (!hit) {
        onFootprint({
          active: false,
          reason: 'hide',
          side: null,
          timeMs: null,
          footprints: [],
          badge: null,
          pane: null,
        });
        return;
      }
      // The core reports indices into the array we last pushed, which is this
      // same prop — so this rejoins each badge to the consumer's own objects.
      const all = optsRef.current.footprints ?? [];
      onFootprint({
        active: true,
        // Sliding straight from one badge to another never leaves the chart, so
        // the host sees a move rather than a hide/show pair.
        reason: wasActive ? 'move' : 'show',
        side: hit.side === FOOTPRINT_BOTH ? 'both' : hit.side === FOOTPRINT_SELL ? 'sell' : 'buy',
        timeMs: hit.candleTimeMs,
        footprints: hit.indices.map((i) => all[i]).filter((f): f is Footprint => f != null),
        badge: { x: hit.x, y: hit.y, radius: hit.radius },
        pane: hit.pane,
      });
    };

    const regionAt = (x: number, y: number): Region => {
      const h = handleRef.current;
      const r = el.getBoundingClientRect();
      if (!h) return 'chart';
      const { yAxisWidth, xAxisHeight, indicatorHeight } = h.getAxisMetrics();
      if (x > r.width - yAxisWidth) {
        // The y-axis strip beside an indicator pane scales that pane's y-axis;
        // the rest of the strip scales the main price axis.
        const priceBottom = r.height - xAxisHeight - indicatorHeight;
        if (indicatorHeight > 0 && y > priceBottom && y < r.height - xAxisHeight) {
          return 'indicator-axis';
        }
        return 'price-axis';
      }
      // Separator sits at the top edge of the indicator band, within the candle
      // area width — a narrow grab band for resizing the panes.
      const sepY = r.height - xAxisHeight - indicatorHeight;
      if (indicatorHeight > 0 && x <= r.width - yAxisWidth && Math.abs(y - sepY) <= SEP_HIT) {
        return 'separator';
      }
      if (y > r.height - xAxisHeight) return 'time-axis';
      if (indicatorHeight > 0 && y > r.height - xAxisHeight - indicatorHeight) return 'indicator';
      return 'chart';
    };

    const reportCrosshair = (reason: CrosshairEvent['reason']) => {
      const h = handleRef.current;
      if (!h) return;
      // Snapped slot — has a timeMs even in the empty space ahead of the last
      // candle, where `candle` is null.
      const info = h.getCrosshairInfo();
      const t = info?.timeMs ?? null;
      const p = info?.price ?? null;
      const host = optsRef.current.indicatorHost;
      const indicator = reason === 'hide' ? null : crosshairIndicator(info, host);
      const iv = indicator?.value ?? null;
      const pane = indicator ? `${indicator.indicatorId}:${indicator.paneId}` : null;
      // Fire on any positional change — a different candle (time) OR a vertical
      // move within the same candle (price, or the pane and its value over a
      // sub-pane, where `price` is the candle's close). Deduping on time alone would
      // freeze the reported value mid-candle, which breaks cross-chart sync.
      if (
        reason === 'move' &&
        t === lastCrosshairTime &&
        p === lastCrosshairPrice &&
        iv === lastCrosshairIndicator &&
        pane === lastCrosshairPane
      ) {
        return;
      }
      lastCrosshairTime = t;
      lastCrosshairPrice = p;
      lastCrosshairIndicator = iv;
      lastCrosshairPane = pane;
      let point: { x: number; y: number } | null = null;
      let plotPane: CrosshairEvent['pane'] = null;
      if (reason !== 'hide' && indicator == null) {
        const rect = el.getBoundingClientRect();
        const metrics = h.getAxisMetrics();
        const right = Math.max(0, rect.width - metrics.yAxisWidth);
        const bottom = Math.max(0, rect.height - metrics.xAxisHeight - metrics.indicatorHeight);
        if (right > 0 && bottom > 0) {
          plotPane = { left: 0, top: 0, right, bottom };
        }
        if (t != null && p != null) {
          const projected = h.project(t, p);
          if (projected) {
            point = { x: projected.x, y: projected.y };
          }
        }
      }
      optsRef.current.onCrosshair?.({
        active: reason !== 'hide',
        candle: info?.candle ?? null,
        timeMs: t,
        price: reason === 'hide' ? null : p,
        indicator,
        readouts: reason === 'hide' ? [] : crosshairReadouts(info, host),
        reason,
        point,
        pane: plotPane,
      });
    };

    const clearLongPress = () => {
      if (longPressTimer != null) {
        clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    };

    const showCrosshair = (x: number, y: number, source: 'press' | 'hover', reason: 'show' | 'move') => {
      const h = handleRef.current;
      if (!h || optsRef.current.crosshairMode === 'none') return;
      crosshairActive = true;
      localCrosshairActiveRef.current = true;
      crosshairSource = source;
      const lift = source === 'press' ? optsRef.current.crosshairOffset : 0;
      h.setCrosshair(x, y - lift);
      scheduleRender();
      reportCrosshair(reason);
    };

    const hideCrosshair = () => {
      const h = handleRef.current;
      if (!h || !crosshairActive) return;
      if (plusOpenRef.current) {
        plusOpenRef.current = false;
        plusLastRef.current = null;
        optsRef.current.onCrosshairButton?.(plusEvent('close', null));
      }
      crosshairActive = false;
      localCrosshairActiveRef.current = false;
      crosshairSource = null;
      // Fall back to the synced crosshair (if any) rather than clearing, so
      // releasing a local hover on a follower chart restores the driver's line.
      const ov = optsRef.current.crosshairOverride;
      if (ov) h.setCrosshairData(ov.timeMs, ov.price);
      else h.clearCrosshair();
      scheduleRender();
      reportCrosshair('hide');
    };

    const setPlusHover = (on: boolean) => {
      if (plusHover === on) return;
      plusHover = on;
      handleRef.current?.setCrosshairButtonState(on, plusOpenRef.current);
      scheduleRender();
    };

    const openPlus = () => {
      const h = handleRef.current;
      if (!h || plusOpenRef.current) return;
      plusOpenRef.current = true;
      h.setCrosshairButtonState(plusHover, true);
      const hit = h.getCrosshairButton();
      plusLastRef.current = hit;
      scheduleRender();
      optsRef.current.onCrosshairButton?.(plusEvent('open', hit));
    };

    const closePlusNow = () => {
      if (!plusOpenRef.current) return;
      plusOpenRef.current = false;
      plusLastRef.current = null;
      handleRef.current?.setCrosshairButtonState(plusHover, false);
      scheduleRender();
      optsRef.current.onCrosshairButton?.(plusEvent('close', null));
      if (!pointerInside) hideCrosshair();
    };
    plusCloseImplRef.current = closePlusNow;
    hideCrosshairImplRef.current = hideCrosshair;
    dismissFootprintRef.current = () => setFootprintHover(null);

    // True while a drawing tool should own input (suppress pan/zoom/crosshair).
    const drawActive = () =>
      optsRef.current.mode === 'draw' &&
      (optsRef.current.tool === 'line' ||
        optsRef.current.tool === 'box' ||
        optsRef.current.tool === 'pencil' ||
        optsRef.current.tool === 'path' ||
        positionSide(optsRef.current.tool) != null);

    // Whether the active draw tool is the box (vs the line). `1`/`0` maps to the
    // core's draft/drawing `kind`.
    const drawIsBox = () => optsRef.current.tool === 'box';

    // The pencil is drag-driven rather than click-click, so it takes its own
    // path through pointerdown/move/up instead of the two-click draft flow.
    const drawIsPencil = () => optsRef.current.tool === 'pencil';

    // The path is click-driven like line/box, but open-ended: it keeps taking
    // clicks until the user finishes it, so it has its own draft flow too.
    const drawIsPath = () => optsRef.current.tool === 'path';

    // Snap the moving anchor relative to `fixed`, using the constraint that fits
    // the shape: square for a box, 45° for a line.
    const snapMoving = (isBox: boolean, fixed: DrawPoint, x: number, y: number) =>
      isBox ? snapToSquare(fixed, x, y) : snapToLine(fixed, x, y);

    // Where the next path vertex would land: Shift-snapped to 45° off the last
    // placed vertex, like a trendline's second point.
    const pathCoordAt = (x: number, y: number): DrawPoint | null => {
      const h = handleRef.current;
      if (!h) return null;
      const last = pathRef.current?.pts.at(-1);
      return last ? snapToLine(last, x, y) : h.coordAt(x, y);
    };

    // While placing the second point, keep the live preview glued to the cursor.
    const updateGuideline = (x: number, y: number) => {
      const h = handleRef.current;
      if (!h) return;
      // A path's preview is the rubber band from its last vertex, and it only
      // exists once the first vertex is down.
      if (drawIsPath()) {
        if (!pathRef.current) return;
        const c = pathCoordAt(x, y);
        if (c) syncPathDraft(c);
        return;
      }
      const a = drawAnchorRef.current;
      if (!a) return;
      const isBox = drawIsBox();
      const c = snapMoving(isBox, a, x, y);
      if (!c) return;
      const s0 = liveDrawStyle();
      h.setDraft(
        a.timeMs,
        a.price,
        true,
        c.timeMs,
        c.price,
        true,
        s0.packed,
        s0.width,
        isBox ? 1 : 0,
      );
      scheduleRender();
    };

    // Draw-tool tap: place the first point, then commit on the second. Works for
    // both the line (two endpoints) and the box (two opposite corners).
    const handleDrawClick = (x: number, y: number) => {
      const h = handleRef.current;
      if (!h) return;

      // Position: one click places it at a default size, then the chart hands
      // control back to pan mode so its handles can be dragged straight away.
      const side = positionSide(optsRef.current.tool);
      if (side) {
        const geo = makeDefaultPosition(side, (px, py) => h.coordAt(px, py), x, y);
        if (!geo) return;
        const dp = priceDecimals();
        const round = (p: number) => Number(p.toFixed(dp));
        const [a, b] = roundPoints(geo.points);
        const id = drawingId();
        const position: PositionDrawing = {
          id,
          type: 'position',
          side,
          points: [a!, b!],
          targets: geo.targets.map(round),
          stops: geo.stops.map(round),
        };
        optsRef.current.onDrawingComplete?.(position);
        selectedIdRef.current = id;
        optsRef.current.onRequestMode?.('pan');
        return;
      }

      // Path: every click appends a vertex; the shape is finished explicitly
      // (Escape / double-click / right-click) rather than by a point count.
      if (drawIsPath()) {
        const c = pathCoordAt(x, y);
        if (!c) return;
        const s = pathRef.current ?? { pts: [] };
        pathRef.current = s;
        // At the cap, further clicks are ignored rather than silently finishing
        // the path — the user stays in control of where it ends.
        if (s.pts.length >= PATH_MAX_POINTS) return;
        s.pts.push(c);
        syncPathDraft(c);
        return;
      }

      const isBox = drawIsBox();
      if (!drawAnchorRef.current) {
        // First point: show node A; the preview follows on the next move.
        const coord = h.coordAt(x, y);
        if (!coord) return;
        drawAnchorRef.current = coord;
        const s0 = liveDrawStyle();
        h.setDraft(
          coord.timeMs,
          coord.price,
          false,
          0,
          0,
          true,
          s0.packed,
          s0.width,
          isBox ? 1 : 0,
        );
        scheduleRender();
      } else {
        // Second point: commit the shape (Shift-snapped to match the preview)
        // and clear the draft. Editing happens in pan mode via the committed shape.
        const a = drawAnchorRef.current;
        const coord = snapMoving(isBox, a, x, y);
        if (!coord) return;
        const committed = makeDrawing(
          { id: drawingId(), ...liveDrawAttrs(isBox ? 'box' : 'line') },
          isBox ? 'box' : 'line',
          [
            { timeMs: a.timeMs, price: a.price },
            { timeMs: coord.timeMs, price: coord.price },
          ],
        );
        if (committed) optsRef.current.onDrawingComplete?.(committed);
        drawAnchorRef.current = null;
        h.clearDraft();
        scheduleRender();
      }
    };

    // --- Pencil (freehand) capture ---------------------------------------
    // The stroke is captured in two parallel arrays: data-space points (what
    // gets committed, so the stroke tracks the candles) and their pixel
    // positions (what drives min-distance sampling and the RDP pass, so both
    // tolerances mean "on screen" regardless of zoom or price scale).

    const pencilStart = (x: number, y: number) => {
      const h = handleRef.current;
      if (!h) return;
      const c = h.coordAt(x, y);
      if (!c) return;
      pencilRef.current = { pts: [c], px: [{ x, y }] };
      const s0 = liveDrawStyle();
      h.startDraftStroke(s0.packed, s0.width);
      h.appendDraftPoint(c.timeMs, c.price);
      scheduleRender();
    };

    const pencilMove = (x: number, y: number) => {
      const h = handleRef.current;
      const s = pencilRef.current;
      if (!h || !s) return;
      // Skip samples the pointer barely moved between — pointermove fires far
      // faster than the stroke actually changes shape.
      const last = s.px[s.px.length - 1]!;
      if (Math.hypot(x - last.x, y - last.y) < PENCIL_MIN_DIST) return;
      const c = h.coordAt(x, y);
      if (!c) return;
      s.pts.push(c);
      s.px.push({ x, y });
      h.appendDraftPoint(c.timeMs, c.price);
      scheduleRender();
    };

    // Commit the stroke: thin it with RDP, round the coordinates, and hand it to
    // the host. Sub-threshold strokes (a stray click) are dropped, not committed
    // as a speck.
    const pencilEnd = () => {
      const h = handleRef.current;
      const s = pencilRef.current;
      pencilRef.current = null;
      if (!h) return;
      h.clearDraft();
      scheduleRender();
      if (!s || s.pts.length < 2) return;

      const keep = simplifyIndices(s.px, PENCIL_EPSILON);
      if (keep.length < 2) return;
      const stroke = makeDrawing(
        { id: drawingId(), ...liveDrawAttrs('pencil') },
        'pencil',
        roundPoints(keep.map((i) => s.pts[i]!)),
      );
      if (stroke) optsRef.current.onDrawingComplete?.(stroke);
    };

    // Reposition the grabbed endpoint at pixel (x,y), Shift-snapping to 45°
    // relative to the fixed (other) endpoint. A path vertex has two neighbours
    // and no single anchor to constrain against, so it just follows the cursor.
    const moveGrab = (x: number, y: number) => {
      const h = handleRef.current;
      const g = grabRef.current;
      if (!h || !g) return;
      const c = g.isPath ? h.coordAt(x, y) : snapMoving(g.isBox, g.fixed, x, y);
      if (!c) return;
      lastCoordRef.current = c;
      if (g.isPath) h.moveDrawingVertex(g.index, g.endpoint, c.timeMs, c.price);
      else h.moveDrawingEndpoint(g.index, g.endpoint, c.timeMs, c.price);
      scheduleRender();
    };

    const onPointerDown = (e: PointerEvent) => {
      const h = handleRef.current;
      if (!h) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return; // left button only
      const { x, y } = rel(e);
      shiftHeld = e.shiftKey;
      lastX = x;
      lastY = y;
      el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, { x, y });
      if (pointers.size === 1) markViewport();

      // The plus button can overhang the price-axis strip, so it's tested
      // before the region decides what this press is.
      plusPress = false;
      if (pointers.size === 1 && !drawActive() && h.hitTestCrosshairButton(x, y)) {
        plusPress = true;
        downX = x;
        downY = y;
        moved = false;
        return;
      }
      // Anywhere else closes an open button, and the press carries on as usual.
      closePlusNow();

      if (pointers.size === 2) {
        clearLongPress();
        hideCrosshair();
        // The zoom this starts is applied in onPointerMove's pinch branch, which
        // returns before the drag mutators below — so it needs its own dismissal.
        setFootprintHover(null);
        const pts = [...pointers.values()];
        const sx = Math.abs(pts[0]!.x - pts[1]!.x);
        const sy = Math.abs(pts[0]!.y - pts[1]!.y);
        pinch.spanX = sx;
        pinch.spanY = sy;
        pinch.ratioX = 1;
        pinch.ratioY = 1;
        pinch.enableX = sx >= MIN_SPAN && sx >= sy * AXIS_RATIO;
        pinch.enableY = sy >= MIN_SPAN && sy >= sx * AXIS_RATIO;
        pinch.active = true;
        return;
      }

      // Single pointer: classify region; arm long-press → crosshair (touch/pen).
      downX = x;
      downY = y;
      moved = false;
      panMode = regionAt(x, y);

      // Pencil: the press itself starts the stroke and owns the pointer for its
      // whole duration — no long-press crosshair, no pan.
      if (drawIsPencil() && drawActive() && panMode === 'chart') {
        pencilStart(x, y);
        return;
      }

      // Editing (pan mode, chart area): grab a handle to drag it now; otherwise
      // record the hit so a stationary release can select a body / deselect.
      downHitRef.current = null;
      priceCloseRef.current = null;
      if (!drawActive() && panMode === 'chart') {
        // Price lines render over the drawings layer, so they get first refusal
        // on the pointer.
        const plHit = h.hitTestPriceLine(x, y);
        const pl = plHit ? (optsRef.current.priceLines ?? [])[plHit.index] : undefined;
        if (plHit && pl) {
          if (plHit.part === 1) {
            // Close button: resolve on a stationary release, so a drag that
            // happens to start on the button pans instead of cancelling an order.
            priceCloseRef.current = { id: pl.id };
            return; // no long-press crosshair under the button
          }
          // Seed the preview at the committed price so the label and badge are
          // already in drag styling before the first move.
          priceDragRef.current = { index: plHit.index, id: pl.id, price: pl.price };
          h.setPriceLineDrag(plHit.index, pl.price);
          el.style.cursor = 'ns-resize';
          scheduleRender();
          return; // the line drag owns this pointer — no pan / long-press
        }

        const hit = h.hitTestDrawing(x, y);
        const gd = hit ? (optsRef.current.drawings ?? [])[hit.index] : undefined;
        // Position: a handle (reported only while selected) reshapes it, and a
        // press anywhere on the body drags it at once, selecting it if needed.
        // A locked position falls through, so the press still selects it.
        if (hit && gd && gd.type === 'position' && !gd.locked) {
          const start = h.coordAt(x, y);
          const handle = isPositionHandle(hit.part);
          if (start && (handle || hit.part === POSITION_BODY_PART)) {
            selectedIdRef.current = gd.id;
            posEditRef.current = {
              index: hit.index,
              id: gd.id,
              part: hit.part,
              start,
              d0: gd,
              live: gd,
            };
            el.style.cursor = handle ? (hit.part <= 1 ? 'ew-resize' : 'ns-resize') : 'move';
            applySelection();
            return; // the position edit owns this pointer — no pan / long-press
          }
        }
        // Handle/corner/vertex grab: line endpoints (part 0/1), box corners
        // (part 0..3), or a path vertex (part DRAW_PART_VERTEX + i). A pencil
        // has no handles at all — its end anchors translate the stroke like any
        // other part of it — so it never takes this path.
        if (hit && gd && gd.type === 'path' && hit.part >= DRAW_PART_VERTEX) {
          const vertex = hit.part - DRAW_PART_VERTEX;
          const pt = gd.points[vertex];
          if (pt) {
            grabRef.current = {
              index: hit.index,
              id: gd.id,
              endpoint: vertex,
              fixed: pt,
              isBox: false,
              isPath: true,
            };
            lastCoordRef.current = null;
            applySelection(); // enlarge the grabbed handle
            return; // the vertex drag owns this pointer — no pan / long-press
          }
        }
        if (hit && gd && gd.type === 'box' && hit.part <= 3) {
          // A box corner: the diagonally opposite corner stays fixed. Normalize
          // the core so endpoint 0 = grabbed corner, endpoint 1 = diagonal, then
          // the line's endpoint-drag path resizes it (all corners stay 90°).
          const corners = boxCorners(gd.points);
          const grabbed = corners[hit.part];
          const diagonal = corners[(hit.part + 2) % 4];
          h.moveDrawingEndpoint(hit.index, 0, grabbed.timeMs, grabbed.price);
          h.moveDrawingEndpoint(hit.index, 1, diagonal.timeMs, diagonal.price);
          grabRef.current = {
            index: hit.index,
            id: gd.id,
            endpoint: 0,
            fixed: diagonal,
            isBox: true,
          };
          lastCoordRef.current = grabbed;
          applySelection(); // enlarge the grabbed handle
          return; // the handle drag owns this pointer — no pan / long-press
        }
        if (hit && gd && gd.type === 'line' && hit.part <= 1) {
          grabRef.current = {
            index: hit.index,
            id: gd.id,
            endpoint: hit.part,
            fixed: gd.points[hit.part === 0 ? 1 : 0], // the other end stays put
            isBox: false,
          };
          lastCoordRef.current = null;
          applySelection(); // enlarge the grabbed handle
          return; // the handle drag owns this pointer — no pan / long-press
        }
        // Body of the already-selected shape → translate the whole shape on drag.
        // Line body is part 2, box body (interior/edge) 4, pencil stroke 5,
        // path 6. A locked shape skips this and falls through to downHitRef, so
        // the press still selects it — it just doesn't move.
        const isBody =
          hit != null && gd != null && !gd.locked && hit.part === bodyPart(gd.type);
        if (hit && isBody) {
          const list = optsRef.current.drawings ?? [];
          const selIdx = selectedIdRef.current
            ? list.findIndex((d) => d.id === selectedIdRef.current)
            : -1;
          if (hit.index === selIdx && selIdx >= 0) {
            const start = h.coordAt(x, y);
            const d = list[selIdx];
            if (start && d) {
              const first = d.points[0]!;
              const last = d.points[d.points.length - 1]!;
              dragLineRef.current = {
                index: selIdx,
                id: d.id,
                startTime: start.timeMs,
                startPrice: start.price,
                a0: first,
                b0: last,
                lastA: first,
                lastB: last,
                // A whole point list can't be restated cheaply each frame, so a
                // stroke or path keeps its original points and is nudged with
                // relative translate calls.
                ...(isMultiPoint(d.type)
                  ? { points0: d.points, appliedTime: 0, appliedPrice: 0 }
                  : {}),
              };
              el.style.cursor = 'move';
              return; // the shape drag owns this pointer — no pan / long-press
            }
          }
        }
        downHitRef.current = hit; // non-selected body or miss → resolved on release
      }

      if (
        e.pointerType !== 'mouse' &&
        (panMode === 'chart' || panMode === 'indicator') &&
        !drawActive() &&
        optsRef.current.crosshairMode !== 'none'
      ) {
        longPressTimer = setTimeout(() => {
          longPressTimer = null;
          if (!moved) {
            // Touch parity with React Native: the crosshair takes the pane over,
            // so it can't share it with a tooltip. Only the *press* crosshair
            // does this — the hover one tracks every mouse move, and dismissing
            // on it would close the tooltip the moment the pointer reached a badge.
            setFootprintHover(null);
            showCrosshair(downX, downY, 'press', 'show');
          }
        }, LONG_PRESS_MS);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const h = handleRef.current;
      if (!h) return;
      const { x, y } = rel(e);
      shiftHeld = e.shiftKey;
      lastX = x;
      lastY = y;

      // Hover (mouse, no button) → crosshair follows the cursor on the chart.
      if (!pointers.has(e.pointerId)) {
        if (e.pointerType === 'mouse') pointerInside = true;
        if (e.pointerType === 'mouse' && pointers.size === 0) {
          // Draw mode: no crosshair; the guideline tracks the cursor instead.
          if (drawActive()) {
            el.style.cursor = 'crosshair';
            updateGuideline(x, y);
            return;
          }
          // Over the plus button the crosshair holds still, so the button stays
          // put under the cursor. While it's open the crosshair is pinned and
          // nothing else on the chart reacts to hover.
          const onPlus = h.hitTestCrosshairButton(x, y) != null;
          setPlusHover(onPlus);
          if (onPlus || plusOpenRef.current) {
            if (onPlus) {
              setFootprintHover(null);
              setPriceHover(-1, -1);
            }
            el.style.cursor = onPlus ? 'pointer' : '';
            return;
          }
          const region = regionAt(x, y);
          // Footprint badges get first refusal: a badge is a ~9px circle while a
          // price line's grab band spans the pane, so testing lines first would
          // let one swallow any badge it happens to cross.
          const fpHit = region === 'chart' ? h.hitTestFootprint(x, y) : null;
          setFootprintHover(fpHit);
          // Price lines are chrome laid over the pane, so hovering one wins over
          // the region's own cursor.
          const plHit =
            region === 'chart' && !fpHit ? h.hitTestPriceLine(x, y) : null;
          setPriceHover(plHit?.index ?? -1, plHit?.part ?? -1);
          el.style.cursor = fpHit
            ? 'pointer'
            : plHit
            ? plHit.part === 1
              ? 'pointer'
              : 'ns-resize'
            : region === 'separator'
              ? 'row-resize'
              : region === 'indicator-axis'
                ? 'ns-resize'
                : '';
          if (region === 'chart' || region === 'indicator') {
            showCrosshair(x, y, 'hover', crosshairActive ? 'move' : 'show');
          } else {
            hideCrosshair();
          }
        }
        return;
      }

      const prev = pointers.get(e.pointerId)!;
      const dx = x - prev.x;
      const dy = y - prev.y;
      pointers.set(e.pointerId, { x, y });

      if (plusPress) {
        if (!moved && Math.hypot(x - downX, y - downY) > MOVE_THRESH) moved = true;
        return;
      }

      // Freehand stroke in progress: extend it. Deliberately ahead of the
      // MOVE_THRESH gate below — a pencil records from the very first pixel, so
      // waiting for a 6px "is this a drag?" threshold would clip every stroke's
      // start.
      if (pencilRef.current) {
        pencilMove(x, y);
        return;
      }

      // Price-line drag: preview the price under the pointer live, with no move
      // threshold, and never pan. A drag cancelled with Escape keeps the pointer
      // — it just stops previewing, so the chart doesn't lurch into a pan.
      if (priceDragRef.current) {
        const g = priceDragRef.current;
        const c = g.cancelled ? null : h.coordAt(x, y);
        if (c) {
          g.price = c.price;
          h.setPriceLineDrag(g.index, c.price);
          optsRef.current.onPriceLineDrag?.(g.id, c.price);
          if (!moved && Math.hypot(x - downX, y - downY) > MOVE_THRESH) moved = true;
          scheduleRender();
        }
        return;
      }

      // Position edit: reshape by the grabbed handle or move by the body, live.
      if (posEditRef.current) {
        const g = posEditRef.current;
        const c = h.coordAt(x, y);
        if (c) {
          g.live =
            g.part === POSITION_BODY_PART
              ? translatePosition(g.d0, c.timeMs - g.start.timeMs, c.price - g.start.price)
              : resizePosition(g.d0, g.part, c);
          applyPositionGeometry(h, g.index, g.live);
          if (!moved && Math.hypot(x - downX, y - downY) > MOVE_THRESH) moved = true;
          scheduleRender();
        }
        return;
      }

      // Handle drag (pan-mode editing): reposition the grabbed endpoint live,
      // with no move threshold, and never pan.
      if (grabRef.current) {
        moveGrab(x, y);
        return;
      }

      // Shape translate (pan-mode editing): shift the whole drawing by the
      // pointer's data-space delta, live, no threshold, never pan.
      if (dragLineRef.current) {
        const g = dragLineRef.current;
        const c = h.coordAt(x, y);
        if (c) {
          const dT = c.timeMs - g.startTime;
          const dP = c.price - g.startPrice;
          if (g.points0) {
            // Pencil: nudge the core by the change since the last move, since
            // restating a whole path every frame would be wasteful. Only the
            // live preview accumulates; the committed payload below is computed
            // from the originals, so no float drift is persisted.
            h.translateDrawing(g.index, dT - (g.appliedTime ?? 0), dP - (g.appliedPrice ?? 0));
            g.appliedTime = dT;
            g.appliedPrice = dP;
          } else {
            g.lastA = { timeMs: g.a0.timeMs + dT, price: g.a0.price + dP };
            g.lastB = { timeMs: g.b0.timeMs + dT, price: g.b0.price + dP };
            h.moveDrawingEndpoint(g.index, 0, g.lastA.timeMs, g.lastA.price);
            h.moveDrawingEndpoint(g.index, 1, g.lastB.timeMs, g.lastB.price);
          }
          if (!moved && Math.hypot(x - downX, y - downY) > MOVE_THRESH) moved = true;
          scheduleRender();
        }
        return;
      }

      // Two-finger directional pinch (disabled while drawing).
      if (pointers.size >= 2 && pinch.active && !drawActive()) {
        const pts = [...pointers.values()];
        const focalX = (pts[0]!.x + pts[1]!.x) / 2;
        const focalY = (pts[0]!.y + pts[1]!.y) / 2;
        let frameX = 1;
        if (pinch.enableX) {
          const r = Math.max(Math.abs(pts[0]!.x - pts[1]!.x), MIN_SPAN) / pinch.spanX;
          frameX = r / pinch.ratioX;
          pinch.ratioX = r;
        }
        let frameY = 1;
        if (pinch.enableY) {
          const r = Math.max(Math.abs(pts[0]!.y - pts[1]!.y), MIN_SPAN) / pinch.spanY;
          frameY = r / pinch.ratioY;
          pinch.ratioY = r;
        }
        if (frameX !== 1 || frameY !== 1) {
          h.zoom(frameX, frameY, focalX, focalY);
          scheduleRender();
        }
        return;
      }

      if (!moved && Math.hypot(x - downX, y - downY) > MOVE_THRESH) {
        moved = true;
        clearLongPress();
      }
      if (!moved) return;

      // Draw mode: a press-drag neither pans nor moves a crosshair; if a point
      // is down, keep the guideline tracking the cursor so a drag still previews.
      if (drawActive()) {
        if (panMode === 'chart') updateGuideline(x, y);
        return;
      }

      // Chart-area drag with the (press) crosshair up moves the crosshair.
      if (
        crosshairActive &&
        crosshairSource === 'press' &&
        (panMode === 'chart' || panMode === 'indicator')
      ) {
        showCrosshair(x, y, 'press', 'move');
        return;
      }

      // Past the draw-mode and crosshair-move returns above, so everything from
      // here moves the viewport out from under an open tooltip.
      setFootprintHover(null);

      if (panMode === 'price-axis') h.scalePriceAxis(dy);
      else if (panMode === 'time-axis') h.scaleTimeAxis(dx);
      else if (panMode === 'separator') h.resizeIndicatorPane(dy);
      else if (panMode === 'indicator-axis') h.scaleIndicatorAxis(downY, dy);
      else if (panMode === 'indicator') h.pan(dx, 0);
      else h.translate(dx, dy);

      // Keep a hover crosshair glued to the cursor while dragging — the chart
      // pans under it, so re-snap to whatever candle is now beneath the cursor.
      if (crosshairActive && crosshairSource === 'hover') {
        h.setCrosshair(x, y);
        reportCrosshair('move');
      }
      scheduleRender();
    };

    const endPointer = (e: PointerEvent) => {
      shiftHeld = e.shiftKey; // so a Shift-held draw commit matches the guideline
      const had = pointers.delete(e.pointerId);
      clearLongPress();
      if (pointers.size < 2) pinch.active = false;
      if (!had) return;

      // Plus button release: a stationary click toggles it.
      if (plusPress && pointers.size === 0) {
        plusPress = false;
        if (!moved) {
          if (plusOpenRef.current) closePlusNow();
          else openPlus();
        }
        return;
      }

      // Pencil release: commit the stroke (simplified + rounded). The tool stays
      // active so the next press starts another stroke.
      if (pencilRef.current && pointers.size === 0) {
        pencilEnd();
        el.style.cursor = 'crosshair';
        return;
      }

      // Price-line drag release. The preview always drops here: the line is a
      // controlled prop, so it only really moves once the host restates it —
      // which means a rejected (or ignored) move reverts on its own.
      if (priceDragRef.current && pointers.size === 0) {
        const g = priceDragRef.current;
        priceDragRef.current = null;
        handleRef.current?.setPriceLineDrag(-1, 0);
        if (moved && !g.cancelled) optsRef.current.onPriceLineDragEnd?.(g.id, g.price);
        el.style.cursor = '';
        scheduleRender();
        return;
      }

      // Close-button release: only a stationary press counts, so dragging off the
      // button is a way out of a mis-tap.
      if (priceCloseRef.current && pointers.size === 0) {
        const g = priceCloseRef.current;
        priceCloseRef.current = null;
        if (!moved) optsRef.current.onPriceLineClose?.(g.id);
        el.style.cursor = '';
        return;
      }

      // Position edit release: persist the new geometry (rounded like every
      // other committed shape), keep it selected, and un-grab.
      if (posEditRef.current && pointers.size === 0) {
        const g = posEditRef.current;
        posEditRef.current = null;
        if (moved) {
          const dp = priceDecimals();
          const round = (p: number) => Number(p.toFixed(dp));
          const [a, b] = roundPoints(g.live.points);
          optsRef.current.onDrawingChange?.({
            ...g.live,
            points: [a!, b!],
            targets: g.live.targets.map(round),
            stops: g.live.stops.map(round),
          });
        } else {
          // Under the drag threshold this was a click: undo any sub-threshold
          // preview so the core matches the committed geometry again.
          const h = handleRef.current;
          if (h) applyPositionGeometry(h, g.index, g.d0);
        }
        applySelection();
        el.style.cursor = '';
        return;
      }

      // Handle-drag release (editing): persist the moved endpoint, keep it
      // selected, and un-grab (drops the 50% enlarge).
      if (grabRef.current && pointers.size === 0) {
        const g = grabRef.current;
        grabRef.current = null;
        const list = optsRef.current.drawings ?? [];
        const d = list[g.index];
        const c = lastCoordRef.current;
        if (d && c) {
          // Path: keep every vertex but the dragged one. Box: the two opposite
          // corners are the dragged corner + its fixed diagonal
          // (order-independent). Line: replace the grabbed endpoint, keeping the
          // other in place.
          const movedPt = { timeMs: c.timeMs, price: c.price };
          let pts: DrawPoint[];
          if (g.isPath) {
            pts = roundPoints(d.points.map((p, i) => (i === g.endpoint ? movedPt : p)));
          } else {
            pts = g.isBox ? [movedPt, g.fixed] : [d.points[0]!, d.points[1]!];
            if (!g.isBox) pts[g.endpoint] = movedPt;
          }
          const next = makeDrawing(styleOf(d), d.type, pts);
          if (next) optsRef.current.onDrawingChange?.(next);
        }
        applySelection();
        el.style.cursor = '';
        return;
      }

      // Shape-translate release: persist the moved drawing, keep it selected.
      if (dragLineRef.current && pointers.size === 0) {
        const g = dragLineRef.current;
        dragLineRef.current = null;
        if (moved) {
          const list = optsRef.current.drawings ?? [];
          const d = list[g.index];
          if (d) {
            // Pencil/path: recompute every point from the originals + the total
            // delta, so what's persisted carries none of the live preview's
            // accumulated float error.
            const pts = g.points0
              ? roundPoints(
                  g.points0.map((p) => ({
                    timeMs: p.timeMs + (g.appliedTime ?? 0),
                    price: p.price + (g.appliedPrice ?? 0),
                  })),
                )
              : [g.lastA, g.lastB];
            const next = makeDrawing(styleOf(d), d.type, pts);
            if (next) optsRef.current.onDrawingChange?.(next);
          }
        }
        applySelection();
        el.style.cursor = '';
        return;
      }

      // Draw mode: a stationary tap in the chart places a point (or exits on
      // click-away). Drags are ignored (no pan). Crosshair logic is skipped.
      if (drawActive() && pointers.size === 0) {
        if (!moved && panMode === 'chart') handleDrawClick(downX, downY);
        else el.style.cursor = 'crosshair';
        return;
      }

      // Editing tap (pan mode): a stationary click on a line body selects it;
      // on empty space it deselects. (Skip a long-press, which owns the crosshair.)
      if (pointers.size === 0 && !moved && panMode === 'chart' && crosshairSource !== 'press') {
        const hit = downHitRef.current;
        const list = optsRef.current.drawings ?? [];
        const hitDrawing = hit ? list[hit.index] : undefined;
        // Body hit: line 2, box 4, pencil 5, path 6.
        const isBodyHit =
          hit != null && hitDrawing != null && hit.part === bodyPart(hitDrawing.type);
        if (hit && isBodyHit && hitDrawing) {
          selectedTRef.current = hit.t; // remember where along the line it was grabbed
          if (selectedIdRef.current !== hitDrawing.id) {
            selectedIdRef.current = hitDrawing.id;
            applySelection();
          }
        } else if (!hit && selectedIdRef.current != null) {
          selectedIdRef.current = null;
          applySelection();
        }
      }

      // Press crosshair is active only while held — release dismisses it.
      if (crosshairSource === 'press' && pointers.size === 0) {
        hideCrosshair();
      } else if (pointers.size === 0) {
        reportViewport();
      }
      if (pointers.size === 0) el.style.cursor = '';
    };

    const onPointerLeave = () => {
      pointerInside = false;
      setPlusHover(false);
      // A pinned crosshair stays up: the pointer is on its way to the host's menu.
      if (crosshairSource === 'hover' && !plusOpenRef.current) hideCrosshair();
      setPriceHover(-1, -1);
      setFootprintHover(null);
      el.style.cursor = '';
    };

    // Double-click finishes the path at the vertex just placed. Both of the
    // clicks already went through handleDrawClick, so the duplicate vertex the
    // second one added is dropped inside commitPath.
    //
    // With no path open, a double-click on the price axis puts the price scale
    // back to its default: the fit `autoscaleY` starts from, or from a manual
    // scale to the auto-fit.
    const onDoubleClick = (e: MouseEvent) => {
      if (pathRef.current) {
        e.preventDefault();
        commitPath();
        return;
      }
      const h = handleRef.current;
      if (!h || drawActive()) return;
      const { x, y } = rel(e);
      // The plus button can overhang the strip; those clicks were for it.
      if (regionAt(x, y) !== 'price-axis' || h.hitTestCrosshairButton(x, y)) return;
      e.preventDefault();
      h.resetPriceScale();
      scheduleRender();
    };

    // Right-click also finishes the path, the one-handed way out when the
    // pointer is already where it should end.
    const onContextMenu = (e: MouseEvent) => {
      if (!pathRef.current) return;
      e.preventDefault();
      commitPath();
    };

    const onWheel = (e: WheelEvent) => {
      const h = handleRef.current;
      if (!h) return;
      e.preventDefault();
      // Draw mode: no pan/zoom from the wheel (keeps placed points stable).
      if (drawActive()) return;
      // Every branch below moves the viewport, and the pointer hasn't moved, so
      // nothing else would re-evaluate the hover.
      setFootprintHover(null);
      closePlusNow();
      if (wheelSettleTimer == null) markViewport();
      const { x, y } = rel(e);
      const region = regionAt(x, y);
      const delta = e.deltaY || e.deltaX;
      if (region === 'price-axis' || region === 'indicator-axis') {
        // Over a y-axis the wheel scales that axis alone, whatever the
        // modifiers: the same step as a notch of plot zoom, as a drag distance.
        const dragPx = (Math.exp(delta * WHEEL_K) - 1) * AXIS_DRAG_SENSITIVITY;
        if (region === 'price-axis') h.scalePriceAxis(dragPx);
        else h.scaleIndicatorAxis(y, dragPx);
      } else if (region === 'time-axis') {
        // Over the time axis it only ever moves time — a pinch included.
        if (e.shiftKey) h.pan(-delta, 0);
        else if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) h.pan(-e.deltaX, 0);
        else h.zoom(Math.exp(-delta * WHEEL_K), 1, x, y);
      } else if (e.ctrlKey || e.metaKey) {
        // Trackpad pinch (sent as ctrl+wheel) / ctrl+wheel → zoom both axes.
        const f = Math.exp(-e.deltaY * WHEEL_K);
        h.zoom(f, f, x, y);
      } else if (e.shiftKey) {
        // Shift+wheel → horizontal pan (mouse-wheel-only users).
        h.pan(-(e.deltaX || e.deltaY), 0);
      } else if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        // Horizontal scroll → pan the time axis (scroll right = forward in time).
        h.pan(-e.deltaX, 0);
      } else {
        // Vertical scroll → zoom the time window around the cursor.
        const f = Math.exp(-e.deltaY * WHEEL_K);
        h.zoom(f, 1, x, y);
      }
      scheduleRender();
      if (wheelSettleTimer != null) clearTimeout(wheelSettleTimer);
      wheelSettleTimer = setTimeout(() => {
        wheelSettleTimer = null;
        reportViewport();
      }, WHEEL_SETTLE_MS);
    };

    // Shift press/release re-applies the 45° constraint live at the last cursor
    // position — even with the mouse still — while drawing or dragging a handle.
    const onShiftKey = (e: KeyboardEvent) => {
      if (e.key !== 'Shift') return;
      const held = e.type === 'keydown';
      if (held === shiftHeld) return;
      shiftHeld = held;
      if (drawAnchorRef.current || pathRef.current) updateGuideline(lastX, lastY);
      else if (grabRef.current) moveGrab(lastX, lastY);
    };

    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && plusOpenRef.current) closePlusNow();
    };

    el.addEventListener('pointerdown', onPointerDown);
    el.addEventListener('pointermove', onPointerMove);
    el.addEventListener('pointerup', endPointer);
    el.addEventListener('pointercancel', endPointer);
    el.addEventListener('pointerleave', onPointerLeave);
    el.addEventListener('dblclick', onDoubleClick);
    el.addEventListener('contextmenu', onContextMenu);
    el.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onShiftKey);
    window.addEventListener('keyup', onShiftKey);
    window.addEventListener('keydown', onEscape);

    return () => {
      closePlusNow();
      plusCloseImplRef.current = null;
      hideCrosshairImplRef.current = null;
      dismissFootprintRef.current = null;
      clearLongPress();
      if (wheelSettleTimer != null) clearTimeout(wheelSettleTimer);
      el.removeEventListener('pointerdown', onPointerDown);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerup', endPointer);
      el.removeEventListener('pointercancel', endPointer);
      el.removeEventListener('pointerleave', onPointerLeave);
      el.removeEventListener('dblclick', onDoubleClick);
      el.removeEventListener('contextmenu', onContextMenu);
      el.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onShiftKey);
      window.removeEventListener('keyup', onShiftKey);
      window.removeEventListener('keydown', onEscape);
    };
  }, [containerRef, handleRef, scheduleRender, dismissFootprintRef, gesturesOff, commitPath, syncPathDraft, roundPoints, liveDrawStyle, liveDrawAttrs, plusEvent]);
}
