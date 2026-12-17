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

Source: [types/src/index.ts:1679](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1679)

A fill between two per-candle series, in `aboveColor` where `a` is over `b`
and `belowColor` where it is under (the Ichimoku cloud). Price pane only.

## Properties

### a

```ts
a: ArrayLike<number>;
```

Source: [types/src/index.ts:1681](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1681)

***

### aboveColor

```ts
aboveColor: VroomColor;
```

Source: [types/src/index.ts:1683](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1683)

***

### b

```ts
b: ArrayLike<number>;
```

Source: [types/src/index.ts:1682](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1682)

***

### belowColor

```ts
belowColor: VroomColor;
```

Source: [types/src/index.ts:1684](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1684)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1686](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1686)

Multiplies both colors' alpha. Default 1.

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1688](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1688)

As `LinePrimitive.shift`.

***

### type

```ts
type: "cloud";
```

Source: [types/src/index.ts:1680](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1680)
