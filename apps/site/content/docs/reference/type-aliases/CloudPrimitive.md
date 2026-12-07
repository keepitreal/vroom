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

Source: [types/src/index.ts:1666](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1666)

A fill between two per-candle series, in `aboveColor` where `a` is over `b`
and `belowColor` where it is under (the Ichimoku cloud). Price pane only.

## Properties

### a

```ts
a: ArrayLike<number>;
```

Source: [types/src/index.ts:1668](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1668)

***

### aboveColor

```ts
aboveColor: VroomColor;
```

Source: [types/src/index.ts:1670](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1670)

***

### b

```ts
b: ArrayLike<number>;
```

Source: [types/src/index.ts:1669](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1669)

***

### belowColor

```ts
belowColor: VroomColor;
```

Source: [types/src/index.ts:1671](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1671)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1673](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1673)

Multiplies both colors' alpha. Default 1.

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1675](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1675)

As `LinePrimitive.shift`.

***

### type

```ts
type: "cloud";
```

Source: [types/src/index.ts:1667](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1667)
