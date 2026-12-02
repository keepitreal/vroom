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

Source: [types/src/index.ts:1564](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1564)

A fill between two per-candle series, in `aboveColor` where `a` is over `b`
and `belowColor` where it is under (the Ichimoku cloud). Price pane only.

## Properties

### a

```ts
a: ArrayLike<number>;
```

Source: [types/src/index.ts:1566](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1566)

***

### aboveColor

```ts
aboveColor: VroomColor;
```

Source: [types/src/index.ts:1568](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1568)

***

### b

```ts
b: ArrayLike<number>;
```

Source: [types/src/index.ts:1567](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1567)

***

### belowColor

```ts
belowColor: VroomColor;
```

Source: [types/src/index.ts:1569](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1569)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1571](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1571)

Multiplies both colors' alpha. Default 1.

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1573](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1573)

As `LinePrimitive.shift`.

***

### type

```ts
type: "cloud";
```

Source: [types/src/index.ts:1565](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1565)
