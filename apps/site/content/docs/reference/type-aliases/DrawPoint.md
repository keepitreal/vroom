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

Source: [types/src/index.ts:406](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L406)

A drawing anchor in data space, so it stays glued to the candles on pan/zoom.

## Properties

### price

```ts
price: number;
```

Source: [types/src/index.ts:410](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L410)

Anchor price.

***

### timeMs

```ts
timeMs: number;
```

Source: [types/src/index.ts:408](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L408)

Anchor time as Unix epoch milliseconds (not snapped to a candle slot).
