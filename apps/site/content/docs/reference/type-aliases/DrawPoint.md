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

Source: [types/src/index.ts:384](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L384)

A drawing anchor in data space, so it stays glued to the candles on pan/zoom.

## Properties

### price

```ts
price: number;
```

Source: [types/src/index.ts:388](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L388)

Anchor price.

***

### timeMs

```ts
timeMs: number;
```

Source: [types/src/index.ts:386](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L386)

Anchor time as Unix epoch milliseconds (not snapped to a candle slot).
