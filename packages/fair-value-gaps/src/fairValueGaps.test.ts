// Detection fixtures and box/label geometry ported from the C++ core's former
// native Fair Value Gaps renderer.

import { describe, expect, it } from 'vitest';
import type { Candle, IndicatorContext, RectPrimitive, TextPrimitive } from '@vroomchart/types';

import type { FairValueGapScanOptions } from './compute';
import { computeFairValueGaps } from './compute';
import { fairValueGapSpans, fairValueGaps, opaque } from './fairValueGaps';
import { fromSpec } from './spec';

const STEP = 60_000;

const hlc = (rows: [number, number, number][]): Candle[] =>
  rows.map(([high, low, close], i) => ({ timeMs: i * STEP, open: close, high, low, close, volume: 0 }));

const run = (c: Candle[], opts: FairValueGapScanOptions = {}) =>
  computeFairValueGaps(c, { maxBarsBack: 1000, ...opts });

const bullishGap: [number, number, number][] = [
  [10, 6, 9],
  [15, 9, 14],
  [18, 14, 17],
];

describe('computeFairValueGaps', () => {
  it('finds a bullish gap between the outer wicks', () => {
    expect(run(hlc(bullishGap))).toEqual([
      { timeMs: STEP, bullish: true, bottom: 10, top: 14, filledMs: null, invalidatedMs: null },
    ]);
  });

  it('finds a bearish gap', () => {
    const [g] = run(hlc([[24, 20, 21], [21, 15, 16], [16, 12, 13]]));
    expect(g).toMatchObject({ bullish: false, timeMs: STEP, bottom: 16, top: 20 });
  });

  it('ignores overlapping and exactly touching wicks', () => {
    expect(run(hlc([[12, 6, 11], [15, 9, 14], [18, 10, 17]]))).toEqual([]);
    expect(run(hlc([[10, 6, 9], [15, 9, 14], [18, 10, 17]]))).toEqual([]);
  });

  it('windows the scan to the last maxBarsBack bars', () => {
    const c = hlc([
      [10, 6, 9],
      [15, 9, 14],
      [18, 14, 17],
      [19, 15, 18],
      [20, 16, 19],
      [26, 19, 25],
      [30, 25, 29],
    ]);
    expect(run(c)).toHaveLength(2);
    const short = run(c, { maxBarsBack: 3 });
    expect(short.map((g) => g.timeMs)).toEqual([5 * STEP]);
    expect(run(c, { maxBarsBack: 0 })).toEqual([]);
  });

  it('withholds a gap on the live bar under waitForClose', () => {
    const c = hlc(bullishGap);
    expect(run(c, { waitForClose: false })).toHaveLength(1);
    expect(run(c, { waitForClose: true })).toHaveLength(0);
    c.push({ timeMs: 3 * STEP, open: 17, high: 19, low: 16, close: 18, volume: 0 });
    expect(run(c, { waitForClose: true })).toHaveLength(1);
  });

  it('resolves the fill at the first bar to reach the edge', () => {
    const c = hlc([...bullishGap, [17, 9, 13], [14, 8, 9]]);
    expect(run(c, { fillType: 'close' })[0].filledMs).toBe(4 * STEP);
    expect(run(c, { fillType: 'wick' })[0].filledMs).toBe(3 * STEP);
  });

  it('fills a bearish gap from above', () => {
    const [g] = run(hlc([[24, 20, 21], [21, 15, 16], [16, 12, 13], [22, 14, 21]]));
    expect(g.filledMs).toBe(3 * STEP);
  });

  it('inverts a filled gap and ends the inversion on a reclaim', () => {
    const live = run(hlc([...bullishGap, [17, 9, 13], [14, 8, 9], [11, 7, 8], [10, 6, 7]]));
    expect(live[0]).toMatchObject({ filledMs: 4 * STEP, invalidatedMs: null });
    const ended = run(hlc([...bullishGap, [17, 9, 13], [14, 8, 9], [16, 9, 15]]));
    expect(ended[0]).toMatchObject({ filledMs: 4 * STEP, invalidatedMs: 5 * STEP });
    const bearish = run(
      hlc([
        [24, 20, 21],
        [21, 15, 16],
        [16, 12, 13],
        [22, 14, 21],
        [22, 15, 20],
        [21, 14, 15],
      ]),
    );
    expect(bearish[0]).toMatchObject({ bullish: false, filledMs: 3 * STEP, invalidatedMs: 5 * STEP });
  });

  it('invalidates on a wick under fillType wick', () => {
    const [g] = run(hlc([...bullishGap, [17, 9, 13], [14, 8, 9]]), { fillType: 'wick' });
    expect(g).toMatchObject({ filledMs: 3 * STEP, invalidatedMs: 4 * STEP });
  });

  it('ignores bars past the far edge before the fill', () => {
    const [g] = run(hlc([...bullishGap, [21, 14, 20], [19, 8, 9]]));
    expect(g).toMatchObject({ filledMs: 4 * STEP, invalidatedMs: null });
  });

  it('handles degenerate input', () => {
    expect(run([])).toEqual([]);
    expect(run(hlc([[10, 6, 9], [18, 14, 17]]))).toEqual([]);
  });
});

