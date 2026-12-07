// Touch drawing for React Native: placing new drawings in `draw` mode and
// selecting / reshaping / moving committed ones in `pan` mode. VroomChart owns
// the gesture recognizers and hands the relevant events to this hook, which
// drives the core's drawing layer through the JSI handle.
//
// Placement follows the TradingView mobile model rather than the web's
// click-to-place: a finger would hide the exact spot it lands on, so line, box
// and path are placed at a cursor the user drags like a trackpad, one tap per
// point, with a live preview from the last point to the cursor. A pencil
// stroke is the exception: it follows the finger directly.
//
// The drawings stay controlled: new shapes go out through onDrawingComplete
// and edits through onDrawingChange, and nothing is final until the host hands
// the updated array back through `drawings`.

import { useCallback, useEffect, useMemo, useRef } from 'react';
import type {
  ChartMode,
  DefaultDrawingStyle,
  Drawing,
  DrawingSelection,
  DrawPoint,
  DrawTool,
} from '@vroomchart/types';

import { newDrawingAttrs, resolveDrawingStyle } from './drawingStyle';
import {
  boxCorners,
  bodyPart,
  DRAW_PART_VERTEX,
  drawingId,
  drawingsKeyOf,
  drawingToSpec,
  isHandlePart,
  isValidDrawing,
  makeDrawing,
  PATH_MAX_POINTS,
  selectionChanged,
  styleOf,
} from './drawings';
import type { ChartFrame, ChartHandle } from './jsi';
import { simplifyIndices } from './simplify';
import type { DrawingDraftControls, DrawingProgress } from './types';

// Freehand capture: drop samples closer than this (px), then thin the stroke
// with RDP at this tolerance (px) before committing it.
const PENCIL_MIN_DIST = 2;
const PENCIL_EPSILON = 1;

// A fingertip is far less precise than a mouse pointer, so a touch also probes
// rings around itself (px). A handle anywhere in reach wins over a body hit,
// since handles are the smaller targets.
const TOUCH_PROBE: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [[0, 0]];
  for (const r of [10, 20]) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      out.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }
  return out;
})();

type Region = 'chart' | 'price-axis' | 'time-axis' | 'indicator';

export type DrawingOptions = {
  handle: ChartHandle | null;
  width: number;
  height: number;
  applyFrame: (frame: ChartFrame | null) => void;
  hitAxis: (x: number, y: number) => Region;
  /** Whether the chart's crosshair is enabled; the draw cursor reuses it. */
  showCursorCrosshair: boolean;
  mode?: ChartMode;
  tool?: DrawTool;
  drawingStyle?: DefaultDrawingStyle;
  drawings?: Drawing[];
  onDrawingComplete?: (drawing: Drawing) => void;
  onDrawingChange?: (drawing: Drawing) => void;
  onSelectionChange?: (selection: DrawingSelection | null) => void;
  onModeChange?: (mode: ChartMode) => void;
  onDrawingProgress?: (progress: DrawingProgress | null) => void;
  drawingRef?: { current: DrawingDraftControls | null };
};

/** A handle being dragged: line endpoint, box corner, or path vertex. */
type Grab = {
  index: number;
  drawing: Drawing;
  /** Endpoint (0/1) for a line or normalized box, vertex index for a path. */
  endpoint: number;
  /** Where the handle sat when the drag began, as data and in px. */
  start: DrawPoint;
  startPx: { x: number; y: number };
  /** For a box: the fixed diagonal corner. */
  fixed?: DrawPoint;
  last: DrawPoint | null;
};

/** A selected shape being moved by its body. */
type BodyDrag = {
  index: number;
  drawing: Drawing;
  start: DrawPoint;
  /** Delta already applied to the core (multi-point shapes move relatively). */
  applied: { time: number; price: number };
  delta: { time: number; price: number };
};

export type DrawingGestures = {
  /** True while a drawing tool owns chart-area input. */
  drawActive: boolean;
  /** Records where a one-finger pan began, before it activates. */
  panBegin: (x: number, y: number) => void;
  /** Called when any pan activates, so the tap that ends it is ignored. */
  noteDrag: () => void;
  /** Called when a chart-area pan activates; true when drawing takes it over. */
  panStart: (x: number, y: number) => boolean;
  panMove: (e: { x: number; y: number; changeX: number; changeY: number }) => void;
  panEnd: () => void;
  /** Handles a single tap; true when drawing consumed it. */
  tap: (x: number, y: number) => boolean;
  /** Re-syncs the cursor preview and selection rect after the viewport moved. */
  afterViewportChange: () => void;
};

