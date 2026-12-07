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

Source: [types/src/index.ts:1627](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1627)

Bars from zero, one value per candle. Each bar takes `upColor` / `downColor`
while it grows away from zero and the fading color while it shrinks back
(the MACD histogram). Sub-panes only.

## Properties

### downColor

```ts
downColor: VroomColor;
```

Source: [types/src/index.ts:1631](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1631)

***

### downFadingColor?

```ts
optional downFadingColor?: VroomColor;
```

Source: [types/src/index.ts:1635](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1635)

Bars below zero easing back toward it. Default `downColor` at half opacity.

***

### type

```ts
type: "histogram";
```

Source: [types/src/index.ts:1628](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1628)

***

### upColor

```ts
upColor: VroomColor;
```

Source: [types/src/index.ts:1630](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1630)

***

### upFadingColor?

```ts
optional upFadingColor?: VroomColor;
```

Source: [types/src/index.ts:1633](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1633)

Bars above zero easing back toward it. Default `upColor` at half opacity.

***

### values

```ts
values: ArrayLike<number>;
```

Source: [types/src/index.ts:1629](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1629)
