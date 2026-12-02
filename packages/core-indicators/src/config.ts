// Configuration for the standard indicators. Conventions shared by every one:
//
// - A lookback is a `period`, except where an indicator has several and each
//   needs its own name (`fast`, `slow`, `signal`, `maPeriod`).
// - The choice between a simple and an exponential average is always `maType`
//   (or `<series>MaType`), typed MAKind.
// - Every style field is optional. Unset colors follow the chart theme where
//   the indicator has a themed default, so the theme stays in charge of them.
// - `id` names the indicator among the chart's `indicators`. Set it to show
//   two of the same kind at once (two RSIs, say).

import type { VroomColor } from '@vroomchart/types';

/** Price source for a moving average. */
export type MASource = 'close' | 'open' | 'high' | 'low' | 'hl2' | 'hlc3' | 'ohlc4';

/** Averaging used by a moving average: simple or exponential. */
export type MAKind = 'sma' | 'ema';

/**
 * How the true-range series is smoothed into ATR. `'rma'` is Wilder's original
 * (alpha = 1/period) and the conventional default.
 */
export type ATRSmoothing = 'rma' | 'sma' | 'ema';

/**
 * RSI: a pane below the candles with the RSI line, an optional moving-average
 * trendline over it, and dashed rules at the overbought and oversold levels.
 * Reads closes only, so it takes no MASource.
 */
export type RSIConfig = {
  /** Default `'rsi'`. */
  id?: string;
  /** Lookback in candles. Default 14, clamped to >= 2. */
  period?: number;
  /** Overbought level (0..100). Default 70. */
  upperBand?: number;
  /** Oversold level (0..100). Default 30. */
  lowerBand?: number;
  /** Trendline (MA of RSI) length. Default 14, clamped to >= 1. */
  maPeriod?: number;
  /** Averaging for the trendline. Default `'sma'`. */
  maType?: MAKind;
  /** Draw the trendline. Default true. */
  maVisible?: boolean;
  /** RSI line color. Default violet. */
  lineColor?: VroomColor;
  /** RSI line width in px. Default 1.5. */
  lineWidth?: number;
  /** Draw the RSI line. Default true. */
  lineVisible?: boolean;
  /** Trendline color. Default amber. */
  maColor?: VroomColor;
  /** Trendline width in px. Default 1.5. */
  maWidth?: number;
  /** Color of both band rules. Default gray. */
  bandColor?: VroomColor;
  /** Draw the band rules and their axis labels. Default true. */
  bandsVisible?: boolean;
  /**
   * Shade where the RSI passes a band, fading in from the rule toward the end
   * of the scale, in the theme's `accentBull` (overbought) and `accentBear`
   * (oversold). Default true.
   */
  extremeFill?: boolean;
};

/**
 * MACD: a pane with the gap between a fast and a slow moving average, a signal
 * line smoothing it, and a histogram of the distance between the two.
 */
export type MACDConfig = {
  /** Default `'macd'`. */
  id?: string;
  /** Fast MA length. Default 12. */
  fast?: number;
  /** Slow MA length, forced past `fast`. Default 26. */
  slow?: number;
  /** Signal-line length. Default 9. */
  signal?: number;
  /** Price source for the fast and slow legs. Default `'close'`. */
  source?: MASource;
  /** Averaging for the fast and slow legs. Default `'ema'`. */
  maType?: MAKind;
  /** Averaging for the signal line. Default `'ema'`. */
  signalMaType?: MAKind;
  /** MACD line color. Default blue. */
  lineColor?: VroomColor;
  /** MACD line width in px. Default 1.5. */
  lineWidth?: number;
  /** Draw the MACD line. Default true. */
  lineVisible?: boolean;
  /** Signal line color. Default orange. */
  signalColor?: VroomColor;
  /** Signal line width in px. Default 1.5. */
  signalWidth?: number;
  /** Draw the signal line. Default true. */
  signalVisible?: boolean;
  /** Draw the histogram. Default true. */
  histogramVisible?: boolean;
  /** Bars above zero still growing. Default `theme.accentBull`. */
  histogramUpColor?: VroomColor;
  /** Bars above zero falling back. Default `histogramUpColor` at half opacity. */
  histogramUpFadingColor?: VroomColor;
  /** Bars below zero still growing. Default `theme.accentBear`. */
  histogramDownColor?: VroomColor;
  /** Bars below zero rising back. Default `histogramDownColor` at half opacity. */
  histogramDownFadingColor?: VroomColor;
  /** Zero line color. Default gray. */
  zeroLineColor?: VroomColor;
  /** Draw the zero line. Default true. */
  zeroLineVisible?: boolean;
};

