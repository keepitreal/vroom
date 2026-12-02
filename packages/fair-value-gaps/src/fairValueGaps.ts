import type {
  Candle,
  RectPrimitive,
  TextPrimitive,
  VroomColor,
  VroomIndicator,
} from '@vroomchart/types';

import type { FairValueGap } from './compute';
import { computeFairValueGaps } from './compute';
import type { FairValueGapsConfig } from './config';

const GREEN = '#26a69a';
const RED = '#ef5350';

/**
 * `color` at full alpha. Numbers are packed ARGB; strings are `#rrggbb` (already
 * opaque) or `#aarrggbb`, the forms the chart accepts.
 */
export function opaque(color: VroomColor): VroomColor {
  if (typeof color === 'number') return (color | 0xff000000) >>> 0;
  const hex = color.trim().replace(/^#/, '');
  return hex.length === 8 ? `#ff${hex.slice(2)}` : color;
}

/** A stretch of time one box covers: the gap itself, or its inversion. */
export type FairValueGapSpan = {
  gap: FairValueGap;
  startMs: number;
  endMs: number;
  /** This span's polarity, already flipped for an inversion. */
  bullish: boolean;
  inverse: boolean;
  /** Still running at the newest bar rather than cut short. */
  open: boolean;
};

/**
 * The boxes the gaps draw, oldest first. A gap draws one while it is open and,
 * under `showInverse`, a second of the opposite polarity once it was filled.
 */
export function fairValueGapSpans(
  gaps: readonly FairValueGap[],
  candles: readonly Candle[],
  stepMs: number,
  config: FairValueGapsConfig = {},
): FairValueGapSpan[] {
  const out: FairValueGapSpan[] = [];
  if (candles.length === 0) return out;
  const newestEnd = candles[candles.length - 1].timeMs + stepMs;
  const length = Math.max(1, config.boxLength ?? 20) * stepMs;
  const extend = config.extendBoxes ?? false;
  for (const g of gaps) {
    // The original runs its length (or to the newest bar) and stops at the far
    // side of the bar that filled it.
    if (g.filledMs == null || !(config.deleteAfterFill ?? true)) {
      let end = extend ? newestEnd : g.timeMs + length;
      const open = g.filledMs == null;
      if (!open) end = Math.min(end, g.filledMs! + stepMs);
      if (end > g.timeMs) out.push({ gap: g, startMs: g.timeMs, endMs: end, bullish: g.bullish, inverse: false, open });
    }
    // The inversion picks up where the original stops and ends where price
    // reclaimed the band.
    if (config.showInverse && g.filledMs != null) {
      const start = g.filledMs + stepMs;
      let end = extend ? newestEnd : start + length;
      const open = g.invalidatedMs == null;
      if (!open) end = Math.min(end, g.invalidatedMs! + stepMs);
      if (end > start) out.push({ gap: g, startMs: start, endMs: end, bullish: !g.bullish, inverse: true, open });
    }
  }
  return out;
}

/** Fair Value Gaps as shaded boxes behind the candles, labeled above them. */
export function fairValueGaps(config: FairValueGapsConfig = {}): VroomIndicator<FairValueGap[]> {
  const bullish = config.bullishColor ?? GREEN;
  const bearish = config.bearishColor ?? RED;
  const fillOf = (s: FairValueGapSpan): VroomColor =>
    s.inverse
      ? s.bullish
        ? (config.inverseBullishColor ?? bullish)
        : (config.inverseBearishColor ?? bearish)
      : s.bullish
        ? bullish
        : bearish;
  // An inversion has no border color of its own, so it takes its fill at full
  // alpha, the way the plain borders default to theirs.
  const lineOf = (s: FairValueGapSpan): VroomColor =>
    s.inverse
      ? opaque(fillOf(s))
      : s.bullish
        ? (config.bullishBorderColor ?? bullish)
        : (config.bearishBorderColor ?? bearish);

  return {
    id: config.id ?? 'fvg',
    key: JSON.stringify(config),
    compute: ({ candles }) => computeFairValueGaps(candles, config),
    draw: (gaps, { candles, stepMs }) => {
      const spans = fairValueGapSpans(gaps, candles, stepMs, config);
      const opacity = Math.min(1, Math.max(0, config.opacity ?? 0.15));
      const border = config.borderVisible ?? true;
      const rects: RectPrimitive[] = spans.map((s) => ({
        type: 'rect',
        startMs: s.startMs,
        endMs: s.endMs,
        top: s.gap.top,
        bottom: s.gap.bottom,
        color: fillOf(s),
        opacity,
        borderColor: border ? lineOf(s) : undefined,
        borderWidth: (config.borderWidth ?? 1) > 0 ? (config.borderWidth ?? 1) : 1,
        borderStyle: config.borderStyle,
      }));

      const texts: TextPrimitive[] = [];
      if (config.showLabels ?? true) {
        const label = config.label ?? 'FVG';
        const inverseLabel = config.inverseLabel ?? 'iFVG';
        // Boxes still running to the newest bar put their labels out in the
        // empty slots past it, when there's room.
        const outsideMs =
          config.extendBoxes && candles.length > 0
            ? candles[candles.length - 1].timeMs +
              (Math.max(0, config.labelDistance ?? 10) + 1) * stepMs
            : 0;
        for (const s of spans) {
          const text = s.inverse ? inverseLabel : label;
          if (!text) continue;
          texts.push({
            type: 'text',
            text,
            price: (s.gap.top + s.gap.bottom) / 2,
            startMs: s.startMs,
            endMs: s.endMs,
            outsideMs: s.open ? outsideMs : 0,
            color: config.labelColor ?? lineOf(s),
            fontSize: config.labelFontSize,
          });
        }
      }
      return [
        { id: 'boxes', slot: 'underCandles', primitives: rects },
        { id: 'labels', slot: 'labels', primitives: texts },
      ];
    },
  };
}
