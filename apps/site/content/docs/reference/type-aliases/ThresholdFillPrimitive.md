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

Source: [types/src/index.ts:1581](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1581)

Shades where a per-candle series passes a level, fading in from transparent
at `from` to `opacity` at `to` (RSI's overbought / oversold glow). Shades
above `from` when `to > from`, else below. Sub-panes only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1586](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1586)

***

### from

```ts
from: number;
```

Source: [types/src/index.ts:1584](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1584)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1588](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1588)

Default 0.7.

***

### to

```ts
to: number;
```

Source: [types/src/index.ts:1585](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1585)

***

### type

```ts
type: "thresholdFill";
```

Source: [types/src/index.ts:1582](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1582)

***

### values

```ts
values: ArrayLike<number>;
```

Source: [types/src/index.ts:1583](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1583)
