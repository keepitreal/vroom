// @vroomchart/core-indicators — the standard indicators as plugins for the
// chart's `indicators` prop:
//
//   <VroomChart candles={candles} indicators={[ema(21), rsi(), macd()]} />
//
// The compute functions are exported on their own too, for backtests, alerts or
// an agent's market summary.

export { rsi } from './rsi';
export type { RSIState } from './rsi';
export { macd } from './macd';
export { atr } from './atr';
export { movingAverage, sma, ema, vwap, bollingerBands, ichimoku } from './overlays';
export { fromSpec } from './spec';
export type { CoreIndicatorSpec } from './spec';

export {
  sourceValue,
  computeMA,
  smoothSeries,
  computeRSI,
  computeMACD,
  macdPeriods,
  computeATR,
  computeVWAP,
  computeBollinger,
  computeIchimoku,
} from './compute';
export type {
  MACDOptions,
  MACDSeries,
  VWAPSeries,
  BollingerSeries,
  IchimokuSeries,
} from './compute';

export type {
  MASource,
  MAKind,
  ATRSmoothing,
  RSIConfig,
  MACDConfig,
  ATRConfig,
  MovingAverageConfig,
  VWAPConfig,
  BollingerBandsConfig,
  IchimokuConfig,
} from './config';

export type {
  Candle,
  VroomIndicator,
  IndicatorContext,
  IndicatorReadout,
  IndicatorScene,
} from '@vroomchart/types';
