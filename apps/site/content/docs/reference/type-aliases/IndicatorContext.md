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

Source: [types/src/index.ts:1686](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1686)

What `compute`, `update` and `draw` receive.

## Properties

### candles

```ts
candles: readonly Candle[];
```

Source: [types/src/index.ts:1687](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1687)

***

### stepMs

```ts
stepMs: number;
```

Source: [types/src/index.ts:1692](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1692)

The bar interval in ms, inferred from the candles the same way the chart
does. 0 with fewer than two candles.

***

### theme

```ts
theme: IndicatorTheme;
```

Source: [types/src/index.ts:1693](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1693)
