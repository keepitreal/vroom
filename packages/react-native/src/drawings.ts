// Pure helpers for the React Native drawing layer: validating the controlled
// `drawings` prop, encoding it for the core, and rebuilding a drawing after a
// gesture edits its geometry. They mirror the web package's equivalents
// (react/src/useChartCore.ts, useGestures.ts, drawingStorage.ts).

import type { BoxDrawing, Drawing, DrawingSelection, DrawPoint } from '@vroomchart/types';

import type { ChartHandle } from './jsi';
import { parseColor } from './theme';

/** Mirrors VROOM_DRAW_PART_VERTEX: a path vertex `i` hit-tests as part 100 + i. */
export const DRAW_PART_VERTEX = 100;
/** Mirrors VROOM_PATH_MAX_POINTS: further taps past the cap are ignored. */
export const PATH_MAX_POINTS = 64;

const KNOWN_TYPES = new Set<Drawing['type']>(['line', 'box', 'pencil', 'path', 'position']);
const FIXED_POINT_TYPES = new Set(['line', 'box', 'position']);

function isPriceList(v: unknown): boolean {
  return (
    Array.isArray(v) &&
    v.length > 0 &&
    v.every((p) => typeof p === 'number' && Number.isFinite(p))
  );
}

function isPoint(p: unknown): boolean {
  if (p == null || typeof p !== 'object') return false;
  const { timeMs, price } = p as { timeMs?: unknown; price?: unknown };
  return (
    typeof timeMs === 'number' &&
    Number.isFinite(timeMs) &&
    typeof price === 'number' &&
    Number.isFinite(price)
  );
}

/**
 * Whether a consumer-supplied value is a drawing the core can render. The
 * controlled prop is filtered through this so one malformed entry (a stale
 * persisted blob, say) is skipped rather than crashing the bridge.
 */
export function isValidDrawing(d: unknown): d is Drawing {
  if (d == null || typeof d !== 'object') return false;
  const { type, points } = d as { type?: unknown; points?: unknown };
  if (typeof type !== 'string' || !KNOWN_TYPES.has(type as Drawing['type'])) return false;
  if (!Array.isArray(points)) return false;
  if (FIXED_POINT_TYPES.has(type) ? points.length !== 2 : points.length < 2) return false;
  if (type === 'position') {
    const { side, targets, stops } = d as { side?: unknown; targets?: unknown; stops?: unknown };
    if (side !== 'long' && side !== 'short') return false;
    if (!isPriceList(targets) || !isPriceList(stops)) return false;
  }
  return points.every(isPoint);
}

/** Encodes a drawing for `ChartHandle.setDrawings`. */
export function drawingToSpec(d: Drawing): Parameters<ChartHandle['setDrawings']>[0][number] {
  const first = d.points[0]!;
  const last = d.points[d.points.length - 1]!;
  const multiPoint = d.type === 'pencil' || d.type === 'path';
  if (d.type === 'position') {
    return {
      aTime: first.timeMs,
      aPrice: first.price,
      bTime: last.timeMs,
      bPrice: first.price,
      color: (d.color != null ? parseColor(d.color) : null) ?? 0xff2962ff,
      width: d.width ?? 2,
      kind: 4,
      fill: (d.profitFill != null ? parseColor(d.profitFill) : null) ?? 0,
      lossFill: (d.lossFill != null ? parseColor(d.lossFill) : null) ?? 0,
      locked: d.locked ?? false,
      levels: [...d.targets, ...d.stops],
      targetCount: d.targets.length,
    };
  }
  return {
    aTime: first.timeMs,
    aPrice: first.price,
    bTime: last.timeMs,
    bPrice: last.price,
    color: (d.color != null ? parseColor(d.color) : null) ?? 0xff2962ff,
    width: d.width ?? 2,
    kind: d.type === 'box' ? 1 : d.type === 'pencil' ? 2 : d.type === 'path' ? 3 : 0,
    fill: (d.type === 'box' && d.fill != null ? parseColor(d.fill) : null) ?? 0,
    locked: d.locked ?? false,
    ...(multiPoint ? { points: d.points.map((p) => ({ timeMs: p.timeMs, price: p.price })) } : {}),
  };
}

/** Stable unique id for a freshly drawn shape. */
export function drawingId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (typeof c?.randomUUID === 'function') return c.randomUUID();
  return `draw-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/** The hit-test part meaning "the body of this shape", rather than a handle. */
export function bodyPart(type: Drawing['type']): number {
  if (type === 'position') return 7;
  return type === 'box' ? 4 : type === 'pencil' ? 5 : type === 'path' ? 6 : 2;
}

/** Whether a hit-test part is a grab handle (endpoint, corner, or vertex). */
export function isHandlePart(type: Drawing['type'], part: number): boolean {
  if (type === 'line') return part === 0 || part === 1;
  if (type === 'box') return part >= 0 && part <= 3;
  if (type === 'path') return part >= DRAW_PART_VERTEX;
  return false;
}

/**
 * The four corners of a box, in the order the core's hit-test reports them:
 * a, (b.time, a.price), b, (a.time, b.price). Corner k's diagonal is (k + 2) % 4.
 */
export function boxCorners(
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

type DrawingBase = {
  id: string;
  color?: Drawing['color'];
  width?: number;
  fill?: BoxDrawing['fill'];
  locked?: boolean;
  label?: string;
  meta?: Drawing['meta'];
};

/** Everything about a drawing except its geometry, for rebuilding it after an edit. */
export function styleOf(d: Drawing): DrawingBase {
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

/** Builds a drawing of `type` from a point list; null for fewer than two points. */
export function makeDrawing(
  base: DrawingBase,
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
  if (type === 'pencil' || type === 'path') return { id: base.id, type, points: pts, ...style };
  const ends: [DrawPoint, DrawPoint] = [pts[0]!, pts[pts.length - 1]!];
  if (type === 'box') {
    return { id: base.id, type, points: ends, ...style, ...(base.fill != null ? { fill: base.fill } : {}) };
  }
  return { id: base.id, type, points: ends, ...style };
}

// The push key for the controlled `drawings`, stringified once per array: a
// host that hands over a fresh array with the same content (every render, or
// on each quote) must not re-push mid-drag. Mirrors web's drawingsKeyOf.
const drawingsKeys = new WeakMap<readonly Drawing[], string>();
export function drawingsKeyOf(drawings: readonly Drawing[] | undefined): string {
  if (!drawings) return '';
  let key = drawingsKeys.get(drawings);
  if (key === undefined) {
    key = JSON.stringify(drawings);
    drawingsKeys.set(drawings, key);
  }
  return key;
}

/**
 * Whether a selection differs from the one last reported. The drawing is
 * compared by reference as well as the rect, so an edit that leaves the bounds
 * alone (a lock toggle, the host applying a reshape whose live rect already
 * went out) still reaches the host. Mirrors web's reportSelection.
 */
export function selectionChanged(
  prev: DrawingSelection | null,
  next: DrawingSelection | null,
): boolean {
  if (!prev || !next) return prev !== next;
  return (
    prev.drawing !== next.drawing ||
    prev.rect.x !== next.rect.x ||
    prev.rect.y !== next.rect.y ||
    prev.rect.width !== next.rect.width ||
    prev.rect.height !== next.rect.height
  );
}
