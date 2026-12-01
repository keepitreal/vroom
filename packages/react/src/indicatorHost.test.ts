import { describe, expect, it, vi } from 'vitest';
import type { Candle, LayerTarget, LayerWire, PaneWire, VroomIndicator } from '@vroomchart/types';

import { IndicatorHost, indicatorTheme } from './indicatorHost';

const candles = (n: number, from = 0): Candle[] =>
  Array.from({ length: n }, (_, i) => ({
    timeMs: (from + i) * 60_000,
    open: 1,
    high: 2,
    low: 0,
    close: 1 + i,
    volume: 1,
  }));

function target() {
  const layers = new Map<string, LayerWire>();
  let panes: PaneWire[] = [];
  const t: LayerTarget = {
    setPanes: vi.fn((p: PaneWire[]) => {
      panes = p;
    }),
    setLayer: vi.fn((l: LayerWire) => {
      layers.set(l.id, l);
    }),
    removeLayer: vi.fn((id: string) => {
      layers.delete(id);
    }),
    clearLayers: vi.fn(() => layers.clear()),
  };
  return { t, layers, panes: () => panes };
}

const closes: VroomIndicator<number[]> = {
  id: 'closes',
  panes: [{ id: 'main', scale: { mode: 'fixed', min: 0, max: 100 }, decimals: 2 }],
  compute: ({ candles }) => candles.map((c) => c.close),
  draw: (state, { theme }) => [
    {
      id: 'line',
      pane: 'main',
      primitives: [
        { type: 'line', values: state, color: theme.lineColor },
        { type: 'hline', value: 70, color: '#ff0000', style: 'dashed', label: '70' },
        { type: 'thresholdFill', values: state, from: 70, to: 100, color: '#ff0000' },
      ],
    },
  ],
  readout: (state, i) => [{ label: 'C', value: state[i] }],
};

describe('IndicatorHost', () => {
  it('namespaces panes and layers and maps primitives to the wire format', () => {
    const { t, layers, panes } = target();
    const host = new IndicatorHost();
    host.sync(t, [closes], candles(3), indicatorTheme(undefined));

    expect(panes()).toEqual([
      {
        id: 'closes:main',
        scaleMode: 0,
        min: 0,
        max: 100,
        pad: 0,
        decimals: 2,
        caption: '',
        peakLabel: false,
      },
    ]);
    const layer = layers.get('closes:line')!;
    expect(layer.pane).toBe('closes:main');
    expect(layer.slot).toBe(1);
    const [line, hline, fill] = layer.primitives;
    expect(line.kind).toBe(0);
    expect(Array.from(line.values!)).toEqual([1, 2, 3]);
    expect(line.color).toBe(0xff8957e5);
    expect(hline).toMatchObject({ kind: 5, level: 70, lineStyle: 2, flags: 1, text: '70' });
    expect(fill).toMatchObject({ kind: 4, level: 70, level2: 100, flags: 2, opacity: 0.7 });
  });

  it('skips recompute until the candles or key change', () => {
    const { t } = target();
    const host = new IndicatorHost();
    const compute = vi.fn(closes.compute);
    const ind = { ...closes, compute };
    const data = candles(3);
    const theme = indicatorTheme(undefined);
    host.sync(t, [ind], data, theme);
    host.sync(t, [{ ...ind }], data, theme);
    expect(compute).toHaveBeenCalledTimes(2);

    const keyed = { ...ind, key: 'a' };
    host.sync(t, [keyed], data, theme);
    host.sync(t, [{ ...keyed }], data, theme);
    expect(compute).toHaveBeenCalledTimes(3);
    expect(t.setPanes).toHaveBeenCalledTimes(1);
  });

  it('uses update for a live tick', () => {
    const { t } = target();
    const host = new IndicatorHost();
    const update = vi.fn((_prev: number[], ctx: { candles: readonly Candle[] }) =>
      ctx.candles.map((c) => c.close),
    );
    const ind = { ...closes, key: 'k', update };
    const theme = indicatorTheme(undefined);
    host.sync(t, [ind], candles(3), theme);
    host.sync(t, [ind], candles(4), theme);
    expect(update).toHaveBeenCalledTimes(1);
    host.sync(t, [ind], candles(4, 10), theme);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('recomputes a different series over the same window', () => {
    const { t } = target();
    const host = new IndicatorHost();
    const compute = vi.fn(closes.compute);
    const update = vi.fn(closes.compute);
    const ind = { ...closes, key: 'k', compute, update: (_: number[], ctx: Parameters<typeof compute>[0]) => update(ctx) };
    const theme = indicatorTheme(undefined);
    host.sync(t, [ind], candles(4), theme);
    const other = candles(4).map((c) => ({ ...c, close: c.close * 50 }));
    host.sync(t, [ind], other, theme);
    expect(update).not.toHaveBeenCalled();
    expect(compute).toHaveBeenCalledTimes(2);
  });

  it('redraws a theme change without recomputing', () => {
    const { t } = target();
    const host = new IndicatorHost();
    const compute = vi.fn(closes.compute);
    const update = vi.fn((prev: number[]) => prev);
    const draw = vi.fn(closes.draw);
    const ind = { ...closes, key: 'k', compute, update, draw };
    const data = candles(4);
    host.sync(t, [ind], data, indicatorTheme(undefined));
    host.sync(t, [ind], data, indicatorTheme({ lineColor: '#ff0000' }));
    expect(compute).toHaveBeenCalledTimes(1);
    expect(update).not.toHaveBeenCalled();
    expect(draw).toHaveBeenCalledTimes(2);
  });

  it('removes the layers of a dropped indicator', () => {
    const { t, layers, panes } = target();
    const host = new IndicatorHost();
    const theme = indicatorTheme(undefined);
    host.sync(t, [closes], candles(3), theme);
    host.sync(t, [], candles(3), theme);
    expect(layers.size).toBe(0);
    expect(panes()).toEqual([]);
  });

  it('answers the crosshair', () => {
    const { t } = target();
    const host = new IndicatorHost();
    const data = candles(3);
    host.sync(t, [closes], data, indicatorTheme(undefined));
    expect(host.paneAt(0)).toEqual({ indicatorId: 'closes', paneId: 'main' });
    expect(host.paneAt(1)).toBeNull();
    expect(host.indexOf(data[2].timeMs)).toBe(2);
    expect(host.indexOf(1)).toBe(-1);
    expect(host.readouts(1)).toEqual([{ indicatorId: 'closes', values: [{ label: 'C', value: 2 }] }]);
  });
});
