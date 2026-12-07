import type { CrosshairEvent, IndicatorReadout, VroomIndicator } from '@vroomchart/types';

import {
  binTotalNotional,
  buildLiquidationHeatmapState,
  findColumnAtTime,
  type LiquidationHeatmapState,
} from './compute';
import type { LiquidationHeatmapConfig } from './config';
import {
  createLiquidationHeatmapHoverHandlerFromState,
  lookupLiquidationHeatmapCell,
} from './hover';
import type {
  LiquidationHeatmapData,
  LiquidationHeatmapHoverCell,
  LiquidationHeatmapHoverEvent,
} from './types';

// Reusable scratch buffer for hashing IEEE-754 numbers into two 32-bit halves.
const f64Buf = new ArrayBuffer(8);
const f64View = new Float64Array(f64Buf);
const u32View = new Uint32Array(f64Buf);

function fnvMixU32(hash: number, value: number): number {
  let h = hash ^ (value & 0xff);
  h = Math.imul(h, 0x01000193);
  h ^= (value >>> 8) & 0xff;
  h = Math.imul(h, 0x01000193);
  h ^= (value >>> 16) & 0xff;
  h = Math.imul(h, 0x01000193);
  h ^= (value >>> 24) & 0xff;
  return Math.imul(h, 0x01000193);
}

function fnvMixNumber(hash: number, value: number | undefined): number {
  f64View[0] = value != null && Number.isFinite(value) ? value : -1;
  let h = fnvMixU32(hash, u32View[0]);
  h = fnvMixU32(h, u32View[1]);
  return h;
}

/**
 * Hash all column timestamps, mark prices, bin values, and config so value-only
 * updates in any column invalidate the indicator host cache immediately.
 */
function deriveDataKey(data: LiquidationHeatmapData, config: LiquidationHeatmapConfig): string {
  if (config.key != null) return config.key;
  let h = 0x811c9dc5;
  h = fnvMixNumber(h, data.priceStep);
  h = fnvMixNumber(h, data.columnStepMs);
  h = fnvMixU32(h, data.columns.length);
  for (const col of data.columns) {
    h = fnvMixNumber(h, col.timeMs);
    h = fnvMixNumber(h, col.markPrice);
    h = fnvMixU32(h, col.bins.length);
    for (const bin of col.bins) {
      h = fnvMixNumber(h, bin.price);
      h = fnvMixNumber(h, bin.longNotional);
      h = fnvMixNumber(h, bin.shortNotional);
      h = fnvMixNumber(h, bin.longCount);
      h = fnvMixNumber(h, bin.shortCount);
    }
  }
  const { key: _ignored, ...restConfig } = config;
  return `${(h >>> 0).toString(36)}:${JSON.stringify(restConfig)}`;
}

/**
 * Paired liquidation heatmap indicator and hover helpers sharing one config
 * and the exact `LiquidationHeatmapState` computed by the chart.
 */
export type LiquidationHeatmapController = {
  /** Indicator instance to pass in `<VroomChart indicators={[...]} />`. */
  indicator: VroomIndicator<LiquidationHeatmapState>;
  /** Look up the visible cell at `(timeMs, price)` against the active state. */
  lookup: (timeMs: number, price: number) => LiquidationHeatmapHoverCell | null;
  /** Build an `onCrosshair` handler backed by the indicator's computed state. */
  onCrosshair: (
    onHover: (event: LiquidationHeatmapHoverEvent) => void,
  ) => (event: CrosshairEvent) => void;
};

/**
 * Create a liquidation heatmap indicator paired with hover lookup and
 * `onCrosshair` handling backed by one shared config and computed state.
 */
export function createLiquidationHeatmap(
  data: LiquidationHeatmapData,
  config: LiquidationHeatmapConfig = {},
): LiquidationHeatmapController {
  let latestState: LiquidationHeatmapState | null = null;
  const getState = (): LiquidationHeatmapState => {
    if (!latestState) {
      latestState = buildLiquidationHeatmapState(data, config);
    }
    return latestState;
  };

  const indicator: VroomIndicator<LiquidationHeatmapState> = {
    id: config.id ?? 'liquidation-heatmap',
    key: deriveDataKey(data, config),
    compute({ candles, stepMs }) {
      const newestEnd =
        candles.length > 0 && stepMs > 0
          ? candles[candles.length - 1].timeMs + stepMs
          : undefined;
      const candleTimesMs = candles.map((c) => c.timeMs);
      const state = buildLiquidationHeatmapState(data, config, stepMs, newestEnd, candleTimesMs);
      latestState = state;
      return state;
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
      const candleTimeMs = state.candleTimesMs?.[index];
      const col = candleTimeMs != null ? findColumnAtTime(state, candleTimeMs) : null;
      if (!col || col.sortedBins.length === 0) return [];
      let peak = 0;
      for (const bin of col.sortedBins) {
        const total = binTotalNotional(bin);
        if (total > peak) peak = total;
      }
      return [{ label: 'Liq Peak', value: peak > 0 ? peak : null }];
    },
  };

  return {
    indicator,
    lookup: (timeMs, price) => lookupLiquidationHeatmapCell(getState(), timeMs, price),
    onCrosshair: (onHover) => createLiquidationHeatmapHoverHandlerFromState(getState, onHover),
  };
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
  return createLiquidationHeatmap(data, config).indicator;
}
