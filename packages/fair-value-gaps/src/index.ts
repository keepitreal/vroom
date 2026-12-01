// @vroomchart/fair-value-gaps — Fair Value Gaps as a plugin for the chart's
// `indicators` prop:
//
//   <VroomChart candles={candles} indicators={[fairValueGaps({ showInverse: true })]} />

export { fairValueGaps } from './fairValueGaps';
export { fromSpec } from './spec';
export type { FairValueGapsSpec } from './spec';
export { computeFairValueGaps } from './compute';
export type { FairValueGap, FairValueGapScanOptions } from './compute';
export type { FairValueGapsConfig } from './config';
export type { Candle, VroomIndicator } from '@vroomchart/types';
