// Golden fixtures ported from the C++ core's former native indicator doctests,
// so these functions keep drawing what the core drew.

import { describe, expect, it } from 'vitest';
import type { Candle } from '@vroomchart/types';

import {
  computeATR,
  computeBollinger,
  computeIchimoku,
  computeMA,
  computeMACD,
  computeRSI,
  computeVWAP,
  smoothSeries,
} from './compute';

const STEP = 60_000;

const closes = (cs: number[]): Candle[] =>
  cs.map((c, i) => ({ timeMs: i * STEP, open: c, high: c, low: c, close: c, volume: 0 }));

const hlc = (rows: [number, number, number][]): Candle[] =>
  rows.map(([high, low, close], i) => ({
    timeMs: i * STEP,
    open: close,
    high,
    low,
    close,
    volume: 0,
  }));

const near = (v: number, want: number) => expect(v).toBeCloseTo(want, 9);
const allNaN = (a: ArrayLike<number>) => expect(Array.from(a).every(Number.isNaN)).toBe(true);

describe('computeRSI', () => {
  it('is undefined before the first value and with too little data', () => {
    const out = computeRSI(closes([10, 11, 10, 11]), 2);
    expect(out).toHaveLength(4);
    expect(out[0]).toBeNaN();
    expect(out[1]).toBeNaN();
    expect(out[2]).not.toBeNaN();
    allNaN(computeRSI(closes([10, 11]), 2));
  });

  it('matches hand-computed values (period 2)', () => {
    const out = computeRSI(closes([10, 11, 10, 11]), 2);
    near(out[2], 50);
    near(out[3], 75);
  });

  it('pins to 100 on all gains and 0 on all losses', () => {
    const up = computeRSI(closes([1, 2, 3, 4, 5]), 2);
    near(up[2], 100);
    near(up[4], 100);
    const down = computeRSI(closes([5, 4, 3, 2, 1]), 2);
    near(down[2], 0);
    near(down[4], 0);
  });

  it('needs period >= 2', () => allNaN(computeRSI(closes([1, 2, 3]), 1)));

  it('leaves a window that never moved undefined, not 100', () => {
    allNaN(computeRSI(closes([5, 5, 5, 5, 5]), 2));
    const out = computeRSI(closes([5, 5, 5, 6]), 2);
    expect(out[2]).toBeNaN();
    near(out[3], 100);
  });

  it('skips leading zero-price placeholders', () => {
    const out = computeRSI(closes([0, 0, 0, 10, 11, 10, 11]), 2);
    for (let i = 0; i < 5; i++) expect(out[i]).toBeNaN();
    near(out[5], 50);
    near(out[6], 75);
  });

  it('re-seeds after a placeholder mid-series', () => {
    const out = computeRSI(closes([10, 11, 10, 0, 10, 11, 10, 11]), 2);
    near(out[2], 50);
    expect(out[3]).toBeNaN();
    expect(out[4]).toBeNaN();
    expect(out[5]).toBeNaN();
    near(out[6], 50);
    near(out[7], 75);
  });

  it('treats negative and non-finite closes as missing', () => {
    for (const bad of [-1, NaN, Infinity]) {
      const out = computeRSI(closes([10, bad, 10, 11, 10, 11]), 2);
      for (let i = 0; i < 4; i++) expect(out[i]).toBeNaN();
      near(out[4], 50);
      near(out[5], 75);
    }
  });
});

