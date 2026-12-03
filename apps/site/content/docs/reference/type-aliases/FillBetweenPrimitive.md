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

Source: [types/src/index.ts:1561](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1561)

A fill between two per-candle series (the Bollinger band). Price pane only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1565](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1565)

***

### lower

```ts
lower: ArrayLike<number>;
```

Source: [types/src/index.ts:1564](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1564)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1567](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1567)

Multiplies the color's alpha. Default 1.

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1569](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1569)

As `LinePrimitive.shift`.

***

### type

```ts
type: "fillBetween";
```

Source: [types/src/index.ts:1562](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1562)

***

### upper

```ts
upper: ArrayLike<number>;
```

Source: [types/src/index.ts:1563](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1563)
