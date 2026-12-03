// @vroomchart/liquidation-heatmap — 2D liquidation heatmap overlay and hover
// lookup as a plugin for the chart's `indicators` prop:
//
//   <VroomChart
//     candles={candles}
//     indicators={[liquidationHeatmap(data, { palette: 'viridis' })]}
//     onCrosshair={createLiquidationHeatmapHoverHandler(data, setHover)}
//   />

export { liquidationHeatmap } from './liquidationHeatmap';
export { buildLiquidationHeatmapState } from './compute';
export type { LiquidationHeatmapState, PreparedColumn } from './compute';
export {
  createLiquidationHeatmapHoverHandler,
  lookupLiquidationHeatmapCell,
} from './hover';
export type { LiquidationHeatmapConfig, LiquidationHeatmapPalette } from './config';
export type {
  LiquidationHeatmapBin,
  LiquidationHeatmapColumn,
  LiquidationHeatmapData,
  LiquidationHeatmapHoverCell,
  LiquidationHeatmapHoverEvent,
} from './types';
export type { Candle, CrosshairEvent, PlotRect, VroomIndicator } from '@vroomchart/types';
