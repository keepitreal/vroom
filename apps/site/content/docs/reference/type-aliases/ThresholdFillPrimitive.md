---
title: "ThresholdFillPrimitive"
description: "Shades where a per-candle series passes a level, fading in from transparent at from to opacity at to (RSI's overbought / oversold glow)."
---

```ts
type ThresholdFillPrimitive = {
  color: VroomColor;
  from: number;
  opacity?: number;
  to: number;
  type: "thresholdFill";
  values: ArrayLike<number>;
};
```

Source: types/src/indicators.ts:120

Shades where a per-candle series passes a level, fading in from transparent
at `from` to `opacity` at `to` (RSI's overbought / oversold glow). Shades
above `from` when `to > from`, else below. Sub-panes only.

## Properties

### color

```ts
color: VroomColor;
```

Source: types/src/indicators.ts:125

***

### from

```ts
from: number;
```

Source: types/src/indicators.ts:123

***

### opacity?

```ts
optional opacity?: number;
```

Source: types/src/indicators.ts:127

Default 0.7.

***

### to

```ts
to: number;
```

Source: types/src/indicators.ts:124

***

### type

```ts
type: "thresholdFill";
```

Source: types/src/indicators.ts:121

***

### values

```ts
values: ArrayLike<number>;
```

Source: types/src/indicators.ts:122
