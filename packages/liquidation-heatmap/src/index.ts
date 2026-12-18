// @vroomchart/liquidation-heatmap — 2D liquidation heatmap overlay and hover
// lookup as a plugin for the chart's `indicators` prop:
//
//   const heatmap = createLiquidationHeatmap(data, { palette: 'viridis' });
//   <VroomChart
//     candles={candles}
//     indicators={[heatmap.indicator]}
//     onCrosshair={heatmap.onCrosshair(setHover)}
//   />

export { createLiquidationHeatmap, liquidationHeatmap } from './liquidationHeatmap';
export type { LiquidationHeatmapController } from './liquidationHeatmap';
export { buildLiquidationHeatmapState, scaleIntensity } from './compute';
export type { LiquidationHeatmapState, PreparedColumn } from './compute';
export {
  createLiquidationHeatmapHoverHandler,
  lookupLiquidationHeatmapCell,
} from './hover';
export type {
  LiquidationHeatmapConfig,
  LiquidationHeatmapIntensityScale,
  LiquidationHeatmapPalette,
} from './config';
export type {
  LiquidationHeatmapBin,
  LiquidationHeatmapColumn,
  LiquidationHeatmapData,
  LiquidationHeatmapHoverCell,
  LiquidationHeatmapHoverEvent,
} from './types';
export type { Candle, CrosshairEvent, PlotRect, VroomIndicator } from '@vroomchart/types';
