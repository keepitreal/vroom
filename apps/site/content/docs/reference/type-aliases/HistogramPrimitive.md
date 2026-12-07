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

Source: [types/src/index.ts:1640](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1640)

Bars from zero, one value per candle. Each bar takes `upColor` / `downColor`
while it grows away from zero and the fading color while it shrinks back
(the MACD histogram). Sub-panes only.

## Properties

### downColor

```ts
downColor: VroomColor;
```

Source: [types/src/index.ts:1644](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1644)

***

### downFadingColor?

```ts
optional downFadingColor?: VroomColor;
```

Source: [types/src/index.ts:1648](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1648)

Bars below zero easing back toward it. Default `downColor` at half opacity.

***

### type

```ts
type: "histogram";
```

Source: [types/src/index.ts:1641](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1641)

***

### upColor

```ts
upColor: VroomColor;
```

Source: [types/src/index.ts:1643](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1643)

***

### upFadingColor?

```ts
optional upFadingColor?: VroomColor;
```

Source: [types/src/index.ts:1646](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1646)

Bars above zero easing back toward it. Default `upColor` at half opacity.

***

### values

```ts
values: ArrayLike<number>;
```

Source: [types/src/index.ts:1642](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1642)
