// Mirror of packages/react/src/indicatorHost.ts — the platform packages don't
// depend on each other, and @vroomchart/types carries types only.
//
// Runs the `indicators` prop: computes each plugin when its inputs change and
// pushes its scene into the core as layers and sub-panes, translating the
// public scene format into the core's wire format (vroom_chart.h's Layers
// section). Also answers the crosshair: which indicator owns the pane under it,
// and every indicator's readout at its candle.
//
// The core draws a series only while it has one value per candle, so every
// setCandles must be followed by `sync` in the same task, before the next
// frame paints.

import type {
  Candle,
  CrosshairReadout,
  IndicatorContext,
  IndicatorTheme,
  LayerTarget,
  LayerWire,
  PaneWire,
  PrimitiveWire,
  ScenePrimitive,
  VroomColor,
  VroomIndicator,
  VroomTheme,
} from '@vroomchart/types';
import { parseColor } from './theme';

import { inferStepMs } from './dataTransitions';

// Mirror the enums in packages/core/include/vroom/vroom_chart.h.
const SCALE = { fixed: 0, symmetric: 1, baseline: 2 } as const;
const KIND = {
  line: 0,
  histogram: 1,
  fillBetween: 2,
  cloud: 3,
  thresholdFill: 4,
  hline: 5,
  rect: 6,
  text: 7,
} as const;
const FLAG_AXIS_LABEL = 1 << 0;
const FLAG_ABOVE = 1 << 1;
const SLOT = { underCandles: 0, overCandles: 1, labels: 2 } as const;
const LINE_STYLE = { solid: 0, dotted: 1, dashed: 2 } as const;

// The core's defaults for the theme colors indicators read (theme.cpp).
const DEFAULT_THEME: IndicatorTheme = {
  background: '#0d1117',
  axisText: '#c9d1d9',
  accentBull: '#26a69a',
  accentBear: '#ef5350',
  lineColor: '#8957e5',
};

/** The theme an indicator sees: the chart's, with the core's defaults filled in. */
export function indicatorTheme(theme: VroomTheme | undefined): IndicatorTheme {
  return {
    background: theme?.background ?? DEFAULT_THEME.background,
    axisText: theme?.axisText ?? DEFAULT_THEME.axisText,
    accentBull: theme?.accentBull ?? DEFAULT_THEME.accentBull,
    accentBear: theme?.accentBear ?? DEFAULT_THEME.accentBear,
    lineColor: theme?.lineColor ?? DEFAULT_THEME.lineColor,
  };
}

const argb = (c: VroomColor | undefined): number => (c == null ? 0 : parseColor(c) ?? 0);

const scaleAlpha = (c: number, f: number): number =>
  ((Math.trunc((c >>> 24) * Math.min(1, Math.max(0, f))) << 24) | (c & 0xffffff)) >>> 0;

function f64(values: ArrayLike<number>): Float64Array {
  return values instanceof Float64Array ? values : Float64Array.from(values);
}

