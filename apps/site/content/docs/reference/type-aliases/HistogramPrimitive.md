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

Source: [types/src/index.ts:1537](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1537)

Bars from zero, one value per candle. Each bar takes `upColor` / `downColor`
while it grows away from zero and the fading color while it shrinks back
(the MACD histogram). Sub-panes only.

## Properties

### downColor

```ts
downColor: VroomColor;
```

Source: [types/src/index.ts:1541](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1541)

***

### downFadingColor?

```ts
optional downFadingColor?: VroomColor;
```

Source: [types/src/index.ts:1545](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1545)

Bars below zero easing back toward it. Default `downColor` at half opacity.

***

### type

```ts
type: "histogram";
```

Source: [types/src/index.ts:1538](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1538)

***

### upColor

```ts
upColor: VroomColor;
```

Source: [types/src/index.ts:1540](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1540)

***

### upFadingColor?

```ts
optional upFadingColor?: VroomColor;
```

Source: [types/src/index.ts:1543](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1543)

Bars above zero easing back toward it. Default `upColor` at half opacity.

***

### values

```ts
values: ArrayLike<number>;
```

Source: [types/src/index.ts:1539](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1539)
