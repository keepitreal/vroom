import type { Candle } from '@vroomchart/react';
import type {
  LiquidationHeatmapBin,
  LiquidationHeatmapColumn,
  LiquidationHeatmapData,
} from '@vroomchart/liquidation-heatmap';

function niceStep(range: number): number {
  const raw = Math.max(range / 60, 1e-6);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  if (norm < 1.5) return mag;
  if (norm < 3.5) return 2 * mag;
  if (norm < 7.5) return 5 * mag;
  return 10 * mag;
}

/**
 * Build a deterministic, realistic 2D liquidation heatmap from `candles`.
 * Leveraged clusters accumulate above/below price at round psychological levels
 * and clear cleanly whenever candle wicks sweep through them.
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
  const priceStep = niceStep(span * 1.15);
  const stepMs = Math.max(1, candles[1].timeMs - candles[0].timeMs);

  const longPool = new Map<number, { notional: number; count: number }>();
  const shortPool = new Map<number, { notional: number; count: number }>();

  // Leveraged offsets (approx 50x, 25x, 10x, 5x) as fractions of local price.
  const offsets = [
    { frac: 0.018, weight: 0.7 },
    { frac: 0.036, weight: 1.0 },
    { frac: 0.068, weight: 0.85 },
    { frac: 0.115, weight: 0.5 },
  ];

  const snap = (p: number) => Math.floor(p / priceStep) * priceStep;
  const columns: LiquidationHeatmapColumn[] = [];

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const baseNotional = Math.max(50_000, c.close * (c.volume || 100) * 0.15);

    // Sweep / clear any resting liquidation pools touched by this candle's wick.
    for (const price of longPool.keys()) {
      if (price + priceStep >= c.low) longPool.delete(price);
    }
    for (const price of shortPool.keys()) {
      if (price <= c.high) shortPool.delete(price);
    }

    // Mild decay so stale distant pools fade slowly over time.
    for (const [price, entry] of longPool) {
      entry.notional *= 0.992;
      if (entry.notional < 10_000) longPool.delete(price);
    }
    for (const [price, entry] of shortPool) {
      entry.notional *= 0.992;
      if (entry.notional < 10_000) shortPool.delete(price);
    }

    // Accumulate new leveraged positions anchored off this candle's close.
    const pulse = 0.65 + 0.35 * Math.sin(i * 0.41) * Math.cos(i * 0.17);
    for (const { frac, weight } of offsets) {
      const longPrice = snap(c.close * (1 - frac));
      const shortPrice = snap(c.close * (1 + frac));
      const addLong = baseNotional * weight * pulse;
      const addShort = baseNotional * weight * (1.25 - pulse * 0.5);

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
      timeMs: c.timeMs,
      markPrice: c.close,
      bins: [...binMap.values()].sort((a, b) => a.price - b.price),
    });
  }

  return { priceStep, columnStepMs: stepMs, columns };
}
