import type { IndicatorReadout, VroomIndicator } from '@vroomchart/types';

import {
  binTotalNotional,
  buildLiquidationHeatmapState,
  type LiquidationHeatmapState,
} from './compute';
import type { LiquidationHeatmapConfig } from './config';
import type { LiquidationHeatmapData } from './types';

function deriveDataKey(data: LiquidationHeatmapData, config: LiquidationHeatmapConfig): string {
  if (config.key != null) return config.key;
  const cols = data.columns;
  const first = cols[0];
  const last = cols[cols.length - 1];
  const lastBins = last?.bins.length ?? 0;
  const { key: _ignored, ...restConfig } = config;
  return JSON.stringify([
    data.priceStep,
    data.columnStepMs ?? 0,
    cols.length,
    first?.timeMs ?? 0,
    last?.timeMs ?? 0,
    lastBins,
    restConfig,
  ]);
}

/**
 * 2D Liquidation Heatmap plugin for vroom charts.
 *
 * Renders time × price liquidation intensity bands behind the candles using
 * vroom's retained `rect` scene primitives, coalescing horizontally adjacent
 * cells of the same intensity tier for smooth 60+ FPS pan and zoom.
 */
export function liquidationHeatmap(
  data: LiquidationHeatmapData,
  config: LiquidationHeatmapConfig = {},
): VroomIndicator<LiquidationHeatmapState> {
  return {
    id: config.id ?? 'liquidation-heatmap',
    key: deriveDataKey(data, config),
    compute({ candles, stepMs }) {
      const newestEnd =
        candles.length > 0 && stepMs > 0
          ? candles[candles.length - 1].timeMs + stepMs
          : undefined;
      return buildLiquidationHeatmapState(data, config, stepMs, newestEnd);
    },
    draw(state) {
      return [
        {
          id: 'cells',
          slot: 'underCandles',
          primitives: state.rects,
        },
      ];
    },
    readout(state, index): IndicatorReadout[] {
      const col = state.columns[index];
      if (!col || col.sortedBins.length === 0) return [];
      let peak = 0;
      for (const bin of col.sortedBins) {
        const total = binTotalNotional(bin);
        if (total > peak) peak = total;
      }
      return [{ label: 'Liq Peak', value: peak > 0 ? peak : null }];
    },
  };
}
