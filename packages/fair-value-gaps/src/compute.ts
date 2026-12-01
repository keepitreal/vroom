// Fair Value Gap detection, as a pure function of the candles. Ported from the
// native core (packages/core/src/fair_value_gaps.cpp) and pinned to its
// doctest fixtures.

import type { Candle } from '@vroomchart/types';

/** One three-candle imbalance and what price did with it afterwards. */
export type FairValueGap = {
  /** Open time of the middle bar, where the box starts. */
  timeMs: number;
  /** Upper price edge. */
  top: number;
  /** Lower price edge. */
  bottom: number;
  bullish: boolean;
  /** Open time of the bar that traded back through the gap, or null. */
  filledMs: number | null;
  /**
   * Open time of the bar that reclaimed the zone the gap inverted into after
   * the fill, or null while that inversion still stands (or there was no fill).
   */
  invalidatedMs: number | null;
};

export type FairValueGapScanOptions = {
  /** Bars back to scan for gaps. Default 300. */
  maxBarsBack?: number;
  /** Withhold a gap until its third candle closes. Default false. */
  waitForClose?: boolean;
  /** `'close'` needs a close past the far edge; `'wick'` a high or low. Default `'close'`. */
  fillType?: 'close' | 'wick';
};

// Whether `c` traded through the far edge of the band as seen from `bullish`:
// the bottom when bullish, the top when bearish. The same test settles the fill
// (in the gap's own direction) and the inversion's end (the other way).
function crossed(c: Candle, g: FairValueGap, bullish: boolean, wick: boolean): boolean {
  if (wick) return bullish ? c.low <= g.bottom : c.high >= g.top;
  return bullish ? c.close <= g.bottom : c.close >= g.top;
}

/**
 * Finds the gaps in the last `maxBarsBack` bars, oldest first, and resolves
 * each one's fill and inversion.
 *
 * A gap sits around the middle bar of a three-candle run whose outer wicks miss
 * each other: bullish when `candles[i - 1].high < candles[i + 1].low`, bearish
 * when `candles[i - 1].low > candles[i + 1].high`.
 */
export function computeFairValueGaps(
  candles: readonly Candle[],
  opts: FairValueGapScanOptions = {},
): FairValueGap[] {
  const out: FairValueGap[] = [];
  const n = candles.length;
  const window = Math.max(0, Math.floor(opts.maxBarsBack ?? 300));
  if (n < 3 || window <= 0) return out;
  const wick = opts.fillType === 'wick';

  const last = opts.waitForClose ? n - 3 : n - 2;
  const first = Math.max(1, n - window);
  for (let i = first; i <= last; i++) {
    const prev = candles[i - 1];
    const next = candles[i + 1];
    let g: FairValueGap;
    if (prev.high < next.low) {
      g = { timeMs: 0, bullish: true, bottom: prev.high, top: next.low, filledMs: null, invalidatedMs: null };
    } else if (prev.low > next.high) {
      g = { timeMs: 0, bullish: false, bottom: next.high, top: prev.low, filledMs: null, invalidatedMs: null };
    } else {
      continue;
    }
    g.timeMs = candles[i].timeMs;

    let j = i + 2;
    for (; j < n; j++) {
      if (crossed(candles[j], g, g.bullish, wick)) {
        g.filledMs = candles[j].timeMs;
        break;
      }
    }
    // Resume past the filling bar: before it there is no inversion to end.
    if (g.filledMs != null) {
      for (j++; j < n; j++) {
        if (crossed(candles[j], g, !g.bullish, wick)) {
          g.invalidatedMs = candles[j].timeMs;
          break;
        }
      }
    }
    out.push(g);
  }
  return out;
}
