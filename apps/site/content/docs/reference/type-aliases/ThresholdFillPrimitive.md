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

Source: [types/src/index.ts:1571](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1571)

Shades where a per-candle series passes a level, fading in from transparent
at `from` to `opacity` at `to` (RSI's overbought / oversold glow). Shades
above `from` when `to > from`, else below. Sub-panes only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1576](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1576)

***

### from

```ts
from: number;
```

Source: [types/src/index.ts:1574](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1574)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1578](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1578)

Default 0.7.

***

### to

```ts
to: number;
```

Source: [types/src/index.ts:1575](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1575)

***

### type

```ts
type: "thresholdFill";
```

Source: [types/src/index.ts:1572](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1572)

***

### values

```ts
values: ArrayLike<number>;
```

Source: [types/src/index.ts:1573](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1573)
