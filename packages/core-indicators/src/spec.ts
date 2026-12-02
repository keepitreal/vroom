// Plain-JSON descriptions of the indicators, for state that has to serialize —
// a saved layout, or an AI agent's chart state — and fromSpec to turn one back
// into a plugin.

import type { VroomIndicator } from '@vroomchart/types';

import { atr } from './atr';
import type {
  ATRConfig,
  BollingerBandsConfig,
  IchimokuConfig,
  MACDConfig,
  MovingAverageConfig,
  RSIConfig,
  VWAPConfig,
} from './config';
import { macd } from './macd';
import { bollingerBands, ichimoku, movingAverage, vwap } from './overlays';
import { rsi } from './rsi';

/** One of this package's indicators as JSON: its config plus a `type` tag. */
export type CoreIndicatorSpec =
  | ({ type: 'rsi' } & RSIConfig)
  | ({ type: 'macd' } & MACDConfig)
  | ({ type: 'atr' } & ATRConfig)
  | ({ type: 'movingAverage' } & MovingAverageConfig)
  | ({ type: 'vwap' } & VWAPConfig)
  | ({ type: 'bollingerBands' } & BollingerBandsConfig)
  | ({ type: 'ichimoku' } & IchimokuConfig);

/**
 * The plugin a spec describes, or null when `type` isn't one of this package's
 * — so a list mixing specs from several packages can try each package's
 * fromSpec in turn.
 */
export function fromSpec(spec: { type: string }): VroomIndicator<unknown> | null {
  const { type, ...config } = spec as CoreIndicatorSpec;
  switch (type) {
    case 'rsi':
      return rsi(config as RSIConfig);
    case 'macd':
      return macd(config as MACDConfig);
    case 'atr':
      return atr(config as ATRConfig);
    case 'movingAverage':
      return movingAverage(config as MovingAverageConfig);
    case 'vwap':
      return vwap(config as VWAPConfig);
    case 'bollingerBands':
      return bollingerBands(config as BollingerBandsConfig);
    case 'ichimoku':
      return ichimoku(config as IchimokuConfig);
    default:
      return null;
  }
}
