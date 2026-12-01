---
title: "CloudPrimitive"
description: "A fill between two per-candle series, in aboveColor where a is over b and belowColor where it is under (the Ichimoku cloud)."
---

```ts
type CloudPrimitive = {
  a: ArrayLike<number>;
  aboveColor: VroomColor;
  b: ArrayLike<number>;
  belowColor: VroomColor;
  opacity?: number;
  shift?: number;
  type: "cloud";
};
```

Source: types/src/indicators.ts:103

A fill between two per-candle series, in `aboveColor` where `a` is over `b`
and `belowColor` where it is under (the Ichimoku cloud). Price pane only.

## Properties

### a

```ts
a: ArrayLike<number>;
```

Source: types/src/indicators.ts:105

***

### aboveColor

```ts
aboveColor: VroomColor;
```

Source: types/src/indicators.ts:107

***

### b

```ts
b: ArrayLike<number>;
```

Source: types/src/indicators.ts:106

***

### belowColor

```ts
belowColor: VroomColor;
```

Source: types/src/indicators.ts:108

***

### opacity?

```ts
optional opacity?: number;
```

Source: types/src/indicators.ts:110

Multiplies both colors' alpha. Default 1.

***

### shift?

```ts
optional shift?: number;
```

Source: types/src/indicators.ts:112

As `LinePrimitive.shift`.

***

### type

```ts
type: "cloud";
```

Source: types/src/indicators.ts:104
