import type { ScenePrimitive, VroomIndicator } from '@vroomchart/types';

import { computeRSI, smoothSeries } from './compute';
import type { RSIConfig } from './config';
import { configKey, valueAt } from './util';

const LINE = '#8957e5';
const MA_LINE = '#d29922';
const BAND = '#30363d';

export type RSIState = {
  rsi: Float64Array;
  /** The trendline, or null while it's hidden. */
  ma: Float64Array | null;
};

const clampBand = (v: number) => Math.min(100, Math.max(0, v));

/** Wilder's RSI in its own pane, 0..100. */
export function rsi(config: RSIConfig = {}): VroomIndicator<RSIState> {
  const period = Math.max(2, config.period ?? 14);
  const upper = clampBand(config.upperBand ?? 70);
  const lower = clampBand(config.lowerBand ?? 30);
  const maPeriod = Math.max(1, config.maPeriod ?? 14);
  const maVisible = config.maVisible ?? true;
  const lineColor = config.lineColor ?? LINE;
  const maColor = config.maColor ?? MA_LINE;

  return {
    id: config.id ?? 'rsi',
    key: configKey(config),
    panes: [
      {
        id: 'rsi',
        scale: { mode: 'fixed', min: 0, max: 100 },
        caption: `RSI ${period}`,
        decimals: 2,
      },
    ],
    compute: ({ candles }) => {
      const values = computeRSI(candles, period);
      return {
        rsi: values,
        ma: maVisible ? smoothSeries(values, config.maType ?? 'sma', maPeriod) : null,
      };
    },
    draw: (state, { theme }) => {
      const primitives: ScenePrimitive[] = [];
      if (config.extremeFill ?? true) {
        // Pinned to the end of the scale, a band has nothing to ramp through.
        if (upper !== 100) {
          primitives.push({
            type: 'thresholdFill',
            values: state.rsi,
            from: upper,
            to: 100,
            color: theme.accentBull,
          });
        }
        if (lower !== 0) {
          primitives.push({
            type: 'thresholdFill',
            values: state.rsi,
            from: lower,
            to: 0,
            color: theme.accentBear,
          });
        }
      }
      if (config.bandsVisible ?? true) {
        const color = config.bandColor ?? BAND;
        for (const level of [upper, lower]) {
          primitives.push({
            type: 'hline',
            value: level,
            color,
            style: 'dashed',
            label: level.toFixed(0),
          });
        }
      }
      if (config.lineVisible ?? true) {
        primitives.push({
          type: 'line',
          values: state.rsi,
          color: lineColor,
          width: config.lineWidth ?? 1.5,
        });
      }
      if (state.ma) {
        primitives.push({
          type: 'line',
          values: state.ma,
          color: maColor,
          width: config.maWidth ?? 1.5,
        });
      }
      return [{ id: 'rsi', pane: 'rsi', primitives }];
    },
    readout: (state, i) => {
      const out = [{ label: 'RSI', value: valueAt(state.rsi, i), color: lineColor }];
      if (state.ma) out.push({ label: 'MA', value: valueAt(state.ma, i), color: maColor });
      return out;
    },
  };
}
