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

Source: [types/src/index.ts:1527](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1527)

Bars from zero, one value per candle. Each bar takes `upColor` / `downColor`
while it grows away from zero and the fading color while it shrinks back
(the MACD histogram). Sub-panes only.

## Properties

### downColor

```ts
downColor: VroomColor;
```

Source: [types/src/index.ts:1531](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1531)

***

### downFadingColor?

```ts
optional downFadingColor?: VroomColor;
```

Source: [types/src/index.ts:1535](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1535)

Bars below zero easing back toward it. Default `downColor` at half opacity.

***

### type

```ts
type: "histogram";
```

Source: [types/src/index.ts:1528](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1528)

***

### upColor

```ts
upColor: VroomColor;
```

Source: [types/src/index.ts:1530](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1530)

***

### upFadingColor?

```ts
optional upFadingColor?: VroomColor;
```

Source: [types/src/index.ts:1533](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1533)

Bars above zero easing back toward it. Default `upColor` at half opacity.

***

### values

```ts
values: ArrayLike<number>;
```

Source: [types/src/index.ts:1529](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1529)
