import { describe, expect, it } from 'vitest';
import type { Drawing } from '@vroomchart/types';

import {
  DRAWINGS_VERSION,
  deserializeDrawings,
  isValidDrawing,
  serializeDrawings,
} from './drawingStorage';

const p = (timeMs: number, price: number) => ({ timeMs, price });

const line: Drawing = { id: 'l1', type: 'line', points: [p(1000, 10), p(2000, 20)] };
const box: Drawing = { id: 'b1', type: 'box', points: [p(1000, 10), p(2000, 20)] };
const pencil: Drawing = {
  id: 'p1',
  type: 'pencil',
  points: [p(1000, 10), p(1100, 12), p(1200, 11), p(1300, 15)],
};
const path: Drawing = {
  id: 'a1',
  type: 'path',
  points: [p(1000, 10), p(1400, 18), p(1900, 13)],
};

/** Wrap raw entries in a current-version envelope, bypassing serializeDrawings. */
const envelope = (drawings: unknown[]) =>
  JSON.stringify({ v: DRAWINGS_VERSION, drawings });

describe('serialize / deserialize round-trip', () => {
  it('round-trips a pencil stroke with all of its points intact', () => {
    const out = deserializeDrawings(serializeDrawings([pencil]));
    expect(out).toEqual([pencil]);
    expect(out[0]!.points).toHaveLength(4);
  });

  it('round-trips a mixed set of line, box, pencil and path', () => {
    const all = [line, box, pencil, path];
    expect(deserializeDrawings(serializeDrawings(all))).toEqual(all);
  });

  it('keeps a path\u2019s vertex order (the arrow marks the last one)', () => {
    const out = deserializeDrawings(serializeDrawings([path]));
    expect(out[0]!.points.map((q) => q.timeMs)).toEqual([1000, 1400, 1900]);
  });

  it('preserves optional color and width on a stroke', () => {
    const styled: Drawing = { ...pencil, color: '#ff0000', width: 4 };
    expect(deserializeDrawings(serializeDrawings([styled]))).toEqual([styled]);
  });

  it('keeps point order (a stroke is directional)', () => {
    const out = deserializeDrawings(serializeDrawings([pencil]));
    expect(out[0]!.points.map((q) => q.timeMs)).toEqual([1000, 1100, 1200, 1300]);
  });

  it('preserves a box fill and the locked flag', () => {
    const styled: Drawing = { ...box, fill: '#5400ce2c', locked: true };
    expect(deserializeDrawings(serializeDrawings([styled]))).toEqual([styled]);
  });

  it('keeps fields it has never heard of', () => {
    // deserialize filters entries rather than rebuilding them, which is what
    // lets a field added to the drawing model round-trip through storage
    // without a schema bump or a migration. Locking that in: a build that
    // predates a field must not strip it on the next save.
    const raw = envelope([{ ...line, someFutureField: 'kept' }]);
    expect(deserializeDrawings(raw)[0]).toMatchObject({
      id: 'l1',
      someFutureField: 'kept',
    });
  });
});

describe('malformed entries are dropped, not rendered', () => {
  it('drops a pencil whose points is not an array', () => {
    expect(deserializeDrawings(envelope([{ id: 'x', type: 'pencil', points: 'nope' }]))).toEqual([]);
  });

  it('drops a pencil with fewer than 2 points', () => {
    expect(deserializeDrawings(envelope([{ id: 'x', type: 'pencil', points: [p(1, 1)] }]))).toEqual([]);
  });

  it('drops a stroke containing a NaN coordinate', () => {
    const bad = { id: 'x', type: 'pencil', points: [p(1, 1), p(NaN, 2), p(3, 3)] };
    expect(deserializeDrawings(envelope([bad]))).toEqual([]);
  });

  it('drops a stroke containing a malformed point object', () => {
    const bad = { id: 'x', type: 'pencil', points: [p(1, 1), { timeMs: 2 }] };
    expect(deserializeDrawings(envelope([bad]))).toEqual([]);
  });

  it('drops a line that does not have exactly 2 points', () => {
    const three = { id: 'x', type: 'line', points: [p(1, 1), p(2, 2), p(3, 3)] };
    expect(deserializeDrawings(envelope([three]))).toEqual([]);
  });

  it('still drops an unknown drawing type', () => {
    const future = { id: 'x', type: 'ellipse', points: [p(1, 1), p(2, 2)] };
    expect(deserializeDrawings(envelope([future]))).toEqual([]);
  });

  it('keeps the valid entries alongside corrupt ones', () => {
    const mixed = envelope([pencil, { id: 'x', type: 'pencil', points: null }, line]);
    expect(deserializeDrawings(mixed)).toEqual([pencil, line]);
  });

  it('never throws on garbage input', () => {
    expect(deserializeDrawings('not json')).toEqual([]);
    expect(deserializeDrawings('')).toEqual([]);
    expect(deserializeDrawings(null)).toEqual([]);
    expect(deserializeDrawings(undefined)).toEqual([]);
    expect(deserializeDrawings('{"v":1}')).toEqual([]);
  });
});

