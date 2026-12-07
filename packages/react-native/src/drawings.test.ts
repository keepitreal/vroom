import { describe, expect, it } from 'vitest';
import type { Drawing } from '@vroomchart/types';

import {
  bodyPart,
  boxCorners,
  DRAW_PART_VERTEX,
  drawingsKeyOf,
  drawingToSpec,
  isHandlePart,
  isValidDrawing,
  makeDrawing,
  selectionChanged,
  styleOf,
} from './drawings';

const p = (timeMs: number, price: number) => ({ timeMs, price });

describe('isValidDrawing', () => {
  it('accepts each known shape', () => {
    expect(isValidDrawing({ id: 'a', type: 'line', points: [p(1, 2), p(3, 4)] })).toBe(true);
    expect(isValidDrawing({ id: 'a', type: 'path', points: [p(1, 2), p(3, 4), p(5, 6)] })).toBe(true);
  });

  it('rejects malformed entries', () => {
    expect(isValidDrawing(null)).toBe(false);
    expect(isValidDrawing({ id: 'a', type: 'arc', points: [p(1, 2), p(3, 4)] })).toBe(false);
    expect(isValidDrawing({ id: 'a', type: 'line', points: [p(1, 2)] })).toBe(false);
    expect(isValidDrawing({ id: 'a', type: 'box', points: [p(1, 2), p(3, 4), p(5, 6)] })).toBe(false);
    expect(isValidDrawing({ id: 'a', type: 'line', points: [p(1, 2), p(NaN, 4)] })).toBe(false);
  });
});

describe('drawingToSpec', () => {
  it('encodes a line with library defaults', () => {
    expect(drawingToSpec({ id: 'a', type: 'line', points: [p(1, 2), p(3, 4)] })).toEqual({
      aTime: 1,
      aPrice: 2,
      bTime: 3,
      bPrice: 4,
      color: 0xff2962ff,
      width: 2,
      kind: 0,
      fill: 0,
      locked: false,
    });
  });

  it('carries the point list for multi-point shapes', () => {
    const spec = drawingToSpec({ id: 'a', type: 'pencil', points: [p(1, 2), p(3, 4), p(5, 6)] });
    expect(spec.kind).toBe(2);
    expect(spec.points).toHaveLength(3);
    expect([spec.aTime, spec.bTime]).toEqual([1, 5]);
  });

  it('packs box style', () => {
    const spec = drawingToSpec({
      id: 'a',
      type: 'box',
      points: [p(1, 2), p(3, 4)],
      color: '#ff0000',
      fill: '#33ff0000',
      locked: true,
    });
    expect(spec).toMatchObject({ kind: 1, color: 0xffff0000, fill: 0x33ff0000, locked: true });
  });

  it('encodes a position with its levels, targets first', () => {
    const position = {
      id: 'a',
      type: 'position' as const,
      side: 'long' as const,
      points: [p(1, 100), p(3, 100)] as [ReturnType<typeof p>, ReturnType<typeof p>],
      targets: [110, 120],
      stops: [95],
      lossFill: '#40ff0000',
    };
    expect(isValidDrawing(position)).toBe(true);
    expect(drawingToSpec(position)).toMatchObject({
      kind: 4,
      aPrice: 100,
      bPrice: 100,
      levels: [110, 120, 95],
      targetCount: 2,
      fill: 0,
      lossFill: 0x40ff0000,
    });
  });
});

describe('hit-test parts', () => {
  it('tells handles from bodies per shape', () => {
    expect(isHandlePart('line', 1)).toBe(true);
    expect(isHandlePart('line', bodyPart('line'))).toBe(false);
    expect(isHandlePart('box', 3)).toBe(true);
    expect(isHandlePart('box', bodyPart('box'))).toBe(false);
    expect(isHandlePart('path', DRAW_PART_VERTEX + 2)).toBe(true);
    expect(isHandlePart('path', bodyPart('path'))).toBe(false);
    expect(isHandlePart('pencil', 0)).toBe(false);
  });
});

describe('boxCorners', () => {
  it('orders corners as the core reports them', () => {
    expect(boxCorners([p(1, 10), p(2, 20)])).toEqual([p(1, 10), p(2, 10), p(2, 20), p(1, 20)]);
  });
});

describe('makeDrawing', () => {
  it('rebuilds an edited drawing keeping its style', () => {
    const d: Drawing = {
      id: 'a',
      type: 'box',
      points: [p(1, 2), p(3, 4)],
      color: '#ff0000',
      fill: '#33ff0000',
      label: 'Range',
      meta: { source: 'agent' },
    };
    expect(makeDrawing(styleOf(d), 'box', [p(5, 6), p(7, 8)])).toEqual({
      ...d,
      points: [p(5, 6), p(7, 8)],
    });
  });

  it('drops a shape with fewer than two points', () => {
    expect(makeDrawing({ id: 'a' }, 'path', [p(1, 2)])).toBeNull();
  });

  it('keeps only the ends for a line', () => {
    expect(makeDrawing({ id: 'a' }, 'line', [p(1, 2), p(3, 4), p(5, 6)])?.points).toEqual([p(1, 2), p(5, 6)]);
  });
});

describe('selectionChanged', () => {
  const line: Drawing = { id: 'a', type: 'line', points: [p(1, 2), p(3, 4)] };
  const rect = { x: 1, y: 2, width: 3, height: 4 };

  it('reports a selection appearing or clearing', () => {
    expect(selectionChanged(null, null)).toBe(false);
    expect(selectionChanged(null, { drawing: line, rect })).toBe(true);
    expect(selectionChanged({ drawing: line, rect }, null)).toBe(true);
  });

  it('stays silent for the same drawing and rect', () => {
    expect(selectionChanged({ drawing: line, rect }, { drawing: line, rect: { ...rect } })).toBe(false);
  });

  it('reports a moved rect', () => {
    expect(selectionChanged({ drawing: line, rect }, { drawing: line, rect: { ...rect, x: 9 } })).toBe(true);
  });

  it('reports a lock toggle that leaves the rect alone', () => {
    const locked = { ...line, locked: true };
    expect(selectionChanged({ drawing: line, rect }, { drawing: locked, rect })).toBe(true);
  });

  it('reports the host applying a reshape whose live rect already went out', () => {
    // The last drag frame reported the live rect with the pre-drag drawing;
    // the host's edited drawing lands with the same bounds.
    const edited: Drawing = { ...line, points: [p(1, 2), p(5, 6)] };
    expect(selectionChanged({ drawing: line, rect }, { drawing: edited, rect })).toBe(true);
  });
});

describe('drawingsKeyOf', () => {
  it('matches for fresh arrays with the same content', () => {
    const make = (): Drawing[] => [{ id: 'a', type: 'line', points: [p(1, 2), p(3, 4)] }];
    expect(drawingsKeyOf(make())).toBe(drawingsKeyOf(make()));
  });

  it('differs when the content changes', () => {
    const a: Drawing[] = [{ id: 'a', type: 'line', points: [p(1, 2), p(3, 4)] }];
    const b: Drawing[] = [{ id: 'a', type: 'line', points: [p(1, 2), p(3, 5)] }];
    expect(drawingsKeyOf(a)).not.toBe(drawingsKeyOf(b));
    expect(drawingsKeyOf(undefined)).toBe('');
  });
});
