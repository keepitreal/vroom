import type { VroomIndicator } from '@vroomchart/types';

import { computeATR } from './compute';
import type { ATRConfig } from './config';
import { configKey, valueAt } from './util';

const LINE = '#26a69a';

/** Average True Range in its own pane, from 0 at the bottom edge. */
export function atr(config: ATRConfig = {}): VroomIndicator<Float64Array> {
  const period = Math.max(1, config.period ?? 14);
  const color = config.lineColor ?? LINE;

  return {
    id: config.id ?? 'atr',
    key: configKey(config),
    panes: [{ id: 'atr', scale: { mode: 'baseline' }, caption: `ATR ${period}`, peakLabel: true }],
    compute: ({ candles }) => computeATR(candles, period, config.smoothing ?? 'rma'),
    draw: (values) => [
      {
        id: 'atr',
        pane: 'atr',
        primitives: [{ type: 'line', values, color, width: config.lineWidth ?? 1.5 }],
      },
    ],
    readout: (values, i) => [{ label: 'ATR', value: valueAt(values, i), color }],
  };
}
