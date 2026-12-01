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

Source: types/src/indicators.ts:76

Bars from zero, one value per candle. Each bar takes `upColor` / `downColor`
while it grows away from zero and the fading color while it shrinks back
(the MACD histogram). Sub-panes only.

## Properties

### downColor

```ts
downColor: VroomColor;
```

Source: types/src/indicators.ts:80

***

### downFadingColor?

```ts
optional downFadingColor?: VroomColor;
```

Source: types/src/indicators.ts:84

Bars below zero easing back toward it. Default `downColor` at half opacity.

***

### type

```ts
type: "histogram";
```

Source: types/src/indicators.ts:77

***

### upColor

```ts
upColor: VroomColor;
```

Source: types/src/indicators.ts:79

***

### upFadingColor?

```ts
optional upFadingColor?: VroomColor;
```

Source: types/src/indicators.ts:82

Bars above zero easing back toward it. Default `upColor` at half opacity.

***

### values

```ts
values: ArrayLike<number>;
```

Source: types/src/indicators.ts:78