/**
 * ATR: a pane with one line measuring volatility in price units, fitted from 0
 * at the bottom to the largest value on screen.
 */
export type ATRConfig = {
  /** Default `'atr'`. */
  id?: string;
  /** Lookback in candles. Default 14, clamped to >= 1. */
  period?: number;
  /** Smoothing of the true-range series. Default `'rma'`. */
  smoothing?: ATRSmoothing;
  /** Line color. Default teal. */
  lineColor?: VroomColor;
  /** Line width in px. Default 1.5. */
  lineWidth?: number;
};

/** One moving-average line on the price pane. */
export type MovingAverageConfig = {
  /** Default `` `${maType}-${period}-${source}` ``, e.g. `'ema-21-close'`. */
  id?: string;
  maType: MAKind;
  /** Lookback in candles. */
  period: number;
  /** Default `'close'`. */
  source?: MASource;
  /** Default blue. */
  color?: VroomColor;
  /** Width in px. Default 1.5. */
  width?: number;
};

/** Session VWAP: one line on the price pane, restarting each session. */
export type VWAPConfig = {
  /** Default `'vwap'`. */
  id?: string;
  /** Session start, in minutes after UTC midnight. Default 0. */
  resetMinutes?: number;
  /** Default cyan. */
  color?: VroomColor;
  /** Width in px. Default 1.5. */
  width?: number;
};

/**
 * Bollinger Bands: a basis MA of `source` over `period`, banded at ± `stdDev`
 * population standard deviations of the same window, with an optional fill.
 */
export type BollingerBandsConfig = {
  /** Default `'bollinger'`. */
  id?: string;
  /** Lookback in candles. Default 20, clamped to >= 1. */
  period?: number;
  /** Standard-deviation multiplier. Default 2. */
  stdDev?: number;
  /** Default `'close'`. */
  source?: MASource;
  /**
   * Averaging for the basis line. Default `'sma'`. The deviation always uses
   * the window's arithmetic mean.
   */
  maType?: MAKind;
  /** Default blue. */
  upperColor?: VroomColor;
  /** Default 1. */
  upperWidth?: number;
  /** Basis line color. Default orange. */
  middleColor?: VroomColor;
  /** Default 1. */
  middleWidth?: number;
  /** Default blue. */
  lowerColor?: VroomColor;
  /** Default 1. */
  lowerWidth?: number;
  /** Fill between the bands. Default true. */
  fillVisible?: boolean;
  /** Fill opacity 0..1, applied to `upperColor`. Default 0.1. */
  fillOpacity?: number;
};

/**
 * Ichimoku Kinko Hyo: five lines on the price pane plus the cloud between the
 * two leading spans. The spans lead by `displacement` bars, so the cloud runs
 * past the newest candle (the chart keeps room for it); Chikou lags by the
 * same amount.
 */
export type IchimokuConfig = {
  /** Default `'ichimoku'`. */
  id?: string;
  /** Default 9, clamped to >= 1. */
  tenkanPeriod?: number;
  /** Default 26, clamped to >= 1. */
  kijunPeriod?: number;
  /** Default 52, clamped to >= 1. */
  senkouBPeriod?: number;
  /** Bars the cloud leads by and Chikou lags by. Default 26, clamped to >= 0. */
  displacement?: number;
  /** Default blue. */
  tenkanColor?: VroomColor;
  /** Default 1. */
  tenkanWidth?: number;
  /** Default true. */
  tenkanVisible?: boolean;
  /** Default red. */
  kijunColor?: VroomColor;
  /** Default 1. */
  kijunWidth?: number;
  /** Default true. */
  kijunVisible?: boolean;
  /** Default green. */
  senkouAColor?: VroomColor;
  /** Default 1. */
  senkouAWidth?: number;
  /** Default true. */
  senkouAVisible?: boolean;
  /** Default orange. */
  senkouBColor?: VroomColor;
  /** Default 1. */
  senkouBWidth?: number;
  /** Default true. */
  senkouBVisible?: boolean;
  /** Default teal. */
  chikouColor?: VroomColor;
  /** Default 1. */
  chikouWidth?: number;
  /** Default true. */
  chikouVisible?: boolean;
  /** Default true. */
  cloudVisible?: boolean;
  /** Where Senkou A is above Senkou B. Default green. */
  bullishCloudColor?: VroomColor;
  /** Where Senkou A is below Senkou B. Default red. */
  bearishCloudColor?: VroomColor;
  /** Cloud opacity 0..1. Default 0.15. */
  cloudOpacity?: number;
};
