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

Source: [types/src/index.ts:409](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L409)

A drawing anchor in data space, so it stays glued to the candles on pan/zoom.

## Properties

### price

```ts
price: number;
```

Source: [types/src/index.ts:413](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L413)

Anchor price.

***

### timeMs

```ts
timeMs: number;
```

Source: [types/src/index.ts:411](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L411)

Anchor time as Unix epoch milliseconds (not snapped to a candle slot).
