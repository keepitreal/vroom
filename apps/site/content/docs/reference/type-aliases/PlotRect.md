---
title: "PlotRect"
description: "The chart's plot area in logical px relative to the chart element's top-left: the candles and everything drawn over them, with the price and time axis strips excluded."
---

```ts
type PlotRect = {
  bottom: number;
  left: number;
  right: number;
  top: number;
};
```

Source: [types/src/index.ts:972](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L972)

The chart's plot area in logical px relative to the chart element's top-left:
the candles and everything drawn over them, with the price and time axis
strips excluded.

This is the rect to test a floating UI against, and it is deliberately *not*
the element's own box — the element includes the axis strips, so measuring it
overstates the room beside anything near an edge.

## Properties

### bottom

```ts
bottom: number;
```

Source: [types/src/index.ts:976](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L976)

***

### left

```ts
left: number;
```

Source: [types/src/index.ts:973](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L973)

***

### right

```ts
right: number;
```

Source: [types/src/index.ts:975](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L975)

***

### top

```ts
top: number;
```

Source: [types/src/index.ts:974](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L974)
