// The price-pane indicators: moving averages, VWAP, Bollinger Bands, Ichimoku.

import type { ScenePrimitive, SceneLayer, VroomColor, VroomIndicator } from '@vroomchart/types';

import type { BollingerSeries, IchimokuSeries, VWAPSeries } from './compute';
import { computeBollinger, computeIchimoku, computeMA, computeVWAP } from './compute';
import type {
  BollingerBandsConfig,
  IchimokuConfig,
  MovingAverageConfig,
  VWAPConfig,
} from './config';
import { configKey, valueAt } from './util';

const BLUE = '#2962ff';
const ORANGE = '#ff6d00';
const GREEN = '#26a69a';
const RED = '#ef5350';
const TEAL = '#00bcd4';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** One SMA or EMA line on the price pane. */
export function movingAverage(config: MovingAverageConfig): VroomIndicator<Float64Array> {
  const source = config.source ?? 'close';
  const color = config.color ?? BLUE;
  return {
    id: config.id ?? `${config.maType}-${config.period}-${source}`,
    key: configKey(config),
    compute: ({ candles }) => computeMA(candles, config.maType, config.period, source),
    draw: (values) => [
      {
        id: 'line',
        primitives: [{ type: 'line', values, color, width: config.width ?? 1.5 }],
      },
    ],
    readout: (values, i) => [
      { label: `${config.maType.toUpperCase()} ${config.period}`, value: valueAt(values, i), color },
    ],
  };
}

/** A simple moving average of `period` candles. */
export function sma(
  period: number,
  config: Omit<MovingAverageConfig, 'maType' | 'period'> = {},
): VroomIndicator<Float64Array> {
  return movingAverage({ ...config, maType: 'sma', period });
}

/** An SMA-seeded exponential moving average of `period` candles. */
export function ema(
  period: number,
  config: Omit<MovingAverageConfig, 'maType' | 'period'> = {},
): VroomIndicator<Float64Array> {
  return movingAverage({ ...config, maType: 'ema', period });
}

/** Session VWAP on the price pane, lifting the pen at each session reset. */
export function vwap(config: VWAPConfig = {}): VroomIndicator<VWAPSeries> {
  const color = config.color ?? TEAL;
  return {
    id: config.id ?? 'vwap',
    key: configKey(config),
    compute: ({ candles }) => computeVWAP(candles, config.resetMinutes ?? 0),
    draw: (state) => [
      {
        id: 'line',
        primitives: [
          {
            type: 'line',
            values: state.vwap,
            breaks: state.breaks,
            color,
            width: config.width ?? 1.5,
          },
        ],
      },
    ],
    readout: (state, i) => [{ label: 'VWAP', value: valueAt(state.vwap, i), color }],
  };
}

/** Bollinger Bands on the price pane, with the band shaded behind the candles. */
export function bollingerBands(config: BollingerBandsConfig = {}): VroomIndicator<BollingerSeries> {
  const upperColor = config.upperColor ?? BLUE;
  const middleColor = config.middleColor ?? ORANGE;
  const lowerColor = config.lowerColor ?? BLUE;
  return {
    id: config.id ?? 'bollinger',
    key: configKey(config),
    compute: ({ candles }) =>
      computeBollinger(
        candles,
        Math.max(1, config.period ?? 20),
        config.stdDev ?? 2,
        config.source ?? 'close',
        config.maType ?? 'sma',
      ),
    draw: (state) => {
      const layers: SceneLayer[] = [];
      if (config.fillVisible ?? true) {
        layers.push({
          id: 'fill',
          slot: 'underCandles',
          primitives: [
            {
              type: 'fillBetween',
              upper: state.upper,
              lower: state.lower,
              color: upperColor,
              opacity: clamp01(config.fillOpacity ?? 0.1),
            },
          ],
        });
      }
      layers.push({
        id: 'lines',
        primitives: [
          { type: 'line', values: state.upper, color: upperColor, width: config.upperWidth ?? 1 },
          { type: 'line', values: state.lower, color: lowerColor, width: config.lowerWidth ?? 1 },
          { type: 'line', values: state.middle, color: middleColor, width: config.middleWidth ?? 1 },
        ],
      });
      return layers;
    },
    readout: (state, i) => [
      { label: 'Upper', value: valueAt(state.upper, i), color: upperColor },
      { label: 'Basis', value: valueAt(state.middle, i), color: middleColor },
      { label: 'Lower', value: valueAt(state.lower, i), color: lowerColor },
    ],
  };
}

/** Ichimoku Kinko Hyo on the price pane, the cloud leading into empty time. */
export function ichimoku(config: IchimokuConfig = {}): VroomIndicator<IchimokuSeries> {
  const displacement = Math.max(0, Math.round(config.displacement ?? 26));
  const colors = {
    tenkan: config.tenkanColor ?? BLUE,
    kijun: config.kijunColor ?? RED,
    senkouA: config.senkouAColor ?? GREEN,
    senkouB: config.senkouBColor ?? ORANGE,
    chikou: config.chikouColor ?? TEAL,
  };
  return {
    id: config.id ?? 'ichimoku',
    // Displacement only moves what's drawn, but the key covers it too: a
    // redraw is all a recompute costs here.
    key: configKey(config),
    compute: ({ candles }) =>
      computeIchimoku(candles, config.tenkanPeriod, config.kijunPeriod, config.senkouBPeriod),
    draw: (s) => {
      const layers: SceneLayer[] = [];
      if (config.cloudVisible ?? true) {
        layers.push({
          id: 'cloud',
          slot: 'underCandles',
          futureBars: displacement,
          primitives: [
            {
              type: 'cloud',
              a: s.senkouA,
              b: s.senkouB,
              aboveColor: config.bullishCloudColor ?? GREEN,
              belowColor: config.bearishCloudColor ?? RED,
              opacity: clamp01(config.cloudOpacity ?? 0.15),
              shift: displacement,
            },
          ],
        });
      }
      // Span B under span A where the edges touch, then the unshifted lines,
      // then Chikou on top.
      const lines: ScenePrimitive[] = [];
      const line = (
        values: Float64Array,
        visible: boolean | undefined,
        color: VroomColor,
        width: number | undefined,
        shift: number,
      ) => {
        if (visible ?? true) lines.push({ type: 'line', values, color, width: width ?? 1, shift });
      };
      line(s.senkouB, config.senkouBVisible, colors.senkouB, config.senkouBWidth, displacement);
      line(s.senkouA, config.senkouAVisible, colors.senkouA, config.senkouAWidth, displacement);
      line(s.kijun, config.kijunVisible, colors.kijun, config.kijunWidth, 0);
      line(s.tenkan, config.tenkanVisible, colors.tenkan, config.tenkanWidth, 0);
      line(s.chikou, config.chikouVisible, colors.chikou, config.chikouWidth, -displacement);
      layers.push({ id: 'lines', futureBars: displacement, primitives: lines });
      return layers;
    },
    readout: (s, i) => [
      { label: 'Tenkan', value: valueAt(s.tenkan, i), color: colors.tenkan },
      { label: 'Kijun', value: valueAt(s.kijun, i), color: colors.kijun },
      // The spans plotted at this candle were computed `displacement` bars back.
      { label: 'Senkou A', value: valueAt(s.senkouA, i - displacement), color: colors.senkouA },
      { label: 'Senkou B', value: valueAt(s.senkouB, i - displacement), color: colors.senkouB },
      { label: 'Chikou', value: valueAt(s.chikou, i + displacement), color: colors.chikou },
    ],
  };
}