describe('smoothSeries (the RSI trendline)', () => {
  const rsi = computeRSI(closes([10, 11, 10, 11, 10]), 2);

  it('starts from the RSI fixture', () => {
    near(rsi[2], 50);
    near(rsi[3], 75);
    near(rsi[4], 37.5);
  });

  it('SMA waits for a full window of valid values', () => {
    const ma = smoothSeries(rsi, 'sma', 2);
    expect(ma[2]).toBeNaN();
    near(ma[3], 62.5);
    near(ma[4], 56.25);
  });

  it('period 1 is the identity', () => {
    const ma = smoothSeries(rsi, 'sma', 1);
    expect(ma[1]).toBeNaN();
    near(ma[2], 50);
    near(ma[4], 37.5);
  });

  it('EMA seeds on the same index as the SMA', () => {
    const ma = smoothSeries(rsi, 'ema', 2);
    expect(ma[2]).toBeNaN();
    near(ma[3], 62.5);
    expect(ma[4]).toBeCloseTo(45.8333333, 6);
  });

  it('re-seeds after a gap', () => {
    const gappy = [NaN, 50, 70, NaN, 40, 60, 90];
    const s = smoothSeries(gappy, 'sma', 2);
    near(s[2], 60);
    expect(s[3]).toBeNaN();
    expect(s[4]).toBeNaN();
    near(s[5], 50);
    near(s[6], 75);
    const e = smoothSeries(gappy, 'ema', 2);
    near(e[2], 60);
    expect(e[4]).toBeNaN();
    near(e[5], 50);
    expect(e[6]).toBeCloseTo(76.6666667, 6);
  });
});

describe('computeMA', () => {
  const c = closes([1, 2, 3, 4, 10]);

  it('SMA', () => {
    const out = computeMA(c, 'sma', 3);
    expect(out[1]).toBeNaN();
    near(out[2], 2);
    near(out[3], 3);
    near(out[4], 17 / 3);
  });

  it('SMA-seeded EMA', () => {
    const out = computeMA(c, 'ema', 3);
    expect(out[1]).toBeNaN();
    near(out[2], 2);
    near(out[3], 3);
    near(out[4], 6.5);
  });

  it('selects the source and warms up', () => {
    const one: Candle[] = [{ timeMs: 0, open: 5, high: 10, low: 4, close: 6, volume: 0 }];
    near(computeMA(one, 'sma', 1, 'hl2')[0], 7);
    allNaN(computeMA(closes([1, 2]), 'sma', 3));
  });
});

describe('computeMACD', () => {
  const opts = { fast: 2, slow: 3, signal: 2 };

  it('matches hand-computed values (SMA-seeded EMAs)', () => {
    const { macd, signal, histogram } = computeMACD(closes([1, 2, 3, 4, 5, 6]), opts);
    expect(macd[1]).toBeNaN();
    near(macd[2], 0.5);
    near(macd[5], 0.5);
    expect(signal[2]).toBeNaN();
    near(signal[3], 0.5);
    expect(histogram[2]).toBeNaN();
    near(histogram[3], 0);
  });

  it('aligns its series on a non-constant input', () => {
    const { macd, signal, histogram } = computeMACD(closes([1, 2, 1, 2, 1, 2]), opts);
    expect(macd[2]).toBeLessThan(0);
    expect(macd[3]).toBeGreaterThan(0);
    expect(signal[2]).toBeNaN();
    expect(signal[3]).not.toBeNaN();
    near(histogram[3], macd[3] - signal[3]);
  });

  it('is all NaN below the slow period', () => {
    const s = computeMACD(closes([1, 2]), opts);
    allNaN(s.macd);
    allNaN(s.signal);
    allNaN(s.histogram);
  });

  it('supports SMA legs and an SMA signal', () => {
    const sma = computeMACD(closes([1, 2, 3, 4, 5, 6]), { ...opts, maType: 'sma' });
    expect(sma.macd[1]).toBeNaN();
    near(sma.macd[2], 0.5);
    const c = closes([1, 2, 1, 2, 1, 2]);
    const e = computeMACD(c, opts);
    const s = computeMACD(c, { ...opts, signalMaType: 'sma' });
    expect(s.signal[2]).toBeNaN();
    near(s.signal[3], e.signal[3]);
  });

  it('forces slow past fast, as the chart did', () => {
    const a = computeMACD(closes([1, 2, 1, 2, 1, 2]), { fast: 3, slow: 2, signal: 2 });
    const b = computeMACD(closes([1, 2, 1, 2, 1, 2]), { fast: 3, slow: 4, signal: 2 });
    expect(Array.from(a.macd)).toEqual(Array.from(b.macd));
  });
});

