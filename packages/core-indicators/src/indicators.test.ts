import { describe, expect, it } from 'vitest';
import type { Candle, IndicatorContext, IndicatorTheme } from '@vroomchart/types';

import { atr } from './atr';
import { macd } from './macd';
import { bollingerBands, ema, ichimoku, movingAverage, sma, vwap } from './overlays';
import { rsi } from './rsi';
import { fromSpec } from './spec';
import type { CoreIndicatorSpec } from './spec';

const theme: IndicatorTheme = {
  background: '#000',
  axisText: '#fff',
  accentBull: '#0f0',
  accentBear: '#f00',
  lineColor: '#00f',
};

const candles: Candle[] = Array.from({ length: 60 }, (_, i) => {
  const close = 100 + Math.sin(i / 3) * 5 + i * 0.2;
  return { timeMs: i * 60_000, open: close - 1, high: close + 2, low: close - 2, close, volume: 10 };
});
const ctx: IndicatorContext = { candles, stepMs: 60_000, theme };

describe('rsi', () => {
  it('describes a fixed 0..100 pane with fills, rules and lines', () => {
    const ind = rsi({ period: 14 });
    expect(ind.id).toBe('rsi');
    expect(ind.panes).toEqual([
      { id: 'rsi', scale: { mode: 'fixed', min: 0, max: 100 }, caption: 'RSI 14', decimals: 2 },
    ]);
    const [layer] = ind.draw(ind.compute(ctx), ctx);
    expect(layer.pane).toBe('rsi');
    expect(layer.primitives.map((p) => p.type)).toEqual([
      'thresholdFill',
      'thresholdFill',
      'hline',
      'hline',
      'line',
      'line',
    ]);
    expect(layer.primitives[0]).toMatchObject({ from: 70, to: 100, color: '#0f0' });
    expect(layer.primitives[2]).toMatchObject({ value: 70, label: '70', style: 'dashed' });
  });

  it('drops what the config hides', () => {
    const ind = rsi({ maVisible: false, bandsVisible: false, extremeFill: false });
    const state = ind.compute(ctx);
    expect(state.ma).toBeNull();
    expect(ind.draw(state, ctx)[0].primitives.map((p) => p.type)).toEqual(['line']);
    expect(ind.readout!(state, 59).map((r) => r.label)).toEqual(['RSI']);
  });

  it('clamps the bands to 0..100', () => {
    const ind = rsi({ upperBand: 120, lowerBand: -5 });
    const types = ind.draw(ind.compute(ctx), ctx)[0].primitives.map((p) => p.type);
    expect(types.filter((t) => t === 'thresholdFill')).toEqual([]);
    expect(ind.draw(ind.compute(ctx), ctx)[0].primitives).toContainEqual(
      expect.objectContaining({ type: 'hline', value: 100 }),
    );
  });

  it('keys on its config', () => {
    expect(rsi({ period: 14 }).key).toBe(rsi({ period: 14 }).key);
    expect(rsi({ period: 14 }).key).not.toBe(rsi({ period: 21 }).key);
  });

  it('reads out null in the warmup', () => {
    const ind = rsi();
    expect(ind.readout!(ind.compute(ctx), 0)[0].value).toBeNull();
  });
});

describe('macd', () => {
  it('centers on zero and themes the histogram', () => {
    const ind = macd();
    expect(ind.panes![0]).toMatchObject({ scale: { mode: 'symmetric' }, caption: 'MACD 12 26 9' });
    const [layer] = ind.draw(ind.compute(ctx), ctx);
    expect(layer.primitives.map((p) => p.type)).toEqual(['hline', 'histogram', 'line', 'line']);
    expect(layer.primitives[1]).toMatchObject({ upColor: '#0f0', downColor: '#f00' });
  });

  it('keeps the 0 label when the zero line is hidden', () => {
    const ind = macd({ zeroLineVisible: false });
    expect(ind.draw(ind.compute(ctx), ctx)[0].primitives[0]).toMatchObject({
      type: 'hline',
      color: 0,
      label: '0',
    });
  });
});

describe('atr', () => {
  it('fits from a baseline and labels its peak', () => {
    const ind = atr({ period: 10 });
    expect(ind.panes![0]).toMatchObject({ scale: { mode: 'baseline' }, peakLabel: true, caption: 'ATR 10' });
    const value = ind.readout!(ind.compute(ctx), 59)[0].value;
    expect(value).toBeGreaterThan(0);
  });
});

describe('price-pane overlays', () => {
  it('names moving averages after their settings', () => {
    expect(ema(21).id).toBe('ema-21-close');
    expect(sma(50, { id: 'slow' }).id).toBe('slow');
    expect(movingAverage({ maType: 'sma', period: 5, source: 'hl2' }).id).toBe('sma-5-hl2');
    const ind = ema(21);
    const [layer] = ind.draw(ind.compute(ctx), ctx);
    expect(layer.pane).toBeUndefined();
    expect(layer.primitives[0]).toMatchObject({ type: 'line', color: '#2962ff', width: 1.5 });
  });

  it('breaks VWAP at session resets', () => {
    const ind = vwap();
    const [layer] = ind.draw(ind.compute(ctx), ctx);
    expect(layer.primitives[0]).toMatchObject({ type: 'line' });
    expect((layer.primitives[0] as { breaks?: unknown }).breaks).toBeInstanceOf(Uint8Array);
  });

  it('shades Bollinger Bands under the candles', () => {
    const ind = bollingerBands();
    const layers = ind.draw(ind.compute(ctx), ctx);
    expect(layers.map((l) => [l.id, l.slot ?? 'overCandles'])).toEqual([
      ['fill', 'underCandles'],
      ['lines', 'overCandles'],
    ]);
    expect(layers[0].primitives[0]).toMatchObject({ type: 'fillBetween', opacity: 0.1 });
    expect(bollingerBands({ fillVisible: false }).draw(ind.compute(ctx), ctx)).toHaveLength(1);
  });

  it('displaces the Ichimoku spans and reserves room for them', () => {
    const ind = ichimoku({ displacement: 26 });
    const s = ind.compute(ctx);
    const layers = ind.draw(s, ctx);
    expect(layers.map((l) => l.futureBars)).toEqual([26, 26]);
    expect(layers[0].primitives[0]).toMatchObject({ type: 'cloud', shift: 26, opacity: 0.15 });
    const shifts = layers[1].primitives.map((p) => (p as { shift?: number }).shift);
    expect(shifts).toEqual([26, 26, 0, 0, -26]);
    const read = ind.readout!(s, 59);
    expect(read.find((r) => r.label === 'Senkou A')!.value).toBe(s.senkouA[33]);
    expect(read.find((r) => r.label === 'Chikou')!.value).toBeNull();
  });
});

describe('fromSpec', () => {
  it('builds the plugin a spec names, with its config', () => {
    expect(fromSpec({ type: 'rsi', period: 21 } as CoreIndicatorSpec)?.panes?.[0]?.caption).toBe('RSI 21');
    expect(fromSpec({ type: 'movingAverage', maType: 'ema', period: 50 } as CoreIndicatorSpec)?.id).toBe(
      'ema-50-close',
    );
    expect(fromSpec({ type: 'ichimoku', id: 'cloud' } as CoreIndicatorSpec)?.id).toBe('cloud');
  });

  it('returns null for a type it does not own', () => {
    expect(fromSpec({ type: 'fairValueGaps' })).toBeNull();
  });
});
