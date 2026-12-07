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

Source: [types/src/index.ts:1639](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1639)

A fill between two per-candle series (the Bollinger band). Price pane only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1643](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1643)

***

### lower

```ts
lower: ArrayLike<number>;
```

Source: [types/src/index.ts:1642](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1642)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1645](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1645)

Multiplies the color's alpha. Default 1.

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1647](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1647)

As `LinePrimitive.shift`.

***

### type

```ts
type: "fillBetween";
```

Source: [types/src/index.ts:1640](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1640)

***

### upper

```ts
upper: ArrayLike<number>;
```

Source: [types/src/index.ts:1641](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1641)
