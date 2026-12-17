// Zod schemas for every tool's arguments. They cover the settings an agent
// plausibly needs (periods, levels, sources, colors) rather than every styling
// knob, and reject out-of-range values instead of clamping, so a model gets a
// readable error it can correct.

import { z } from 'zod';
import type {
  ATRConfig,
  BollingerBandsConfig,
  IchimokuConfig,
  MACDConfig,
  MovingAverageConfig,
  RSIConfig,
  VWAPConfig,
} from '@vroomchart/core-indicators';
import type { FairValueGapsConfig } from '@vroomchart/fair-value-gaps';
import type { PriceLine, VolumeConfig } from '@vroomchart/types';

const color = z
  .string()
  .regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/)
  .describe('Hex color. Use 6 digits (#rrggbb); 8 digits are read as #aarrggbb, alpha first.');
const period = (min: number) => z.number().int().min(min).max(1000);
const width = z.number().min(0.5).max(10).describe('Stroke width in px.');
const unit = z.number().min(0).max(1);
const maSource = z.enum(['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4']);
const maKind = z.enum(['sma', 'ema']);
const enabled = z
  .boolean()
  .describe('Show or hide the indicator. Defaults to true whenever you pass the indicator.');

// Each indicator's settings, shared by the set_indicators argument (which adds
// `enabled`) and the spec stored in ChartState (which adds `type`).
const rsiShape = {
  period: period(2).optional().describe('Lookback in candles. Default 14.'),
  upperBand: z.number().min(0).max(100).optional().describe('Overbought level. Default 70.'),
  lowerBand: z.number().min(0).max(100).optional().describe('Oversold level. Default 30.'),
  maPeriod: period(1).optional().describe('Length of the moving-average trendline over RSI. Default 14.'),
  maType: maKind.optional(),
  maVisible: z.boolean().optional().describe('Draw the trendline. Default true.'),
  bandsVisible: z.boolean().optional().describe('Draw the overbought/oversold rules. Default true.'),
  extremeFill: z.boolean().optional().describe('Shade where RSI is past a band. Default true.'),
  lineColor: color.optional(),
  maColor: color.optional(),
  bandColor: color.optional(),
};

const macdShape = {
  fast: period(1).optional().describe('Fast MA length. Default 12.'),
  slow: period(2).optional().describe('Slow MA length, greater than fast. Default 26.'),
  signal: period(1).optional().describe('Signal line length. Default 9.'),
  source: maSource.optional(),
  maType: maKind.optional().describe("Averaging for the fast/slow legs. Default 'ema'."),
  signalMaType: maKind.optional(),
  histogramVisible: z.boolean().optional(),
  lineColor: color.optional(),
  signalColor: color.optional(),
};

const atrShape = {
  period: period(1).optional().describe('Lookback in candles. Default 14.'),
  smoothing: z.enum(['rma', 'sma', 'ema']).optional().describe("Default 'rma' (Wilder)."),
  lineColor: color.optional(),
};

const vwapShape = {
  resetMinutes: z
    .number()
    .int()
    .min(0)
    .max(1439)
    .optional()
    .describe('Session reset, minutes after UTC midnight. Default 0.'),
  color: color.optional(),
  width: width.optional(),
};

const bollingerShape = {
  period: period(1).optional().describe('Lookback in candles. Default 20.'),
  stdDev: z.number().min(0.1).max(10).optional().describe('Band width in standard deviations. Default 2.'),
  source: maSource.optional(),
  maType: maKind.optional(),
  fillVisible: z.boolean().optional(),
  fillOpacity: unit.optional(),
};

const ichimokuShape = {
  tenkanPeriod: period(1).optional().describe('Default 9.'),
  kijunPeriod: period(1).optional().describe('Default 26.'),
  senkouBPeriod: period(1).optional().describe('Default 52.'),
  displacement: z.number().int().min(0).max(500).optional().describe('Default 26.'),
  cloudVisible: z.boolean().optional(),
};

