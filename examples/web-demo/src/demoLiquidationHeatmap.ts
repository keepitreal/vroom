import type { Candle } from '@vroomchart/react';
import type {
  LiquidationHeatmapBin,
  LiquidationHeatmapColumn,
  LiquidationHeatmapData,
} from '@vroomchart/liquidation-heatmap';

function niceStep(range: number): number {
  const raw = Math.max(range / 28, 1e-6);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  if (norm < 1.5) return mag;
  if (norm < 3.5) return 2 * mag;
  if (norm < 7.5) return 5 * mag;
  return 10 * mag;
}

/**
 * Build a deterministic, realistic 2D liquidation heatmap from `candles`.
 * Aggregates on a 5-bar cadence (e.g. 5m columns on a 1m chart) with clean
 * price-level steps so resting clusters accumulate smoothly and clear cleanly
 * whenever candle wicks sweep through them.
 */
export function makeLiquidationHeatmap(candles: readonly Candle[]): LiquidationHeatmapData {
  if (candles.length < 2) {
    return { priceStep: 1, columns: [] };
  }

  let minP = Infinity;
  let maxP = -Infinity;
  for (const c of candles) {
    if (c.low < minP) minP = c.low;
    if (c.high > maxP) maxP = c.high;
  }
  const span = Math.max(maxP - minP, 1e-6);
  const priceStep = niceStep(span);
  const candleStepMs = Math.max(1, candles[1].timeMs - candles[0].timeMs);
  // Bucket 1m candles into 5m heatmap columns; keep higher timeframes 1:1.
  const barsPerColumn = candleStepMs <= 60_000 ? 5 : 1;
  const columnStepMs = candleStepMs * barsPerColumn;

  const longPool = new Map<number, { notional: number; count: number }>();
  const shortPool = new Map<number, { notional: number; count: number }>();

  // Leveraged offsets (approx 50x, 25x, 10x, 5x) as fractions of local price.
  const offsets = [
    { frac: 0.015, weight: 0.7 },
    { frac: 0.032, weight: 1.0 },
    { frac: 0.06, weight: 0.85 },
    { frac: 0.1, weight: 0.5 },
  ];

  const snap = (p: number) => Math.floor(p / priceStep) * priceStep;
  const columns: LiquidationHeatmapColumn[] = [];

  for (let i = 0; i < candles.length; i += barsPerColumn) {
    const end = Math.min(candles.length, i + barsPerColumn);
    let colLow = Infinity;
    let colHigh = -Infinity;
    let colVol = 0;
    for (let j = i; j < end; j++) {
      if (candles[j].low < colLow) colLow = candles[j].low;
      if (candles[j].high > colHigh) colHigh = candles[j].high;
      colVol += candles[j].volume || 100;
    }
    const anchor = candles[end - 1];
    const baseNotional = Math.max(80_000, anchor.close * colVol * 0.12);

    // Sweep / clear any resting liquidation pools touched by this bucket's wick.
    for (const price of longPool.keys()) {
      if (price + priceStep >= colLow) longPool.delete(price);
    }
    for (const price of shortPool.keys()) {
      if (price <= colHigh) shortPool.delete(price);
    }

    // Mild decay so stale distant pools fade slowly over time.
    for (const [price, entry] of longPool) {
      entry.notional *= 0.99;
      if (entry.notional < 20_000) longPool.delete(price);
    }
    for (const [price, entry] of shortPool) {
      entry.notional *= 0.99;
      if (entry.notional < 20_000) shortPool.delete(price);
    }

    // Accumulate new leveraged positions anchored off this column's close.
    const colIndex = Math.floor(i / barsPerColumn);
    const pulse = 0.7 + 0.3 * Math.sin(colIndex * 0.31) * Math.cos(colIndex * 0.13);
    for (const { frac, weight } of offsets) {
      const longPrice = snap(anchor.close * (1 - frac));
      const shortPrice = snap(anchor.close * (1 + frac));
      const addLong = baseNotional * weight * pulse;
      const addShort = baseNotional * weight * (1.2 - pulse * 0.4);

      const prevL = longPool.get(longPrice);
      longPool.set(longPrice, {
        notional: (prevL?.notional ?? 0) + addLong,
        count: (prevL?.count ?? 0) + Math.max(1, Math.round(weight * 4)),
      });

      const prevS = shortPool.get(shortPrice);
      shortPool.set(shortPrice, {
        notional: (prevS?.notional ?? 0) + addShort,
        count: (prevS?.count ?? 0) + Math.max(1, Math.round(weight * 4)),
      });
    }

    const binMap = new Map<number, LiquidationHeatmapBin>();
    for (const [price, entry] of longPool) {
      binMap.set(price, {
        price,
        longNotional: entry.notional,
        shortNotional: 0,
        longCount: entry.count,
        shortCount: 0,
      });
    }
    for (const [price, entry] of shortPool) {
      const existing = binMap.get(price);
      if (existing) {
        existing.shortNotional = entry.notional;
        existing.shortCount = entry.count;
      } else {
        binMap.set(price, {
          price,
          longNotional: 0,
          shortNotional: entry.notional,
          longCount: 0,
          shortCount: entry.count,
        });
      }
    }

    columns.push({
      timeMs: candles[i].timeMs,
      markPrice: anchor.close,
      bins: [...binMap.values()].sort((a, b) => a.price - b.price),
    });
  }

  return { priceStep, columnStepMs, columns };
}