describe('backward compatibility', () => {
  it('loads a line/box payload written before the pencil and path tools existed', () => {
    const legacy = JSON.stringify({ v: 1, drawings: [line, box] });
    expect(deserializeDrawings(legacy)).toEqual([line, box]);
  });

  it('loads a bare array as the pre-envelope v0 shape', () => {
    expect(deserializeDrawings(JSON.stringify([line]))).toEqual([line]);
  });
});

// The same guard filters the controlled `drawings` prop before entries reach
// the WASM boundary (useChartCore), so it must reject anything whose anchors
// would read as undefined/NaN doubles.
describe('isValidDrawing (controlled drawings prop guard)', () => {
  it('accepts well-formed line, box, pencil and path drawings', () => {
    expect(isValidDrawing(line)).toBe(true);
    expect(isValidDrawing(box)).toBe(true);
    expect(isValidDrawing(pencil)).toBe(true);
    expect(isValidDrawing(path)).toBe(true);
  });

  it('accepts a position with a side, targets and stops', () => {
    const position = {
      id: 'x',
      type: 'position',
      side: 'long',
      points: [p(1, 100), p(2, 100)],
      targets: [110, 120],
      stops: [95],
    };
    expect(isValidDrawing(position)).toBe(true);
    expect(deserializeDrawings(serializeDrawings([position as Drawing]))).toEqual([position]);
    expect(isValidDrawing({ ...position, side: 'up' })).toBe(false);
    expect(isValidDrawing({ ...position, targets: [] })).toBe(false);
    expect(isValidDrawing({ ...position, stops: [NaN] })).toBe(false);
    expect(isValidDrawing({ ...position, points: [p(1, 100)] })).toBe(false);
  });

  it('accepts a two-vertex path but rejects a one-vertex one', () => {
    expect(isValidDrawing({ id: 'x', type: 'path', points: [p(1, 1), p(2, 2)] })).toBe(true);
    expect(isValidDrawing({ id: 'x', type: 'path', points: [p(1, 1)] })).toBe(false);
  });

  it('rejects a drawing with an empty points array', () => {
    expect(isValidDrawing({ id: 'x', type: 'pencil', points: [] })).toBe(false);
    expect(isValidDrawing({ id: 'x', type: 'line', points: [] })).toBe(false);
  });

  it('rejects a drawing with a non-finite coordinate', () => {
    const nan = { id: 'x', type: 'line', points: [p(1, NaN), p(2, 2)] };
    const inf = { id: 'x', type: 'box', points: [p(1, 1), p(Infinity, 2)] };
    expect(isValidDrawing(nan)).toBe(false);
    expect(isValidDrawing(inf)).toBe(false);
  });

  it('rejects a line/box with the wrong point arity', () => {
    expect(isValidDrawing({ id: 'x', type: 'line', points: [p(1, 1)] })).toBe(false);
    expect(isValidDrawing({ id: 'x', type: 'box', points: [p(1, 1), p(2, 2), p(3, 3)] })).toBe(false);
  });

  it('rejects unknown types and non-objects', () => {
    expect(isValidDrawing({ id: 'x', type: 'arrow', points: [p(1, 1), p(2, 2)] })).toBe(false);
    expect(isValidDrawing(null)).toBe(false);
    expect(isValidDrawing('line')).toBe(false);
  });

  it('accepts a string label and primitive-valued meta', () => {
    expect(
      isValidDrawing({ ...line, label: 'Resistance', meta: { source: 'agent', score: 3, auto: true } }),
    ).toBe(true);
  });

  it('rejects a non-string label or non-primitive meta', () => {
    expect(isValidDrawing({ ...line, label: 42 })).toBe(false);
    expect(isValidDrawing({ ...line, meta: 'agent' })).toBe(false);
    expect(isValidDrawing({ ...line, meta: ['agent'] })).toBe(false);
    expect(isValidDrawing({ ...line, meta: { nested: { a: 1 } } })).toBe(false);
    expect(isValidDrawing({ ...line, meta: { n: NaN } })).toBe(false);
  });
});

describe('label and meta', () => {
  it('round-trip through the envelope', () => {
    const tagged: Drawing = { ...box, label: 'Demand zone', meta: { source: 'agent' } };
    expect(deserializeDrawings(serializeDrawings([tagged]))).toEqual([tagged]);
  });
});