const fairValueGapsShape = {
  maxBarsBack: z.number().int().min(0).max(5000).optional().describe('Default 300.'),
  fillType: z.enum(['close', 'wick']).optional(),
  deleteAfterFill: z.boolean().optional(),
  extendBoxes: z.boolean().optional(),
  boxLength: period(1).optional(),
  showLabels: z.boolean().optional(),
  showInverse: z.boolean().optional().describe('Keep filled gaps as inverse zones.'),
};

const movingAverageShape = {
  id: z
    .string()
    .min(1)
    .max(64)
    .optional()
    .describe('Stable id. Reusing an id replaces that line. Default `<maType>-<period>`.'),
  maType: maKind,
  period: period(1),
  source: maSource.optional(),
  color: color.optional(),
  width: width.optional(),
};

export const rsiSchema = z.strictObject({ enabled: enabled.optional(), ...rsiShape });
export const macdSchema = z.strictObject({ enabled: enabled.optional(), ...macdShape });
export const atrSchema = z.strictObject({ enabled: enabled.optional(), ...atrShape });
export const vwapSchema = z.strictObject({ enabled: enabled.optional(), ...vwapShape });
export const bollingerSchema = z.strictObject({ enabled: enabled.optional(), ...bollingerShape });
export const ichimokuSchema = z.strictObject({ enabled: enabled.optional(), ...ichimokuShape });
export const fairValueGapsSchema = z.strictObject({ enabled: enabled.optional(), ...fairValueGapsShape });

const rsiSpec = z.strictObject({ type: z.literal('rsi'), ...rsiShape });
const macdSpec = z.strictObject({ type: z.literal('macd'), ...macdShape });
const atrSpec = z.strictObject({ type: z.literal('atr'), ...atrShape });
const vwapSpec = z.strictObject({ type: z.literal('vwap'), ...vwapShape });
const bollingerSpec = z.strictObject({ type: z.literal('bollingerBands'), ...bollingerShape });
const ichimokuSpec = z.strictObject({ type: z.literal('ichimoku'), ...ichimokuShape });
const fairValueGapsSpec = z.strictObject({ type: z.literal('fairValueGaps'), ...fairValueGapsShape });
const movingAverageSpec = z.strictObject({
  type: z.literal('movingAverage'),
  ...movingAverageShape,
  id: z.string().min(1).max(64),
});

/** One indicator in {@link ChartState}: a `type` from the indicator packages plus its config. */
export const indicatorSpecSchema = z.discriminatedUnion('type', [
  rsiSpec,
  macdSpec,
  atrSpec,
  vwapSpec,
  bollingerSpec,
  ichimokuSpec,
  fairValueGapsSpec,
  movingAverageSpec,
]);

/**
 * One indicator as JSON, e.g. `{ type: 'rsi', period: 14 }` or
 * `{ type: 'movingAverage', id: 'ema-200', maType: 'ema', period: 200 }`. The
 * same shape `fromSpec` in `@vroomchart/core-indicators` and
 * `@vroomchart/fair-value-gaps` turns into a plugin.
 */
export type IndicatorSpec = z.infer<typeof indicatorSpecSchema>;

export const volumeSchema = z.strictObject({
  enabled: z.boolean().optional().describe('Volume bars are on by default; pass false to hide them.'),
  opacity: unit.optional(),
  height: unit.optional().describe('Tallest bar as a fraction of the price pane. Default 0.2.'),
});

export const setIndicatorsSchema = z.strictObject({
  rsi: rsiSchema.optional().describe('Relative Strength Index, in its own pane.'),
  macd: macdSchema.optional().describe('MACD, in its own pane.'),
  atr: atrSchema.optional().describe('Average True Range, in its own pane.'),
  vwap: vwapSchema.optional().describe('Session VWAP line on the price pane.'),
  bollingerBands: bollingerSchema.optional(),
  ichimoku: ichimokuSchema.optional(),
  fairValueGaps: fairValueGapsSchema.optional(),
  volume: volumeSchema.optional(),
});

export const movingAverageSchema = z.strictObject(movingAverageShape);

export const removeByIdSchema = z.strictObject({ id: z.string().min(1) });