function toWire(p: ScenePrimitive): PrimitiveWire {
  switch (p.type) {
    case 'line':
      return {
        kind: KIND.line,
        values: f64(p.values),
        breaks: p.breaks ? Uint8Array.from(p.breaks, (b) => (b ? 1 : 0)) : undefined,
        shiftSlots: p.shift ?? 0,
        color: argb(p.color),
        width: p.width ?? 1.5,
      };
    case 'histogram':
      return {
        kind: KIND.histogram,
        values: f64(p.values),
        color: argb(p.upColor),
        color2: argb(p.downColor),
        color3: p.upFadingColor != null ? argb(p.upFadingColor) : scaleAlpha(argb(p.upColor), 0.5),
        color4: p.downFadingColor != null ? argb(p.downFadingColor) : scaleAlpha(argb(p.downColor), 0.5),
      };
    case 'fillBetween':
      return {
        kind: KIND.fillBetween,
        values: f64(p.upper),
        values2: f64(p.lower),
        shiftSlots: p.shift ?? 0,
        color: argb(p.color),
        opacity: p.opacity ?? 1,
      };
    case 'cloud':
      return {
        kind: KIND.cloud,
        values: f64(p.a),
        values2: f64(p.b),
        shiftSlots: p.shift ?? 0,
        color: argb(p.aboveColor),
        color2: argb(p.belowColor),
        opacity: p.opacity ?? 1,
      };
    case 'thresholdFill':
      return {
        kind: KIND.thresholdFill,
        values: f64(p.values),
        level: p.from,
        level2: p.to,
        color: argb(p.color),
        opacity: p.opacity ?? 0.7,
        flags: p.to > p.from ? FLAG_ABOVE : 0,
      };
    case 'hline':
      return {
        kind: KIND.hline,
        level: p.value,
        color: argb(p.color),
        width: p.width ?? 1,
        lineStyle: LINE_STYLE[p.style ?? 'solid'],
        flags: p.label != null ? FLAG_AXIS_LABEL : 0,
        text: p.label,
      };
    case 'rect':
      return {
        kind: KIND.rect,
        t0: p.startMs,
        t1: p.endMs,
        y0: p.top,
        y1: p.bottom,
        color: scaleAlpha(argb(p.color), p.opacity ?? 1),
        color2: argb(p.borderColor),
        width: p.borderColor != null ? p.borderWidth ?? 1 : 0,
        lineStyle: LINE_STYLE[p.borderStyle ?? 'solid'],
      };
    case 'text':
      return {
        kind: KIND.text,
        text: p.text,
        y0: p.price,
        t0: p.startMs,
        t1: p.endMs,
        t2: p.outsideMs ?? 0,
        color: argb(p.color),
        fontSize: p.fontSize ?? 0,
      };
  }
}

type Entry = {
  indicator: VroomIndicator<unknown>;
  key: unknown;
  candles: readonly Candle[];
  themeKey: string;
  state: unknown;
  layerIds: string[];
  futureBars: number;
};

const sameBar = (a: Candle, b: Candle) =>
  a.timeMs === b.timeMs &&
  a.open === b.open &&
  a.high === b.high &&
  a.low === b.low &&
  a.close === b.close;

// A live update the indicator's `update` can take instead of a recompute: the
// same series with its last bar revised, or one bar appended. Checking prices
// as well as times on the bars that must not have moved catches a symbol
// switch over the same window.
function isStreamTick(prev: readonly Candle[], next: readonly Candle[]): boolean {
  if (prev.length === 0 || next.length === 0) return false;
  if (!sameBar(prev[0], next[0])) return false;
  const last = prev.length - 1;
  if (next.length === prev.length) {
    return next[last].timeMs === prev[last].timeMs && (last === 0 || sameBar(prev[last - 1], next[last - 1]));
  }
  return next.length === prev.length + 1 && sameBar(prev[last], next[last]);
}

export class IndicatorHost {
  private entries = new Map<string, Entry>();
  private paneOwners: { indicatorId: string; paneId: string }[] = [];
  private panesKey = '';
  private target: LayerTarget | null = null;
  private candles: readonly Candle[] = [];

  /**
   * Brings the core in line with `indicators` over `candles`. Recomputes an
   * indicator only when the candles (by reference), the theme or its `key`
   * changed.
   */
  sync(
    target: LayerTarget,
    indicators: readonly VroomIndicator<unknown>[],
    candles: readonly Candle[],
    theme: IndicatorTheme,
  ): void {
    if (target !== this.target) {
      // A new core holds none of what was pushed to the old one.
      this.entries.clear();
      this.panesKey = '';
      this.target = target;
    }
    const ctx: IndicatorContext = {
      candles,
      stepMs: inferStepMs(candles as Candle[]) ?? 0,
      theme,
    };
    const themeKey = JSON.stringify(theme);
    this.candles = candles;

    const panes: PaneWire[] = [];
    const owners: { indicatorId: string; paneId: string }[] = [];
    const next = new Map<string, Entry>();
    for (const indicator of indicators) {
      if (next.has(indicator.id)) continue;
      for (const pane of indicator.panes ?? []) {
        const s = pane.scale;
        panes.push({
          id: `${indicator.id}:${pane.id}`,
          scaleMode: SCALE[s.mode],
          min: s.mode === 'fixed' ? s.min : 0,
          max: s.mode === 'fixed' ? s.max : 0,
          pad: s.mode === 'fixed' ? 0 : s.pad ?? 0,
          decimals: pane.decimals ?? -1,
          caption: pane.caption ?? '',
          peakLabel: pane.peakLabel === true,
        });
        owners.push({ indicatorId: indicator.id, paneId: pane.id });
      }
      next.set(indicator.id, this.run(target, indicator, ctx, themeKey));
    }

    for (const [id, entry] of this.entries) {
      if (next.has(id)) continue;
      for (const layerId of entry.layerIds) target.removeLayer(layerId);
    }
    this.entries = next;

    const panesKey = JSON.stringify(panes);
    if (panesKey !== this.panesKey) {
      target.setPanes(panes);
      this.panesKey = panesKey;
    }
    this.paneOwners = owners;
  }

