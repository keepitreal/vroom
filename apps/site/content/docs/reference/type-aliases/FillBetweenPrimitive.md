---
title: "FillBetweenPrimitive"
description: "A fill between two per-candle series (the Bollinger band)."
---

```ts
type FillBetweenPrimitive = {
  color: VroomColor;
  lower: ArrayLike<number>;
  opacity?: number;
  shift?: number;
  type: "fillBetween";
  upper: ArrayLike<number>;
};
```

Source: types/src/indicators.ts:88

A fill between two per-candle series (the Bollinger band). Price pane only.

## Properties

### color

```ts
color: VroomColor;
```

Source: types/src/indicators.ts:92

***

### lower

```ts
lower: ArrayLike<number>;
```

Source: types/src/indicators.ts:91

***

### opacity?

```ts
optional opacity?: number;
```

Source: types/src/indicators.ts:94

Multiplies the color's alpha. Default 1.

***

### shift?

```ts
optional shift?: number;
```

Source: types/src/indicators.ts:96

As `LinePrimitive.shift`.

***

### type

```ts
type: "fillBetween";
```

Source: types/src/indicators.ts:89

***

### upper

```ts
upper: ArrayLike<number>;
```

Source: types/src/indicators.ts:90