export const anchorSchema = z
  .strictObject({
    price: z.number(),
    timeMs: z.number().int().optional().describe('Anchor time, Unix epoch ms.'),
    barsAgo: z
      .number()
      .int()
      .optional()
      .describe('Anchor on the candle this many bars before the latest (0 = latest). Negative values reach into the future.'),
  })
  .refine((a) => (a.timeMs == null) !== (a.barsAgo == null), {
    message: 'Give exactly one of timeMs or barsAgo.',
  })
  .describe('A point in data space: a price plus a time (timeMs or barsAgo).');

const drawingStyle = {
  color: color.optional(),
  width: width.optional(),
  fill: color.optional().describe('Box interior fill. Use an alpha so candles show through, e.g. #332962ff.'),
  label: z.string().max(80).optional().describe('Name for the drawing, e.g. "Resistance". Not drawn on the chart.'),
};

export const addDrawingSchema = z.strictObject({
  type: z
    .enum(['line', 'box', 'path'])
    .describe('line: two-point trendline. box: rectangle between two opposite corners (good for zones). path: polyline ending in an arrow.'),
  points: z.array(anchorSchema).min(2).max(64).describe('line and box take exactly 2 points; path takes 2 to 64.'),
  ...drawingStyle,
});

export const updateDrawingSchema = z.strictObject({
  id: z.string().min(1),
  points: z.array(anchorSchema).min(2).max(64).optional(),
  ...drawingStyle,
});

export const removeDrawingsSchema = z.strictObject({
  ids: z.array(z.string().min(1)).optional(),
  allAgentDrawings: z.boolean().optional().describe('Remove every drawing you created.'),
});

export const addPriceLevelSchema = z.strictObject({
  id: z.string().min(1).max(64).optional().describe('Stable id. Reusing an id moves that level.'),
  price: z.number(),
  text: z.string().max(60).optional().describe('Label drawn on the line, e.g. "Resistance".'),
  color: color.optional(),
  lineStyle: z.enum(['solid', 'dotted', 'dashed']).optional(),
});

export const removePriceLevelsSchema = z.strictObject({
  ids: z.array(z.string().min(1)).optional(),
  all: z.boolean().optional().describe('Remove every level you placed.'),
});

export const setViewportSchema = z
  .strictObject({
    startMs: z.number().int().optional(),
    endMs: z.number().int().optional(),
    lastBars: z.number().int().min(2).max(5000).optional().describe('Frame the most recent N candles.'),
  })
  .refine((v) => (v.lastBars != null) !== (v.startMs != null || v.endMs != null), {
    message: 'Give either lastBars, or both startMs and endMs.',
  });

export const setChartDisplaySchema = z.strictObject({
  chartType: z.enum(['candles', 'line']).optional(),
  priceScaleMode: z.enum(['linear', 'log', 'percent']).optional(),
});

export const getMarketContextSchema = z.strictObject({
  strength: z
    .number()
    .int()
    .min(1)
    .max(20)
    .optional()
    .describe('Bars on each side a swing must dominate. Higher finds fewer, more major levels. Default 3.'),
  maxLevels: z.number().int().min(1).max(20).optional().describe('Default 6.'),
});

export const emptySchema = z.strictObject({});

// Compile-time drift guard: each config schema must produce a value the
// indicator's own config type accepts, using only keys that type declares. A
// renamed or retyped field in an indicator package fails here.
type Extends<T extends U & Record<Exclude<keyof T, keyof U>, never>, U> = T;
type Config<S extends z.ZodType> = Omit<z.infer<S>, 'type'>;
export type SchemaTypeChecks = [
  Extends<Config<typeof rsiSpec>, RSIConfig>,
  Extends<Config<typeof macdSpec>, MACDConfig>,
  Extends<Config<typeof atrSpec>, ATRConfig>,
  Extends<Config<typeof vwapSpec>, VWAPConfig>,
  Extends<Config<typeof bollingerSpec>, BollingerBandsConfig>,
  Extends<Config<typeof ichimokuSpec>, IchimokuConfig>,
  Extends<Config<typeof fairValueGapsSpec>, FairValueGapsConfig>,
  Extends<Config<typeof movingAverageSpec>, MovingAverageConfig>,
  Extends<z.infer<typeof volumeSchema>, VolumeConfig>,
  Extends<Omit<z.infer<typeof addPriceLevelSchema>, 'id'> & { id: string }, PriceLine>,
];
