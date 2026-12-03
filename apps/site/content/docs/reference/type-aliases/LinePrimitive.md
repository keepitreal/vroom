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

Source: [types/src/index.ts:1526](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1526)

A polyline with one value per candle (NaN for gaps). Works on the price pane
and in sub-panes.

## Properties

### breaks?

```ts
optional breaks?: ArrayLike<number | boolean>;
```

Source: [types/src/index.ts:1536](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1536)

Per candle: truthy starts a new segment at that candle (VWAP's session
resets). Price pane only.

***

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1529](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1529)

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1541](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1541)

Draw each value this many bars to the right (negative: left) of its own
candle, as Ichimoku's leading and lagging spans do. Price pane only.

***

### type

```ts
type: "line";
```

Source: [types/src/index.ts:1527](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1527)

***

### values

```ts
values: ArrayLike<number>;
```

Source: [types/src/index.ts:1528](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1528)

***

### width?

```ts
optional width?: number;
```

Source: [types/src/index.ts:1531](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1531)

Stroke px. Default 1.5.
