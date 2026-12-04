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

Source: [types/src/index.ts:1576](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1576)

A fill between two per-candle series, in `aboveColor` where `a` is over `b`
and `belowColor` where it is under (the Ichimoku cloud). Price pane only.

## Properties

### a

```ts
a: ArrayLike<number>;
```

Source: [types/src/index.ts:1578](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1578)

***

### aboveColor

```ts
aboveColor: VroomColor;
```

Source: [types/src/index.ts:1580](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1580)

***

### b

```ts
b: ArrayLike<number>;
```

Source: [types/src/index.ts:1579](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1579)

***

### belowColor

```ts
belowColor: VroomColor;
```

Source: [types/src/index.ts:1581](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1581)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1583](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1583)

Multiplies both colors' alpha. Default 1.

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1585](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1585)

As `LinePrimitive.shift`.

***

### type

```ts
type: "cloud";
```

Source: [types/src/index.ts:1577](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1577)
