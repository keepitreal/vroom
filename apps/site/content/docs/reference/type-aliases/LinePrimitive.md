---
title: "LinePrimitive"
description: "A polyline with one value per candle (NaN for gaps)."
---

```ts
type LinePrimitive = {
  breaks?: ArrayLike<number | boolean>;
  color: VroomColor;
  shift?: number;
  type: "line";
  values: ArrayLike<number>;
  width?: number;
};
```

Source: [types/src/index.ts:1514](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1514)

A polyline with one value per candle (NaN for gaps). Works on the price pane
and in sub-panes.

## Properties

### breaks?

```ts
optional breaks?: ArrayLike<number | boolean>;
```

Source: [types/src/index.ts:1524](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1524)

Per candle: truthy starts a new segment at that candle (VWAP's session
resets). Price pane only.

***

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1517](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1517)

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1529](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1529)

Draw each value this many bars to the right (negative: left) of its own
candle, as Ichimoku's leading and lagging spans do. Price pane only.

***

### type

```ts
type: "line";
```

Source: [types/src/index.ts:1515](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1515)

***

### values

```ts
values: ArrayLike<number>;
```

Source: [types/src/index.ts:1516](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1516)

***

### width?

```ts
optional width?: number;
```

Source: [types/src/index.ts:1519](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1519)

Stroke px. Default 1.5.
