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

Source: [types/src/index.ts:1654](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1654)

A fill between two per-candle series, in `aboveColor` where `a` is over `b`
and `belowColor` where it is under (the Ichimoku cloud). Price pane only.

## Properties

### a

```ts
a: ArrayLike<number>;
```

Source: [types/src/index.ts:1656](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1656)

***

### aboveColor

```ts
aboveColor: VroomColor;
```

Source: [types/src/index.ts:1658](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1658)

***

### b

```ts
b: ArrayLike<number>;
```

Source: [types/src/index.ts:1657](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1657)

***

### belowColor

```ts
belowColor: VroomColor;
```

Source: [types/src/index.ts:1659](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1659)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1661](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1661)

Multiplies both colors' alpha. Default 1.

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1663](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1663)

As `LinePrimitive.shift`.

***

### type

```ts
type: "cloud";
```

Source: [types/src/index.ts:1655](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1655)