describe('computeATR', () => {
  const four = hlc([
    [12, 10, 11],
    [14, 11, 13],
    [17, 13, 16],
    [21, 16, 20],
  ]);

  it('falls back to high - low on the first bar', () => {
    near(computeATR(hlc([[12, 10, 11], [13, 11, 12]]), 1)[0], 2);
  });

  it('counts gaps outside the bar range', () => {
    const out = computeATR(hlc([[12, 10, 10], [20, 16, 20], [16, 14, 14]]), 1);
    near(out[0], 2);
    near(out[1], 10);
    near(out[2], 6);
  });

  it('warms up to period - 1', () => {
    const out = computeATR(hlc([[12, 10, 11], [13, 11, 12], [14, 12, 13]]), 3);
    expect(out[1]).toBeNaN();
    expect(out[2]).not.toBeNaN();
    allNaN(computeATR(hlc([[12, 10, 11], [13, 11, 12]]), 3));
  });

  it('smooths with RMA, SMA or EMA', () => {
    const rma = computeATR(four, 2, 'rma');
    near(rma[1], 2.5);
    near(rma[2], 3.25);
    near(rma[3], 4.125);
    const sma = computeATR(four, 2, 'sma');
    near(sma[2], 3.5);
    near(sma[3], 4.5);
    const ema = computeATR(four, 2, 'ema');
    const e2 = (2 / 3) * 4 + (1 / 3) * 2.5;
    near(ema[1], 2.5);
    near(ema[2], e2);
    near(ema[3], (2 / 3) * 5 + (1 / 3) * e2);
  });

  it('is zero on a flat series and NaN for period 0', () => {
    const flat = hlc([[10, 10, 10], [10, 10, 10], [10, 10, 10]]);
    for (const s of ['rma', 'sma', 'ema'] as const) near(computeATR(flat, 2, s)[2], 0);
    allNaN(computeATR(four, 0));
  });
});

describe('computeVWAP', () => {
  const HOUR = 3_600_000;
  const bar = (timeMs: number, p: number, volume: number): Candle => ({
    timeMs,
    open: p,
    high: p,
    low: p,
    close: p,
    volume,
  });

  it('accumulates within a session and resets at the UTC day', () => {
    const { vwap, breaks } = computeVWAP([bar(0, 10, 100), bar(HOUR, 20, 100), bar(24 * HOUR, 30, 100)]);
    near(vwap[0], 10);
    near(vwap[1], 15);
    near(vwap[2], 30);
    expect(Array.from(breaks)).toEqual([0, 0, 1]);
  });

  it('shifts the session start by resetMinutes', () => {
    const { vwap, breaks } = computeVWAP([bar(0, 10, 100), bar(HOUR, 20, 100)], 60);
    expect(Array.from(breaks)).toEqual([0, 1]);
    near(vwap[1], 20);
  });

  it('uses hlc3 and is NaN without volume', () => {
    near(computeVWAP([{ timeMs: 0, open: 9, high: 12, low: 6, close: 9, volume: 10 }]).vwap[0], 9);
    expect(computeVWAP([bar(0, 10, 0)]).vwap[0]).toBeNaN();
  });
});

