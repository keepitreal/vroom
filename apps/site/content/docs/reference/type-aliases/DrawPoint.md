---
title: "DrawPoint"
description: "A drawing anchor in data space, so it stays glued to the candles on pan/zoom."
---

```ts
type DrawPoint = {
  price: number;
  timeMs: number;
};
```

Source: [types/src/index.ts:394](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L394)

A drawing anchor in data space, so it stays glued to the candles on pan/zoom.

## Properties

### price

```ts
price: number;
```

Source: [types/src/index.ts:398](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L398)

Anchor price.

***

### timeMs

```ts
timeMs: number;
```

Source: [types/src/index.ts:396](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L396)

Anchor time as Unix epoch milliseconds (not snapped to a candle slot).
