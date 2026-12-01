import type { ScenePrimitive, VroomIndicator } from '@vroomchart/types';

import type { MACDSeries } from './compute';
import { computeMACD, macdPeriods } from './compute';
import type { MACDConfig } from './config';
import { configKey, valueAt } from './util';

const LINE = '#2962ff';
const SIGNAL = '#ff6d00';
const ZERO = '#484f58';

/** MACD, its signal line and histogram in their own pane, centered on zero. */
export function macd(config: MACDConfig = {}): VroomIndicator<MACDSeries> {
  const { fast, slow, signal } = macdPeriods(config);
  const lineColor = config.lineColor ?? LINE;
  const signalColor = config.signalColor ?? SIGNAL;

  return {
    id: config.id ?? 'macd',
    key: configKey(config),
    panes: [{ id: 'macd', scale: { mode: 'symmetric' }, caption: `MACD ${fast} ${slow} ${signal}` }],
    compute: ({ candles }) => computeMACD(candles, config),
    draw: (state, { theme }) => {
      const primitives: ScenePrimitive[] = [
        // The "0" axis label stays when the line itself is hidden.
        {
          type: 'hline',
          value: 0,
          color: (config.zeroLineVisible ?? true) ? (config.zeroLineColor ?? ZERO) : 0,
          label: '0',
        },
      ];
      if (config.histogramVisible ?? true) {
        primitives.push({
          type: 'histogram',
          values: state.histogram,
          upColor: config.histogramUpColor ?? theme.accentBull,
          downColor: config.histogramDownColor ?? theme.accentBear,
          upFadingColor: config.histogramUpFadingColor,
          downFadingColor: config.histogramDownFadingColor,
        });
      }
      if (config.signalVisible ?? true) {
        primitives.push({
          type: 'line',
          values: state.signal,
          color: signalColor,
          width: config.signalWidth ?? 1.5,
        });
      }
      if (config.lineVisible ?? true) {
        primitives.push({
          type: 'line',
          values: state.macd,
          color: lineColor,
          width: config.lineWidth ?? 1.5,
        });
      }
      return [{ id: 'macd', pane: 'macd', primitives }];
    },
    readout: (state, i) => [
      { label: 'MACD', value: valueAt(state.macd, i), color: lineColor },
      { label: 'Signal', value: valueAt(state.signal, i), color: signalColor },
      { label: 'Histogram', value: valueAt(state.histogram, i) },
    ],
  };
}
