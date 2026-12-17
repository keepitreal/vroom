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

Source: [types/src/index.ts:1801](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1801)

What `compute`, `update` and `draw` receive.

## Properties

### candles

```ts
candles: readonly Candle[];
```

Source: [types/src/index.ts:1802](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1802)

***

### stepMs

```ts
stepMs: number;
```

Source: [types/src/index.ts:1807](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1807)

The bar interval in ms, inferred from the candles the same way the chart
does. 0 with fewer than two candles.

***

### theme

```ts
theme: IndicatorTheme;
```

Source: [types/src/index.ts:1808](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1808)
