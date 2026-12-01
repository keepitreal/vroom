import type { VroomColor } from '@vroomchart/types';

/**
 * Fair Value Gaps: shaded boxes on the price pane marking three-candle
 * imbalances, where a run was so fast the first and third candles' wicks never
 * overlap, leaving a band of price that was skipped.
 *
 * Each box is anchored to the middle bar's open and runs `boxLength` bars to
 * the right, or to the newest bar under `extendBoxes`. Gaps are tracked until
 * price trades back through them. See `fillType` for which price settles that,
 * and `deleteAfterFill` for what happens next. With `showInverse`, a filled gap
 * carries on as a zone of the opposite polarity.
 */
export type FairValueGapsConfig = {
  /** Default `'fvg'`. */
  id?: string;
  /** Bars back to scan for gaps. Default 300, clamped to >= 0. */
  maxBarsBack?: number;
  /**
   * Withhold a gap until its third candle closes. Default false, so a gap
   * formed by the still-forming bar appears at once, and disappears if that
   * bar fills back in.
   */
  waitForClose?: boolean;
  /**
   * Which price counts as trading back through the gap. `'close'` (default)
   * needs a close past the far edge; `'wick'` settles it the moment a high or
   * low reaches through.
   */
  fillType?: 'close' | 'wick';
  /**
   * Hide a gap once it's filled. Default true. When false the box stays but
   * stops at the bar that filled it.
   */
  deleteAfterFill?: boolean;
  /** Run every open box to the newest bar instead of `boxLength` bars. Default false. */
  extendBoxes?: boolean;
  /** Box width in bars when `extendBoxes` is off. Default 20, clamped to >= 1. */
  boxLength?: number;

  /** Fill for bullish gaps. Default green. */
  bullishColor?: VroomColor;
  /** Fill for bearish gaps. Default red. */
  bearishColor?: VroomColor;
  /** Fill opacity 0..1. Default 0.15. */
  opacity?: number;

  /** Draw the box outline. Default true. */
  borderVisible?: boolean;
  /** Default `'solid'`. */
  borderStyle?: 'solid' | 'dotted' | 'dashed';
  /** Outline width in px. Default 1. */
  borderWidth?: number;
  /** Default `bullishColor`. */
  bullishBorderColor?: VroomColor;
  /** Default `bearishColor`. */
  bearishBorderColor?: VroomColor;

  /** Label each box. Default true. */
  showLabels?: boolean;
  /** Default `'FVG'`. */
  label?: string;
  /**
   * Bars between the newest bar and the labels of boxes still running to it,
   * under `extendBoxes`. Otherwise a label sits inside its box's right end.
   * Default 10, clamped to >= 0.
   */
  labelDistance?: number;
  /** Default: the box's border color. */
  labelColor?: VroomColor;
  /** Label font size in px. Default: the axis font size. */
  labelFontSize?: number;

  /**
   * Keep drawing a gap after it's filled, with its polarity flipped: the band
   * price rejected becomes a zone of the opposite kind, from the close of the
   * filling bar until price reclaims the band the other way. Default false.
   */
  showInverse?: boolean;
  /** Fill for bearish gaps price broke above. Default `bullishColor`. */
  inverseBullishColor?: VroomColor;
  /** Fill for bullish gaps price broke below. Default `bearishColor`. */
  inverseBearishColor?: VroomColor;
  /** Label on inverted boxes. Default `'iFVG'`. */
  inverseLabel?: string;
};
