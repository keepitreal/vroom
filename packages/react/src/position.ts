// Geometry for the long/short position tool. Pure functions over
// PositionDrawing so placement, resize and drag rules are testable without a
// chart. The core only paints what these produce.

import type { DrawPoint, PositionDrawing } from '@vroomchart/types';
import { DRAW_PART_STOP, DRAW_PART_TARGET } from '@vroomchart/core-wasm';
import type { VroomChartHandle } from '@vroomchart/core-wasm';

/** Default size of a freshly placed position, in px from the click. */
export const POSITION_DEFAULT_WIDTH_PX = 160;
export const POSITION_DEFAULT_REWARD_PX = 80;
export const POSITION_DEFAULT_RISK_PX = 40;

/** The core's hit-test part for a position's body. */
export const POSITION_BODY_PART = 7;

export type PositionGeometry = Pick<PositionDrawing, 'side' | 'points' | 'targets' | 'stops'>;

/**
 * Geometry for a position placed by a single click at pixel (x, y): the entry
 * at the click, a default-width box, and one target and one stop at a default
 * 2R. Null when the chart can't map the pixels to data.
 */
export function makeDefaultPosition(
  side: PositionDrawing['side'],
  coordAt: (x: number, y: number) => DrawPoint | null,
  x: number,
  y: number,
): PositionGeometry | null {
  const entry = coordAt(x, y);
  const end = coordAt(x + POSITION_DEFAULT_WIDTH_PX, y);
  // Screen y grows downward, so a long's profit is above the click.
  const up = side === 'long' ? -1 : 1;
  const target = coordAt(x, y + up * POSITION_DEFAULT_REWARD_PX);
  const stop = coordAt(x, y - up * POSITION_DEFAULT_RISK_PX);
  if (!entry || !end || !target || !stop) return null;
  return {
    side,
    points: [
      { timeMs: entry.timeMs, price: entry.price },
      { timeMs: end.timeMs, price: entry.price },
    ],
    targets: [target.price],
    stops: [stop.price],
  };
}

// +1 when a long's profit direction (up in price), -1 for a short.
function profitSign(side: PositionDrawing['side']): number {
  return side === 'long' ? 1 : -1;
}

// Clamps `price` to the profit (sign +1) or loss (sign -1) side of `entry`,
// between its inner and outer neighbours' distances, so a dragged level can't
// cross the entry or reorder itself past another level.
function clampLevel(
  price: number,
  entry: number,
  dir: number,
  inner: number,
  outer: number | undefined,
): number {
  let dist = (price - entry) * dir;
  dist = Math.max(dist, (inner - entry) * dir);
  if (outer !== undefined) dist = Math.min(dist, (outer - entry) * dir);
  return entry + dist * dir;
}

/**
 * Applies a handle drag to `d`, moving the grabbed `part` to `coord` (data
 * space) and clamping so the position stays valid:
 *
 * - part 0 (entry, left end) moves the entry price and start time. The entry
 *   stays between the nearest target and stop, and the start before the end.
 * - part 1 (entry, right end) moves the end time, kept after the start.
 * - `DRAW_PART_TARGET + i` / `DRAW_PART_STOP + i` move that level's price,
 *   kept on its side of the entry and between its neighbours.
 *
 * Other parts return `d` unchanged.
 */
export function resizePosition(
  d: PositionDrawing,
  part: number,
  coord: DrawPoint,
): PositionDrawing {
  const [a, b] = d.points;
  const entry = a.price;
  const up = profitSign(d.side);

  if (part === 0) {
    const t0 = d.targets[0];
    const s0 = d.stops[0];
    let price = coord.price;
    if (t0 !== undefined) price = up > 0 ? Math.min(price, t0) : Math.max(price, t0);
    if (s0 !== undefined) price = up > 0 ? Math.max(price, s0) : Math.min(price, s0);
    const timeMs = Math.min(coord.timeMs, b.timeMs - 1);
    return {
      ...d,
      points: [
        { timeMs, price },
        { timeMs: b.timeMs, price },
      ],
    };
  }
  if (part === 1) {
    const timeMs = Math.max(coord.timeMs, a.timeMs + 1);
    return { ...d, points: [a, { timeMs, price: entry }] };
  }

  const isTarget = part >= DRAW_PART_TARGET && part < DRAW_PART_STOP;
  const isStop = part >= DRAW_PART_STOP;
  const i = part - (isTarget ? DRAW_PART_TARGET : DRAW_PART_STOP);
  const levels = isTarget ? d.targets : isStop ? d.stops : null;
  if (!levels || i < 0 || i >= levels.length) return d;
  const dir = isTarget ? up : -up;
  const next = [...levels];
  next[i] = clampLevel(coord.price, entry, dir, levels[i - 1] ?? entry, levels[i + 1]);
  return isTarget ? { ...d, targets: next } : { ...d, stops: next };
}

/** Shifts a whole position by a data-space delta. */
export function translatePosition(
  d: PositionDrawing,
  dTimeMs: number,
  dPrice: number,
): PositionDrawing {
  const shift = (p: DrawPoint): DrawPoint => ({
    timeMs: p.timeMs + dTimeMs,
    price: p.price + dPrice,
  });
  return {
    ...d,
    points: [shift(d.points[0]), shift(d.points[1])],
    targets: d.targets.map((p) => p + dPrice),
    stops: d.stops.map((p) => p + dPrice),
  };
}

/** Whether a hit-test `part` on a position is one of its grab handles. */
export function isPositionHandle(part: number): boolean {
  return part === 0 || part === 1 || part >= DRAW_PART_TARGET;
}

/** Pushes a position's live geometry to the core, for drag previews. */
export function applyPositionGeometry(
  h: VroomChartHandle,
  index: number,
  d: PositionDrawing,
): void {
  h.setPositionGeometry(
    index,
    d.points[0].timeMs,
    d.points[1].timeMs,
    d.points[0].price,
    [...d.targets, ...d.stops],
    d.targets.length,
  );
}
