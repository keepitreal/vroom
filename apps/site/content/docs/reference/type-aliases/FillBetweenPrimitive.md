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

Source: [types/src/index.ts:1549](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1549)

A fill between two per-candle series (the Bollinger band). Price pane only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1553](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1553)

***

### lower

```ts
lower: ArrayLike<number>;
```

Source: [types/src/index.ts:1552](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1552)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1555](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1555)

Multiplies the color's alpha. Default 1.

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1557](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1557)

As `LinePrimitive.shift`.

***

### type

```ts
type: "fillBetween";
```

Source: [types/src/index.ts:1550](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1550)

***

### upper

```ts
upper: ArrayLike<number>;
```

Source: [types/src/index.ts:1551](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1551)