describe('fairValueGapSpans', () => {
  const candles = hlc([...bullishGap, [17, 9, 13], [14, 8, 9], [11, 7, 8], [10, 6, 7]]);
  const gaps = run(candles);

  it('drops a filled gap by default and draws nothing without an inversion', () => {
    expect(fairValueGapSpans(gaps, candles, STEP)).toEqual([]);
  });

  it('stops a kept box at the far side of the filling bar', () => {
    const [s] = fairValueGapSpans(gaps, candles, STEP, { deleteAfterFill: false });
    expect(s).toMatchObject({ startMs: STEP, endMs: 5 * STEP, open: false, inverse: false });
  });

  it('starts the inversion where the original stops', () => {
    const [s] = fairValueGapSpans(gaps, candles, STEP, { showInverse: true, boxLength: 3 });
    expect(s).toMatchObject({ startMs: 5 * STEP, endMs: 8 * STEP, bullish: false, inverse: true, open: true });
  });

  it('extends open boxes to the end of the newest bar', () => {
    const c = hlc(bullishGap);
    const [s] = fairValueGapSpans(run(c), c, STEP, { extendBoxes: true });
    expect(s.endMs).toBe(3 * STEP);
  });
});

describe('fairValueGaps', () => {
  const candles = hlc([...bullishGap, [17, 9, 13], [14, 8, 9], [11, 7, 8], [10, 6, 7]]);
  const ctx: IndicatorContext = {
    candles,
    stepMs: STEP,
    theme: { background: '#000000', axisText: '#ffffff', accentBull: '#00ff00', accentBear: '#ff0000', lineColor: '#0000ff' },
  };

  it('draws boxes behind the candles and labels on top', () => {
    const ind = fairValueGaps({ showInverse: true, extendBoxes: true });
    const layers = ind.draw(ind.compute(ctx), ctx);
    expect(layers.map((l) => [l.id, l.slot])).toEqual([
      ['boxes', 'underCandles'],
      ['labels', 'labels'],
    ]);
    const rect = layers[0].primitives[0] as RectPrimitive;
    expect(rect).toMatchObject({ top: 14, bottom: 10, color: '#ef5350', opacity: 0.15, borderColor: '#ef5350' });
    const text = layers[1].primitives[0] as TextPrimitive;
    expect(text).toMatchObject({ text: 'iFVG', price: 12, outsideMs: (6 + 11) * STEP });
  });

  it('leaves the border and labels off when asked', () => {
    const ind = fairValueGaps({ deleteAfterFill: false, borderVisible: false, showLabels: false });
    const layers = ind.draw(ind.compute(ctx), ctx);
    expect((layers[0].primitives[0] as RectPrimitive).borderColor).toBeUndefined();
    expect(layers[1].primitives).toEqual([]);
  });

  it('borders an inversion with its fill at full alpha', () => {
    expect(opaque('#40ff0000')).toBe('#ffff0000');
    expect(opaque('#ff0000')).toBe('#ff0000');
    expect(opaque(0x40ff0000)).toBe(0xffff0000);
  });
});

describe('fromSpec', () => {
  it('builds the plugin from a fairValueGaps spec and ignores other types', () => {
    expect(fromSpec({ type: 'fairValueGaps', id: 'gaps', showInverse: true } as { type: string })?.id).toBe('gaps');
    expect(fromSpec({ type: 'rsi' })).toBeNull();
  });
});
