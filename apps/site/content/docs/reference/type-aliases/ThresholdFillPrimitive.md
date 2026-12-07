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

Source: [types/src/index.ts:1671](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1671)

Shades where a per-candle series passes a level, fading in from transparent
at `from` to `opacity` at `to` (RSI's overbought / oversold glow). Shades
above `from` when `to > from`, else below. Sub-panes only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1676](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1676)

***

### from

```ts
from: number;
```

Source: [types/src/index.ts:1674](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1674)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1678](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1678)

Default 0.7.

***

### to

```ts
to: number;
```

Source: [types/src/index.ts:1675](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1675)

***

### type

```ts
type: "thresholdFill";
```

Source: [types/src/index.ts:1672](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1672)

***

### values

```ts
values: ArrayLike<number>;
```

Source: [types/src/index.ts:1673](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1673)
