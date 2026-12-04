---
title: "HistogramPrimitive"
description: "Bars from zero, one value per candle."
---

```ts
type HistogramPrimitive = {
  downColor: VroomColor;
  downFadingColor?: VroomColor;
  type: "histogram";
  upColor: VroomColor;
  upFadingColor?: VroomColor;
  values: ArrayLike<number>;
};
```

Source: [types/src/index.ts:1549](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1549)

Bars from zero, one value per candle. Each bar takes `upColor` / `downColor`
while it grows away from zero and the fading color while it shrinks back
(the MACD histogram). Sub-panes only.

## Properties

### downColor

```ts
downColor: VroomColor;
```

Source: [types/src/index.ts:1553](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1553)

***

### downFadingColor?

```ts
optional downFadingColor?: VroomColor;
```

Source: [types/src/index.ts:1557](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1557)

Bars below zero easing back toward it. Default `downColor` at half opacity.

***

### type

```ts
type: "histogram";
```

Source: [types/src/index.ts:1550](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1550)

***

### upColor

```ts
upColor: VroomColor;
```

Source: [types/src/index.ts:1552](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1552)

***

### upFadingColor?

```ts
optional upFadingColor?: VroomColor;
```

Source: [types/src/index.ts:1555](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1555)

Bars above zero easing back toward it. Default `upColor` at half opacity.

***

### values

```ts
values: ArrayLike<number>;
```

Source: [types/src/index.ts:1551](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1551)
