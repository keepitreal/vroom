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

Source: [types/src/index.ts:1539](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1539)

A fill between two per-candle series (the Bollinger band). Price pane only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1543](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1543)

***

### lower

```ts
lower: ArrayLike<number>;
```

Source: [types/src/index.ts:1542](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1542)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1545](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1545)

Multiplies the color's alpha. Default 1.

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1547](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1547)

As `LinePrimitive.shift`.

***

### type

```ts
type: "fillBetween";
```

Source: [types/src/index.ts:1540](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1540)

***

### upper

```ts
upper: ArrayLike<number>;
```

Source: [types/src/index.ts:1541](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1541)
