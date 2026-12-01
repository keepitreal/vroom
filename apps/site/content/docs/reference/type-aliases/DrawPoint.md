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

Source: [types/src/index.ts:374](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L374)

A drawing anchor in data space, so it stays glued to the candles on pan/zoom.

## Properties

### price

```ts
price: number;
```

Source: [types/src/index.ts:378](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L378)

Anchor price.

***

### timeMs

```ts
timeMs: number;
```

Source: [types/src/index.ts:376](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L376)

Anchor time as Unix epoch milliseconds (not snapped to a candle slot).