describe('computeBollinger', () => {
  const c = closes([1, 2, 3, 4, 10]);

  it('matches hand-computed SMA-basis bands', () => {
    const { middle, upper, lower } = computeBollinger(c, 3, 2);
    for (let i = 0; i < 2; i++) {
      expect(middle[i]).toBeNaN();
      expect(upper[i]).toBeNaN();
    }
    const sd = Math.sqrt(2 / 3);
    near(middle[2], 2);
    near(upper[2], 2 + 2 * sd);
    near(lower[2], 2 - 2 * sd);
    const m4 = 17 / 3;
    const var4 = ((3 - m4) ** 2 + (4 - m4) ** 2 + (10 - m4) ** 2) / 3;
    near(upper[4], m4 + 2 * Math.sqrt(var4));
    near(lower[4], m4 - 2 * Math.sqrt(var4));
  });

  it('is all NaN below the period', () => {
    const s = computeBollinger(closes([1, 2]), 3, 2);
    allNaN(s.middle);
    allNaN(s.upper);
  });

  it('keeps the band width with an EMA basis', () => {
    const e = computeBollinger(c, 3, 2, 'close', 'ema');
    const s = computeBollinger(c, 3, 2);
    const ema = computeMA(c, 'ema', 3);
    for (let i = 2; i < c.length; i++) {
      near(e.middle[i], ema[i]);
      near(e.upper[i] - e.middle[i], s.upper[i] - s.middle[i]);
    }
  });

  it('selects the source', () => {
    const two: Candle[] = [
      { timeMs: 0, open: 0, high: 10, low: 2, close: 9, volume: 0 },
      { timeMs: STEP, open: 0, high: 14, low: 2, close: 3, volume: 0 },
    ];
    const s = computeBollinger(two, 2, 1, 'hl2');
    near(s.middle[1], 7);
    near(s.upper[1], 8);
    near(s.lower[1], 6);
  });

  it('collapses onto the middle at stdDev 0', () => {
    const s = computeBollinger(c, 3, 0);
    for (let i = 2; i < c.length; i++) near(s.upper[i], s.middle[i]);
  });

  it('matches a naive 20/2 reference', () => {
    const cs = Array.from({ length: 25 }, (_, i) => 100 + 0.5 * i + (3 * ((i * 7) % 11)) / 11);
    const s = computeBollinger(closes(cs), 20, 2);
    for (let i = 0; i < 19; i++) expect(s.upper[i]).toBeNaN();
    for (let i = 19; i < cs.length; i++) {
      const win = cs.slice(i - 19, i + 1);
      const mean = win.reduce((a, b) => a + b, 0) / 20;
      const sd = Math.sqrt(win.reduce((a, b) => a + (b - mean) ** 2, 0) / 20);
      near(s.middle[i], mean);
      near(s.upper[i], mean + 2 * sd);
      near(s.lower[i], mean - 2 * sd);
    }
  });
});

describe('computeIchimoku', () => {
  it('matches hand-computed midpoints', () => {
    const s = computeIchimoku(
      hlc([
        [10, 6, 8],
        [14, 8, 12],
        [12, 4, 5],
        [20, 10, 18],
      ]),
      2,
      3,
      4,
    );
    expect(s.tenkan[0]).toBeNaN();
    near(s.tenkan[1], 10);
    near(s.tenkan[2], 9);
    near(s.tenkan[3], 12);
    expect(s.kijun[1]).toBeNaN();
    near(s.kijun[2], 9);
    near(s.kijun[3], 12);
    for (let i = 0; i < 3; i++) expect(s.senkouB[i]).toBeNaN();
    near(s.senkouB[3], 12);
    expect(s.senkouA[1]).toBeNaN();
    near(s.senkouA[2], (s.tenkan[2] + s.kijun[2]) / 2);
    near(s.chikou[0], 8);
    near(s.chikou[3], 18);
  });

  it('is NaN where a window is longer than the series, except Chikou', () => {
    const s = computeIchimoku(hlc([[10, 6, 8], [14, 8, 12]]));
    allNaN(s.tenkan);
    allNaN(s.senkouA);
    allNaN(s.senkouB);
    expect(Array.from(s.chikou)).toEqual([8, 12]);
  });

  it('handles empty input and clamps periods to 1, as the chart did', () => {
    expect(computeIchimoku([]).tenkan).toHaveLength(0);
    const s = computeIchimoku(hlc([[10, 6, 8], [14, 8, 12], [12, 4, 5]]), 0, 2, 2);
    near(s.tenkan[0], 8);
    near(s.kijun[2], 9);
  });
});
