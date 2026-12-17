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

Source: [types/src/index.ts:1664](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1664)

A fill between two per-candle series (the Bollinger band). Price pane only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1668](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1668)

***

### lower

```ts
lower: ArrayLike<number>;
```

Source: [types/src/index.ts:1667](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1667)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1670](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1670)

Multiplies the color's alpha. Default 1.

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1672](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1672)

As `LinePrimitive.shift`.

***

### type

```ts
type: "fillBetween";
```

Source: [types/src/index.ts:1665](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1665)

***

### upper

```ts
upper: ArrayLike<number>;
```

Source: [types/src/index.ts:1666](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1666)
