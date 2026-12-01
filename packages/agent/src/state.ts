import type { Candle, Drawing, VisibleRange, VroomChartCoreProps } from '@vroomchart/types';

import type { IndicatorSpec } from './schemas';

/**
 * The part of a chart an agent can change, as plain JSON: indicators, display
 * mode, the visible window, the agent's own price levels, and the drawings.
 * `useAgentChart` turns it into `<VroomChart>` props; outside React, build the
 * `indicators` prop from the specs with each indicator package's `fromSpec`.
 *
 * Candles, callbacks, and theme stay with the host. `priceLines` holds only the
 * levels the agent placed; merge in your own lines (orders, alerts) when you
 * render, so the agent can never move or remove them.
 */
export type ChartState = Pick<
  VroomChartCoreProps,
  'chartType' | 'priceScaleMode' | 'visibleRange' | 'volume' | 'priceLines' | 'drawings'
> & {
  /**
   * The indicators on the chart, in draw order, each a `type` plus its config —
   * e.g. `{ type: 'rsi', period: 14 }`. Sub-panes stack in this order.
   */
  indicators?: IndicatorSpec[];
};

/** What a tool reads besides the state: the data on screen. */
export type ToolContext = {
  /** The candles the chart is showing, ascending by time. */
  candles: Candle[];
  /**
   * The window the user is looking at, from `onViewportChange`. Optional —
   * without it, tools that care assume the most recent bars.
   */
  viewport?: VisibleRange | null;
};

/** `meta.source` stamped on every drawing an agent creates. */
export const AGENT_SOURCE = 'agent';

/** Whether a drawing was placed by an agent (as opposed to the user). */
export function isAgentDrawing(d: Drawing): boolean {
  return d.meta?.source === AGENT_SOURCE;
}
