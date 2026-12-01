---
title: "IndicatorContext"
description: "What compute, update and draw receive."
---

```ts
type IndicatorContext = {
  candles: readonly Candle[];
  stepMs: number;
  theme: IndicatorTheme;
};
```

Source: types/src/indicators.ts:225

What `compute`, `update` and `draw` receive.

## Properties

### candles

```ts
candles: readonly Candle[];
```

Source: types/src/indicators.ts:226

***

### stepMs

```ts
stepMs: number;
```

Source: types/src/indicators.ts:231

The bar interval in ms, inferred from the candles the same way the chart
does. 0 with fewer than two candles.

***

### theme

```ts
theme: IndicatorTheme;
```

Source: types/src/indicators.ts:232
