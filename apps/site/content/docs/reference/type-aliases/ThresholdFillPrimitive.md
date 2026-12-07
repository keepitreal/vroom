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

Source: [types/src/index.ts:1683](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1683)

Shades where a per-candle series passes a level, fading in from transparent
at `from` to `opacity` at `to` (RSI's overbought / oversold glow). Shades
above `from` when `to > from`, else below. Sub-panes only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1688](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1688)

***

### from

```ts
from: number;
```

Source: [types/src/index.ts:1686](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1686)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1690](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1690)

Default 0.7.

***

### to

```ts
to: number;
```

Source: [types/src/index.ts:1687](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1687)

***

### type

```ts
type: "thresholdFill";
```

Source: [types/src/index.ts:1684](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1684)

***

### values

```ts
values: ArrayLike<number>;
```

Source: [types/src/index.ts:1685](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1685)
