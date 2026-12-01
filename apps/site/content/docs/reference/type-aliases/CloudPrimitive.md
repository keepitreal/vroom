---
title: "CloudPrimitive"
description: "A fill between two per-candle series, in aboveColor where a is over b and belowColor where it is under (the Ichimoku cloud)."
---

```ts
type CloudPrimitive = {
  a: ArrayLike<number>;
  aboveColor: VroomColor;
  b: ArrayLike<number>;
  belowColor: VroomColor;
  opacity?: number;
  shift?: number;
  type: "cloud";
};
```

Source: [types/src/index.ts:1554](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1554)

A fill between two per-candle series, in `aboveColor` where `a` is over `b`
and `belowColor` where it is under (the Ichimoku cloud). Price pane only.

## Properties

### a

```ts
a: ArrayLike<number>;
```

Source: [types/src/index.ts:1556](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1556)

***

### aboveColor

```ts
aboveColor: VroomColor;
```

Source: [types/src/index.ts:1558](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1558)

***

### b

```ts
b: ArrayLike<number>;
```

Source: [types/src/index.ts:1557](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1557)

***

### belowColor

```ts
belowColor: VroomColor;
```

Source: [types/src/index.ts:1559](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1559)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1561](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1561)

Multiplies both colors' alpha. Default 1.

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1563](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1563)

As `LinePrimitive.shift`.

***

### type

```ts
type: "cloud";
```

Source: [types/src/index.ts:1555](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1555)
