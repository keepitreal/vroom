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

Source: [types/src/index.ts:1652](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1652)

Bars from zero, one value per candle. Each bar takes `upColor` / `downColor`
while it grows away from zero and the fading color while it shrinks back
(the MACD histogram). Sub-panes only.

## Properties

### downColor

```ts
downColor: VroomColor;
```

Source: [types/src/index.ts:1656](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1656)

***

### downFadingColor?

```ts
optional downFadingColor?: VroomColor;
```

Source: [types/src/index.ts:1660](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1660)

Bars below zero easing back toward it. Default `downColor` at half opacity.

***

### type

```ts
type: "histogram";
```

Source: [types/src/index.ts:1653](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1653)

***

### upColor

```ts
upColor: VroomColor;
```

Source: [types/src/index.ts:1655](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1655)

***

### upFadingColor?

```ts
optional upFadingColor?: VroomColor;
```

Source: [types/src/index.ts:1658](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1658)

Bars above zero easing back toward it. Default `upColor` at half opacity.

***

### values

```ts
values: ArrayLike<number>;
```

Source: [types/src/index.ts:1654](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1654)