export function useDrawing(opts: DrawingOptions): DrawingGestures {
  const optsRef = useRef(opts);
  optsRef.current = opts;
  const { handle, width, height, mode, tool, drawings } = opts;

  const drawActive =
    mode === 'draw' && (tool === 'line' || tool === 'box' || tool === 'pencil' || tool === 'path');
  const drawActiveRef = useRef(drawActive);
  drawActiveRef.current = drawActive;

  // Placement state.
  const cursorRef = useRef<{ x: number; y: number } | null>(null);
  const anchorRef = useRef<DrawPoint | null>(null);
  const pathRef = useRef<DrawPoint[] | null>(null);
  const pencilRef = useRef<{ pts: DrawPoint[]; px: { x: number; y: number }[] } | null>(null);
  // Editing state.
  const selectedIdRef = useRef<string | null>(null);
  const pendingSelectIdRef = useRef<string | null>(null);
  const grabRef = useRef<Grab | null>(null);
  const dragRef = useRef<BodyDrag | null>(null);
  const beganRef = useRef<{ x: number; y: number } | null>(null);
  // Whether the current touch turned into a drag. The tap recognizer still
  // fires when such a touch lifts, and a drag that moved the cursor must not
  // also place a point there.
  const draggedRef = useRef(false);
  const lastSelection = useRef<DrawingSelection | null>(null);
  const lastProgressKey = useRef<string | null>(null);

  const validDrawings = useMemo(() => (drawings ?? []).filter(isValidDrawing), [drawings]);
  const drawingsRef = useRef(validDrawings);
  drawingsRef.current = validDrawings;
  const drawingsKey = drawingsKeyOf(drawings);

  const paneRect = useCallback(() => {
    const h = optsRef.current.handle;
    if (!h) return null;
    const { yAxisWidth, xAxisHeight, indicatorHeight } = h.getAxisMetrics();
    const { width: w, height: ht } = optsRef.current;
    return { right: w - yAxisWidth, bottom: ht - xAxisHeight - indicatorHeight };
  }, []);

  // The data point under the cursor. With the crosshair showing, time snaps to
  // the slot its vertical line marks, so the point lands where the user sees it.
  const cursorPoint = useCallback((): DrawPoint | null => {
    const h = optsRef.current.handle;
    const c = cursorRef.current;
    if (!h || !c) return null;
    const free = h.coordAt(c.x, c.y);
    if (!free) return null;
    if (!optsRef.current.showCursorCrosshair) return free;
    const info = h.getCrosshairInfo();
    return info ? { timeMs: info.timeMs, price: free.price } : free;
  }, []);

  const emitProgress = useCallback((progress: DrawingProgress | null) => {
    const key = progress ? `${progress.tool}|${progress.pointsPlaced}` : null;
    if (key === lastProgressKey.current) return;
    lastProgressKey.current = key;
    optsRef.current.onDrawingProgress?.(progress);
  }, []);

  const placedCount = useCallback(() => {
    if (pathRef.current) return pathRef.current.length;
    return anchorRef.current ? 1 : 0;
  }, []);

  const reportProgress = useCallback(() => {
    const t = optsRef.current.tool;
    if (!drawActiveRef.current || !t) emitProgress(null);
    else emitProgress({ tool: t, pointsPlaced: placedCount() });
  }, [emitProgress, placedCount]);

  // Restates the draft preview for the cursor's current position.
  const syncDraft = useCallback(() => {
    const h = optsRef.current.handle;
    if (!h) return;
    const s = resolveDrawingStyle(optsRef.current.drawingStyle);
    const t = optsRef.current.tool;
    const c = cursorPoint();
    if (t === 'path' && pathRef.current?.length) {
      h.setDraftPath(pathRef.current, c, s.packed, s.width);
    } else if ((t === 'line' || t === 'box') && anchorRef.current) {
      const a = anchorRef.current;
      h.setDraft(a.timeMs, a.price, c != null, c?.timeMs ?? 0, c?.price ?? 0, true, s.packed, s.width, t === 'box' ? 1 : 0);
    } else if (c && !optsRef.current.showCursorCrosshair) {
      // No crosshair to mark the cursor, so a lone node dot does.
      h.setDraft(c.timeMs, c.price, false, 0, 0, false, s.packed, s.width, 0);
    } else {
      h.clearDraft();
    }
  }, [cursorPoint]);

  // Paints the current state. In draw mode the crosshair moves to the cursor
  // first, since the draft's end snaps to the slot it marks, and only then is
  // the draft restated and the frame rendered.
  const paint = useCallback(() => {
    const { handle: h, applyFrame, showCursorCrosshair } = optsRef.current;
    if (!h) return;
    const c = cursorRef.current;
    if (c && drawActiveRef.current) {
      if (showCursorCrosshair) h.setCrosshair(c.x, c.y);
      syncDraft();
    }
    applyFrame(h.render());
  }, [syncDraft]);

  const resetDraft = useCallback(() => {
    anchorRef.current = null;
    pathRef.current = null;
    pencilRef.current = null;
    optsRef.current.handle?.clearDraft();
  }, []);

  // ---- Selection ----------------------------------------------------------

  const selectedIndex = useCallback(() => {
    const id = selectedIdRef.current;
    return id ? drawingsRef.current.findIndex((d) => d.id === id) : -1;
  }, []);

  const emitSelection = useCallback(() => {
    const h = optsRef.current.handle;
    const idx = selectedIndex();
    const d = idx >= 0 ? drawingsRef.current[idx] : undefined;
    const rect = d && h ? h.drawingBounds(idx) : null;
    const next = d && rect ? { drawing: d, rect } : null;
    if (!selectionChanged(lastSelection.current, next)) return;
    lastSelection.current = next;
    optsRef.current.onSelectionChange?.(next);
  }, [selectedIndex]);

  const select = useCallback(
    (id: string | null) => {
      const h = optsRef.current.handle;
      selectedIdRef.current = id;
      h?.setSelectedDrawing(selectedIndex(), -1);
      emitSelection();
    },
    [emitSelection, selectedIndex],
  );

  // A push restores the committed geometry, which would undo an edit still in
  // progress and leave the next incremental move building on the wrong base.
  // This restates it on the shape's new index, or drops it if the host removed
  // the shape. Returns the grabbed handle to keep highlighted, or -1.
  const resyncEdit = useCallback((h: ChartHandle, list: Drawing[]): number => {
    const g = grabRef.current;
    const b = dragRef.current;
    const edit = g ?? b;
    if (!edit) return -1;
    const index = list.findIndex((d) => d.id === edit.drawing.id);
    if (index < 0) {
      grabRef.current = null;
      dragRef.current = null;
      return -1;
    }
    edit.index = index;
    if (g) {
      // Restate the grab-start normalization for a box: endpoint 0 is the
      // grabbed corner, endpoint 1 its fixed diagonal.
      if (g.fixed) h.moveDrawingEndpoint(index, 1, g.fixed.timeMs, g.fixed.price);
      const c = g.last ?? g.start;
      if (g.drawing.type === 'path') h.moveDrawingVertex(index, g.endpoint, c.timeMs, c.price);
      else h.moveDrawingEndpoint(index, g.endpoint, c.timeMs, c.price);
      return g.endpoint;
    }
    if (b) {
      if (b.drawing.type === 'pencil' || b.drawing.type === 'path') {
        // The core is back at the original points: apply the whole delta so it
        // agrees with the counters the next incremental move builds on.
        if (b.applied.time !== 0 || b.applied.price !== 0) {
          h.translateDrawing(index, b.applied.time, b.applied.price);
        }
      } else {
        const [a0, b0] = b.drawing.points;
        h.moveDrawingEndpoint(index, 0, a0.timeMs + b.delta.time, a0.price + b.delta.price);
        h.moveDrawingEndpoint(index, 1, b0.timeMs + b.delta.time, b0.price + b.delta.price);
      }
    }
    return -1;
  }, []);

  // Push the controlled drawings when their content changes (not on every new
  // array), keeping the selection on the same shape (by id) and any edit in
  // progress, and selecting a shape this chart just created once the host
  // hands it back.
  useEffect(() => {
    if (!handle) return;
    const list = drawingsRef.current;
    handle.setDrawings(list.map(drawingToSpec));
    const endpoint = resyncEdit(handle, list);
    const pending = pendingSelectIdRef.current;
    if (pending && list.some((d) => d.id === pending)) {
      pendingSelectIdRef.current = null;
      selectedIdRef.current = pending;
    }
    const idx = selectedIndex();
    if (idx < 0) selectedIdRef.current = null;
    handle.setSelectedDrawing(idx, idx >= 0 ? endpoint : -1);
    emitSelection();
    optsRef.current.applyFrame(handle.render());
  }, [handle, drawingsKey, resyncEdit, selectedIndex, emitSelection]);


  // Entering draw mode drops the selection; leaving it or switching tools drops
  // any draft and the cursor.
  useEffect(() => {
    if (!handle) return;
    resetDraft();
    grabRef.current = null;
    dragRef.current = null;
    if (drawActive && selectedIdRef.current) select(null);
    // Leaving draw mode or switching tools both drop the cursor and the draft,
    // so the frame is repainted without them. A tool that uses a cursor puts a
    // fresh one up in the effect below.
    if (drawActive || cursorRef.current) {
      cursorRef.current = null;
      if (optsRef.current.showCursorCrosshair) optsRef.current.applyFrame(handle.clearCrosshair());
      else paint();
    }
    reportProgress();
  }, [handle, drawActive, tool, resetDraft, select, paint, reportProgress]);

  // The cursor starts in the middle of the price pane, and stays inside it when
  // the chart resizes. A resize keeps whatever has been placed so far.
  useEffect(() => {
    if (!handle || width <= 0 || height <= 0 || !drawActive || tool === 'pencil') return;
    const pane = paneRect();
    if (!pane) return;
    const c = cursorRef.current;
    cursorRef.current = c
      ? { x: Math.min(c.x, pane.right), y: Math.min(c.y, pane.bottom) }
      : { x: pane.right / 2, y: pane.bottom / 2 };
    paint();
  }, [handle, width, height, drawActive, tool, paneRect, paint]);

  useEffect(() => () => emitProgress(null), [emitProgress]);

  // ---- Placement ----------------------------------------------------------

  const requestPan = useCallback(() => {
    optsRef.current.onModeChange?.('pan');
  }, []);

  const commit = useCallback(
    (type: Drawing['type'], pts: DrawPoint[]) => {
      const d = makeDrawing(
        { id: drawingId(), ...newDrawingAttrs(optsRef.current.drawingStyle, type) },
        type,
        pts.map((p) => ({ timeMs: Math.round(p.timeMs), price: p.price })),
      );
      resetDraft();
      if (!d) return;
      pendingSelectIdRef.current = d.id;
      optsRef.current.onDrawingComplete?.(d);
    },
    [resetDraft],
  );

  const placePoint = useCallback(() => {
    const t = optsRef.current.tool;
    const pt = cursorPoint();
    if (!pt) return;
    if (t === 'path') {
      const pts = pathRef.current ?? [];
      if (pts.length >= PATH_MAX_POINTS) return;
      pathRef.current = [...pts, pt];
    } else if (t === 'line' || t === 'box') {
      const a = anchorRef.current;
      if (!a) {
        anchorRef.current = pt;
      } else if (a.timeMs !== pt.timeMs || a.price !== pt.price) {
        commit(t, [a, pt]);
        paint();
        reportProgress();
        requestPan();
        return;
      }
    } else {
      return;
    }
    paint();
    reportProgress();
  }, [cursorPoint, commit, paint, reportProgress, requestPan]);

  const finish = useCallback(() => {
    const pts = pathRef.current;
    if (optsRef.current.tool === 'path' && pts && pts.length >= 2) commit('path', pts);
    else resetDraft();
    paint();
    reportProgress();
    requestPan();
  }, [commit, resetDraft, paint, reportProgress, requestPan]);

  const undoPoint = useCallback(() => {
    if (pathRef.current?.length) {
      pathRef.current = pathRef.current.slice(0, -1);
      if (!pathRef.current.length) pathRef.current = null;
    } else if (anchorRef.current) {
      anchorRef.current = null;
    } else {
      return;
    }
    paint();
    reportProgress();
  }, [paint, reportProgress]);

  const cancel = useCallback(() => {
    resetDraft();
    paint();
    reportProgress();
    requestPan();
  }, [resetDraft, paint, reportProgress, requestPan]);

  const { drawingRef } = opts;
  useEffect(() => {
    if (!drawingRef) return;
    drawingRef.current = { finish, undoPoint, cancel };
    return () => {
      drawingRef.current = null;
    };
  }, [drawingRef, finish, undoPoint, cancel]);

  // ---- Editing ------------------------------------------------------------

  // Hit-tests a touch with some reach, preferring a handle of the selected
  // shape anywhere in range over a body hit.
  const hitTouch = useCallback((x: number, y: number) => {
    const h = optsRef.current.handle;
    if (!h) return null;
    let body: { index: number; part: number } | null = null;
    for (const [dx, dy] of TOUCH_PROBE) {
      const hit = h.hitTestDrawing(x + dx, y + dy);
      const d = hit ? drawingsRef.current[hit.index] : undefined;
      if (!hit || !d) continue;
      if (isHandlePart(d.type, hit.part)) return hit;
      body ??= hit;
    }
    return body;
  }, []);

  const startEdit = useCallback(
    (x: number, y: number): boolean => {
      const h = optsRef.current.handle;
      const idx = selectedIndex();
      const d = idx >= 0 ? drawingsRef.current[idx] : undefined;
      // Positions render on React Native but aren't editable here yet.
      if (!h || !d || d.locked || d.type === 'position') return false;
      const hit = hitTouch(x, y);
      if (!hit || hit.index !== idx) return false;

      if (isHandlePart(d.type, hit.part)) {
        let endpoint = hit.part;
        let handlePt: DrawPoint;
        let fixed: DrawPoint | undefined;
        if (d.type === 'path') {
          endpoint = hit.part - DRAW_PART_VERTEX;
          handlePt = d.points[endpoint]!;
        } else if (d.type === 'box') {
          // Normalize so endpoint 0 is the grabbed corner and 1 its diagonal;
          // dragging endpoint 0 then resizes with every corner square.
          const corners = boxCorners(d.points);
          handlePt = corners[hit.part]!;
          fixed = corners[(hit.part + 2) % 4]!;
          h.moveDrawingEndpoint(idx, 0, handlePt.timeMs, handlePt.price);
          h.moveDrawingEndpoint(idx, 1, fixed.timeMs, fixed.price);
          endpoint = 0;
        } else {
          handlePt = d.points[endpoint]!;
        }
        const startPx = h.project(handlePt.timeMs, handlePt.price);
        if (!startPx) return false;
        grabRef.current = { index: idx, drawing: d, endpoint, start: handlePt, startPx, fixed, last: null };
        h.setSelectedDrawing(idx, endpoint);
        paint();
        return true;
      }
      if (hit.part === bodyPart(d.type)) {
        const start = h.coordAt(x, y);
        if (!start) return false;
        dragRef.current = {
          index: idx,
          drawing: d,
          start,
          applied: { time: 0, price: 0 },
          delta: { time: 0, price: 0 },
        };
        return true;
      }
      return false;
    },
    [hitTouch, paint, selectedIndex],
  );

  const moveEdit = useCallback(
    (x: number, y: number) => {
      const h = optsRef.current.handle;
      const began = beganRef.current;
      if (!h || !began) return;
      const g = grabRef.current;
      if (g) {
        // The handle keeps its offset from the finger, so it moves with the
        // drag instead of jumping under the fingertip.
        const c = h.coordAt(g.startPx.x + (x - began.x), g.startPx.y + (y - began.y));
        if (!c) return;
        g.last = c;
        if (g.drawing.type === 'path') h.moveDrawingVertex(g.index, g.endpoint, c.timeMs, c.price);
        else h.moveDrawingEndpoint(g.index, g.endpoint, c.timeMs, c.price);
      }
      const b = dragRef.current;
      if (b) {
        const c = h.coordAt(x, y);
        if (!c) return;
        b.delta = { time: c.timeMs - b.start.timeMs, price: c.price - b.start.price };
        if (b.drawing.type === 'pencil' || b.drawing.type === 'path') {
          h.translateDrawing(b.index, b.delta.time - b.applied.time, b.delta.price - b.applied.price);
          b.applied = { ...b.delta };
        } else {
          const [a0, b0] = b.drawing.points;
          h.moveDrawingEndpoint(b.index, 0, a0.timeMs + b.delta.time, a0.price + b.delta.price);
          h.moveDrawingEndpoint(b.index, 1, b0.timeMs + b.delta.time, b0.price + b.delta.price);
        }
      }
      paint();
      emitSelection();
    },
    [paint, emitSelection],
  );

  const endEdit = useCallback(() => {
    const h = optsRef.current.handle;
    const g = grabRef.current;
    const b = dragRef.current;
    grabRef.current = null;
    dragRef.current = null;
    let edited: Drawing | null = null;
    if (g?.last) {
      const d = g.drawing;
      const c = { timeMs: Math.round(g.last.timeMs), price: g.last.price };
      if (d.type === 'path') {
        edited = makeDrawing(styleOf(d), 'path', d.points.map((p, i) => (i === g.endpoint ? c : p)));
      } else if (d.type === 'box' && g.fixed) {
        edited = makeDrawing(styleOf(d), 'box', [c, g.fixed]);
      } else {
        const pts = [...d.points];
        pts[g.endpoint] = c;
        edited = makeDrawing(styleOf(d), d.type, pts);
      }
    } else if (b && (b.delta.time !== 0 || b.delta.price !== 0)) {
      const dt = Math.round(b.delta.time);
      edited = makeDrawing(
        styleOf(b.drawing),
        b.drawing.type,
        b.drawing.points.map((p) => ({ timeMs: p.timeMs + dt, price: p.price + b.delta.price })),
      );
    }
    if (h && g) {
      h.setSelectedDrawing(g.index, -1);
      paint();
    }
    if (edited) optsRef.current.onDrawingChange?.(edited);
  }, [paint]);

  // ---- Gesture entry points -----------------------------------------------

  const panBegin = useCallback((x: number, y: number) => {
    beganRef.current = { x, y };
    draggedRef.current = false;
  }, []);

  const noteDrag = useCallback(() => {
    draggedRef.current = true;
  }, []);

  const panStart = useCallback(
    (x: number, y: number): boolean => {
      const h = optsRef.current.handle;
      const began = beganRef.current ?? { x, y };
      if (!h) return false;
      if (!drawActiveRef.current) return startEdit(began.x, began.y);
      if (optsRef.current.tool === 'pencil') {
        const s = resolveDrawingStyle(optsRef.current.drawingStyle);
        const first = h.coordAt(began.x, began.y);
        if (!first) return true;
        pencilRef.current = { pts: [first], px: [began] };
        h.startDraftStroke(s.packed, s.width);
        h.appendDraftPoint(first.timeMs, first.price);
        paint();
      }
      return true;
    },
    [startEdit, paint],
  );

  const panMove = useCallback(
    (e: { x: number; y: number; changeX: number; changeY: number }) => {
      const h = optsRef.current.handle;
      if (!h) return;
      if (!drawActiveRef.current) {
        moveEdit(e.x, e.y);
        return;
      }
      const s = pencilRef.current;
      if (s) {
        const last = s.px[s.px.length - 1]!;
        if (Math.hypot(e.x - last.x, e.y - last.y) < PENCIL_MIN_DIST) return;
        const c = h.coordAt(e.x, e.y);
        if (!c) return;
        s.pts.push(c);
        s.px.push({ x: e.x, y: e.y });
        h.appendDraftPoint(c.timeMs, c.price);
        paint();
        return;
      }
      const cur = cursorRef.current;
      const pane = paneRect();
      if (!cur || !pane) return;
      cursorRef.current = {
        x: Math.min(Math.max(cur.x + e.changeX, 0), pane.right),
        y: Math.min(Math.max(cur.y + e.changeY, 0), pane.bottom),
      };
      paint();
    },
    [moveEdit, paint, paneRect],
  );

  const panEnd = useCallback(() => {
    beganRef.current = null;
    if (!drawActiveRef.current) {
      endEdit();
      return;
    }
    const s = pencilRef.current;
    if (!s) return;
    pencilRef.current = null;
    const keep = simplifyIndices(s.px, PENCIL_EPSILON);
    commit('pencil', keep.map((i) => s.pts[i]!));
    paint();
    requestPan();
  }, [endEdit, commit, paint, requestPan]);

  const tap = useCallback(
    (x: number, y: number): boolean => {
      if (draggedRef.current) return drawActiveRef.current;
      if (drawActiveRef.current) {
        if (optsRef.current.hitAxis(x, y) === 'chart') placePoint();
        return true;
      }
      const hit = hitTouch(x, y);
      const d = hit ? drawingsRef.current[hit.index] : undefined;
      if (d) {
        if (d.id !== selectedIdRef.current) {
          select(d.id);
          paint();
        }
        return true;
      }
      if (selectedIdRef.current) {
        select(null);
        paint();
      }
      return false;
    },
    [hitTouch, placePoint, select, paint],
  );

  const afterViewportChange = useCallback(() => {
    if (drawActiveRef.current && cursorRef.current) {
      paint();
    }
    if (selectedIdRef.current) emitSelection();
  }, [paint, emitSelection]);

  return { drawActive, panBegin, noteDrag, panStart, panMove, panEnd, tap, afterViewportChange };
}