  private run(
    target: LayerTarget,
    indicator: VroomIndicator<unknown>,
    ctx: IndicatorContext,
    themeKey: string,
  ): Entry {
    const prev = this.entries.get(indicator.id);
    const key = indicator.key ?? indicator;
    if (
      prev &&
      prev.key === key &&
      prev.candles === ctx.candles &&
      prev.themeKey === themeKey
    ) {
      prev.indicator = indicator;
      return prev;
    }
    let state: unknown;
    if (prev && prev.key === key && prev.candles === ctx.candles) {
      state = prev.state;
    } else if (prev && prev.key === key && indicator.update && isStreamTick(prev.candles, ctx.candles)) {
      state = indicator.update(prev.state, ctx);
    } else {
      state = ctx.candles.length > 0 ? indicator.compute(ctx) : undefined;
    }
    const layerIds: string[] = [];
    let futureBars = 0;
    if (state !== undefined) {
      for (const layer of indicator.draw(state, ctx)) {
        futureBars = Math.max(futureBars, layer.futureBars ?? 0);
        const wire: LayerWire = {
          id: `${indicator.id}:${layer.id}`,
          pane: layer.pane != null ? `${indicator.id}:${layer.pane}` : undefined,
          slot: SLOT[layer.slot ?? 'overCandles'],
          futureSlots: Math.max(0, Math.round(layer.futureBars ?? 0)),
          primitives: layer.primitives.map(toWire),
        };
        target.setLayer(wire);
        layerIds.push(wire.id);
      }
    }
    for (const id of prev?.layerIds ?? []) {
      if (!layerIds.includes(id)) target.removeLayer(id);
    }
    return { indicator, key, candles: ctx.candles, themeKey, state, layerIds, futureBars };
  }

  /** Forget everything pushed, e.g. once the core it went to is gone. */
  reset(): void {
    this.entries.clear();
    this.paneOwners = [];
    this.panesKey = '';
    this.target = null;
    this.candles = [];
  }

  /** The most empty bars any current layer draws into past the newest candle. */
  futureBars(): number {
    let most = 0;
    for (const entry of this.entries.values()) most = Math.max(most, entry.futureBars);
    return most;
  }

  /** Which indicator and pane the core's layer pane `paneIndex` belongs to. */
  paneAt(paneIndex: number): { indicatorId: string; paneId: string } | null {
    return this.paneOwners[paneIndex] ?? null;
  }

  /** Every indicator's readout at candle `index`, in `indicators` order. */
  readouts(index: number): CrosshairReadout[] {
    const out: CrosshairReadout[] = [];
    if (index < 0) return out;
    for (const [indicatorId, entry] of this.entries) {
      if (!entry.indicator.readout || entry.state === undefined) continue;
      if (index >= entry.candles.length) continue;
      out.push({ indicatorId, values: entry.indicator.readout(entry.state, index) });
    }
    return out;
  }

  /** Index of the candle at `timeMs` in the candles last synced, or -1. */
  indexOf(timeMs: number): number {
    const candles = this.candles;
    let lo = 0;
    let hi = candles.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >>> 1;
      const t = candles[mid].timeMs;
      if (t === timeMs) return mid;
      if (t < timeMs) lo = mid + 1;
      else hi = mid - 1;
    }
    return -1;
  }
}
