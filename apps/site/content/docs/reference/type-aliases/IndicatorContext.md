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

Source: [types/src/index.ts:1776](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1776)

What `compute`, `update` and `draw` receive.

## Properties

### candles

```ts
candles: readonly Candle[];
```

Source: [types/src/index.ts:1777](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1777)

***

### stepMs

```ts
stepMs: number;
```

Source: [types/src/index.ts:1782](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1782)

The bar interval in ms, inferred from the candles the same way the chart
does. 0 with fewer than two candles.

***

### theme

```ts
theme: IndicatorTheme;
```

Source: [types/src/index.ts:1783](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1783)
