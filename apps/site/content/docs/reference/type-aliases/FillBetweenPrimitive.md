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

Source: [types/src/index.ts:1651](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1651)

A fill between two per-candle series (the Bollinger band). Price pane only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1655](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1655)

***

### lower

```ts
lower: ArrayLike<number>;
```

Source: [types/src/index.ts:1654](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1654)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1657](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1657)

Multiplies the color's alpha. Default 1.

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1659](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1659)

As `LinePrimitive.shift`.

***

### type

```ts
type: "fillBetween";
```

Source: [types/src/index.ts:1652](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1652)

***

### upper

```ts
upper: ArrayLike<number>;
```

Source: [types/src/index.ts:1653](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1653)
