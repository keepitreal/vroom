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

Source: [types/src/index.ts:1698](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1698)

What `compute`, `update` and `draw` receive.

## Properties

### candles

```ts
candles: readonly Candle[];
```

Source: [types/src/index.ts:1699](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1699)

***

### stepMs

```ts
stepMs: number;
```

Source: [types/src/index.ts:1704](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1704)

The bar interval in ms, inferred from the candles the same way the chart
does. 0 with fewer than two candles.

***

### theme

```ts
theme: IndicatorTheme;
```

Source: [types/src/index.ts:1705](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1705)
