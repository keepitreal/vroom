// The indicator math, as pure functions of the candles. Each returns one value
// per candle, NaN where the series is undefined (its warmup, or a gap), which is
// the shape the chart's scene primitives take directly.
//
// Ported from the native core (packages/core/src) and pinned to its doctest
// fixtures, so a chart drawn from these matches the one the core used to draw.

import type { Candle } from '@vroomchart/types';

import type { ATRSmoothing, MAKind, MASource } from './config';

/** The price `source` reads off a candle. */
export function sourceValue(c: Candle, source: MASource = 'close'): number {
  switch (source) {
    case 'open':
      return c.open;
    case 'high':
      return c.high;
    case 'low':
      return c.low;
    case 'hl2':
      return (c.high + c.low) / 2;
    case 'hlc3':
      return (c.high + c.low + c.close) / 3;
    case 'ohlc4':
      return (c.open + c.high + c.low + c.close) / 4;
    default:
      return c.close;
  }
}

const nans = (n: number): Float64Array => new Float64Array(n).fill(NaN);

/**
 * SMA, or SMA-seeded EMA, of `source` over `period` candles. NaN for the first
 * `period - 1` candles. `period` below 1 leaves everything NaN.
 */
export function computeMA(
  candles: readonly Candle[],
  maType: MAKind,
  period: number,
  source: MASource = 'close',
): Float64Array {
  const n = candles.length;
  const out = nans(n);
  if (period < 1 || n < period) return out;
  const src = candles.map((c) => sourceValue(c, source));

  if (maType === 'ema') {
    let sum = 0;
    for (let i = 0; i < period; i++) sum += src[i];
    let prev = sum / period;
    out[period - 1] = prev;
    const alpha = 2 / (period + 1);
    for (let i = period; i < n; i++) {
      prev = alpha * src[i] + (1 - alpha) * prev;
      out[i] = prev;
    }
    return out;
  }

  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += src[i];
    if (i >= period) sum -= src[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

/**
 * A moving average of an already-computed series (an RSI line, the MACD
 * difference). Each run of finite values is averaged on its own: NaN through a
 * gap, then a fresh seed once `period` values follow it. Both kinds produce
 * their first value at the same index.
 */
export function smoothSeries(
  src: ArrayLike<number>,
  maType: MAKind,
  period: number,
): Float64Array {
  const n = src.length;
  const out = nans(n);
  if (period < 1) return out;
  const alpha = 2 / (period + 1);

  let i = 0;
  while (i < n) {
    while (i < n && !Number.isFinite(src[i])) i++;
    const begin = i;
    while (i < n && Number.isFinite(src[i])) i++;
    const end = i;
    if (begin + period > end) continue;

    if (maType === 'sma') {
      let sum = 0;
      for (let k = begin; k < end; k++) {
        sum += src[k];
        if (k >= begin + period) sum -= src[k - period];
        if (k >= begin + period - 1) out[k] = sum / period;
      }
    } else {
      const seed = begin + period - 1;
      let sum = 0;
      for (let k = begin; k <= seed; k++) sum += src[k];
      let prev = sum / period;
      out[seed] = prev;
      for (let k = seed + 1; k < end; k++) {
        prev = alpha * src[k] + (1 - alpha) * prev;
        out[k] = prev;
      }
    }
  }
  return out;
}

// A close at or below zero is a backfilled placeholder (before a listing, or
// across an outage), not a price.
const hasPrice = (c: Candle): boolean => Number.isFinite(c.close) && c.close > 0;

/**
 * Wilder's RSI of the closes, 0..100. Each run of priced candles seeds on its
 * own, so the first value lands `period` candles into the run. NaN where the
 * window never moved, and everywhere when `period` is below 2.
 */
export function computeRSI(candles: readonly Candle[], period = 14): Float64Array {
  const n = candles.length;
  const out = nans(n);
  if (period < 2) return out;

  let deltas = 0;
  let avgGain = 0;
  let avgLoss = 0;
  let inRun = false;
  for (let i = 0; i < n; i++) {
    if (!hasPrice(candles[i])) {
      inRun = false;
      continue;
    }
    if (!inRun) {
      inRun = true;
      deltas = 0;
      avgGain = 0;
      avgLoss = 0;
      continue;
    }
    const d = candles[i].close - candles[i - 1].close;
    const gain = d > 0 ? d : 0;
    const loss = d < 0 ? -d : 0;
    deltas++;
    if (deltas < period) {
      avgGain += gain;
      avgLoss += loss;
      continue;
    }
    if (deltas === period) {
      avgGain = (avgGain + gain) / period;
      avgLoss = (avgLoss + loss) / period;
    } else {
      avgGain = (avgGain * (period - 1) + gain) / period;
      avgLoss = (avgLoss * (period - 1) + loss) / period;
    }
    if (avgGain === 0 && avgLoss === 0) continue;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

export type MACDSeries = {
  /** MA(fast) − MA(slow). */
  macd: Float64Array;
  /** MA(signal) of the MACD line. */
  signal: Float64Array;
  /** MACD − signal. */
  histogram: Float64Array;
};

export type MACDOptions = {
  fast?: number;
  slow?: number;
  signal?: number;
  source?: MASource;
  maType?: MAKind;
  signalMaType?: MAKind;
};

/** MACD, its signal line and histogram. Defaults 12/26/9 EMAs of close. */
export function computeMACD(candles: readonly Candle[], opts: MACDOptions = {}): MACDSeries {
  const { fast, slow, signal } = macdPeriods(opts);
  const n = candles.length;
  const macd = nans(n);
  const maType = opts.maType ?? 'ema';
  const maFast = computeMA(candles, maType, fast, opts.source);
  const maSlow = computeMA(candles, maType, slow, opts.source);
  for (let i = 0; i < n; i++) {
    if (Number.isFinite(maFast[i]) && Number.isFinite(maSlow[i])) macd[i] = maFast[i] - maSlow[i];
  }
  const sig = smoothSeries(macd, opts.signalMaType ?? 'ema', signal);
  const histogram = nans(n);
  for (let i = 0; i < n; i++) {
    if (Number.isFinite(macd[i]) && Number.isFinite(sig[i])) histogram[i] = macd[i] - sig[i];
  }
  return { macd, signal: sig, histogram };
}

/** MACD's periods as the chart uses them: each >= 1, slow forced past fast. */
export function macdPeriods(opts: Pick<MACDOptions, 'fast' | 'slow' | 'signal'>): {
  fast: number;
  slow: number;
  signal: number;
} {
  const fast = Math.max(1, opts.fast ?? 12);
  let slow = Math.max(1, opts.slow ?? 26);
  if (slow <= fast) slow = fast + 1;
  return { fast, slow, signal: Math.max(1, opts.signal ?? 9) };
}

/**
 * Average True Range in price units. True range falls back to high − low on the
 * first candle, so the first value lands at `period - 1`.
 */
export function computeATR(
  candles: readonly Candle[],
  period = 14,
  smoothing: ATRSmoothing = 'rma',
): Float64Array {
  const n = candles.length;
  const out = nans(n);
  if (period < 1 || n < period) return out;

  const tr = new Float64Array(n);
  tr[0] = candles[0].high - candles[0].low;
  for (let i = 1; i < n; i++) {
    const prevClose = candles[i - 1].close;
    tr[i] = Math.max(
      candles[i].high - candles[i].low,
      Math.abs(candles[i].high - prevClose),
      Math.abs(candles[i].low - prevClose),
    );
  }
  if (smoothing === 'sma' || smoothing === 'ema') return smoothSeries(tr, smoothing, period);

  let avg = 0;
  for (let i = 0; i < period; i++) avg += tr[i];
  avg /= period;
  out[period - 1] = avg;
  for (let i = period; i < n; i++) {
    avg = (avg * (period - 1) + tr[i]) / period;
    out[i] = avg;
  }
  return out;
}

const DAY_MS = 86_400_000;

export type VWAPSeries = {
  vwap: Float64Array;
  /** 1 at the first candle of each session after the first, else 0. */
  breaks: Uint8Array;
};

/**
 * Session VWAP of the typical price (hlc3). Sessions start each UTC day,
 * shifted by `resetMinutes`. NaN while the session has no volume.
 */
export function computeVWAP(candles: readonly Candle[], resetMinutes = 0): VWAPSeries {
  const n = candles.length;
  const vwap = nans(n);
  const breaks = new Uint8Array(n);
  const offset = ((((resetMinutes | 0) % 1440) + 1440) % 1440) * 60_000;
  let cumPV = 0;
  let cumV = 0;
  let prevKey = 0;
  for (let i = 0; i < n; i++) {
    const c = candles[i];
    const key = Math.floor((c.timeMs - offset) / DAY_MS);
    if (i === 0 || key !== prevKey) {
      cumPV = 0;
      cumV = 0;
      if (i > 0) breaks[i] = 1;
      prevKey = key;
    }
    cumPV += ((c.high + c.low + c.close) / 3) * c.volume;
    cumV += c.volume;
    if (cumV > 0) vwap[i] = cumPV / cumV;
  }
  return { vwap, breaks };
}

export type BollingerSeries = {
  middle: Float64Array;
  upper: Float64Array;
  lower: Float64Array;
};

/**
 * Bollinger Bands: a basis MA of `source`, ± `stdDev` population standard
 * deviations of the same window. The deviation is always around the window's
 * arithmetic mean, even with an EMA basis.
 */
export function computeBollinger(
  candles: readonly Candle[],
  period = 20,
  stdDev = 2,
  source: MASource = 'close',
  maType: MAKind = 'sma',
): BollingerSeries {
  const n = candles.length;
  const middle = computeMA(candles, maType, period, source);
  const upper = nans(n);
  const lower = nans(n);
  if (period < 1 || n < period) return { middle, upper, lower };
  const mult = stdDev >= 0 ? stdDev : 0;
  const src = candles.map((c) => sourceValue(c, source));

  // Two passes per window: the rolling Σx² − n·mean² form cancels
  // catastrophically on large prices with small deviations.
  for (let i = period - 1; i < n; i++) {
    const s = i + 1 - period;
    let mean = 0;
    for (let j = s; j <= i; j++) mean += src[j];
    mean /= period;
    let variance = 0;
    for (let j = s; j <= i; j++) variance += (src[j] - mean) ** 2;
    const band = mult * Math.sqrt(variance / period);
    upper[i] = middle[i] + band;
    lower[i] = middle[i] - band;
  }
  return { middle, upper, lower };
}

export type IchimokuSeries = {
  tenkan: Float64Array;
  kijun: Float64Array;
  /** Indexed by the bar it was computed on; drawn `displacement` bars ahead. */
  senkouA: Float64Array;
  /** Indexed by the bar it was computed on; drawn `displacement` bars ahead. */
  senkouB: Float64Array;
  /** The close; drawn `displacement` bars back. */
  chikou: Float64Array;
};

function midpoints(candles: readonly Candle[], period: number): Float64Array {
  const n = candles.length;
  const out = nans(n);
  if (period < 1 || n < period) return out;
  for (let i = period - 1; i < n; i++) {
    let hi = candles[i + 1 - period].high;
    let lo = candles[i + 1 - period].low;
    for (let j = i + 2 - period; j <= i; j++) {
      hi = Math.max(hi, candles[j].high);
      lo = Math.min(lo, candles[j].low);
    }
    out[i] = (hi + lo) / 2;
  }
  return out;
}

/**
 * Ichimoku's five lines, each indexed by the bar it was computed on —
 * displacement is a drawing concern.
 */
export function computeIchimoku(
  candles: readonly Candle[],
  tenkanPeriod = 9,
  kijunPeriod = 26,
  senkouBPeriod = 52,
): IchimokuSeries {
  const tenkan = midpoints(candles, Math.max(1, tenkanPeriod));
  const kijun = midpoints(candles, Math.max(1, kijunPeriod));
  const senkouB = midpoints(candles, Math.max(1, senkouBPeriod));
  const senkouA = tenkan.map((t, i) => (t + kijun[i]) / 2);
  const chikou = Float64Array.from(candles, (c) => c.close);
  return { tenkan, kijun, senkouA, senkouB, chikou };
}
