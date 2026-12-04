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

Source: [types/src/index.ts:1593](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1593)

Shades where a per-candle series passes a level, fading in from transparent
at `from` to `opacity` at `to` (RSI's overbought / oversold glow). Shades
above `from` when `to > from`, else below. Sub-panes only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1598](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1598)

***

### from

```ts
from: number;
```

Source: [types/src/index.ts:1596](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1596)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1600](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1600)

Default 0.7.

***

### to

```ts
to: number;
```

Source: [types/src/index.ts:1597](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1597)

***

### type

```ts
type: "thresholdFill";
```

Source: [types/src/index.ts:1594](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1594)

***

### values

```ts
values: ArrayLike<number>;
```

Source: [types/src/index.ts:1595](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1595)
