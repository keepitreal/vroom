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

Source: [types/src/index.ts:1604](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1604)

A polyline with one value per candle (NaN for gaps). Works on the price pane
and in sub-panes.

## Properties

### breaks?

```ts
optional breaks?: ArrayLike<number | boolean>;
```

Source: [types/src/index.ts:1614](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1614)

Per candle: truthy starts a new segment at that candle (VWAP's session
resets). Price pane only.

***

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1607](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1607)

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1619](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1619)

Draw each value this many bars to the right (negative: left) of its own
candle, as Ichimoku's leading and lagging spans do. Price pane only.

***

### type

```ts
type: "line";
```

Source: [types/src/index.ts:1605](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1605)

***

### values

```ts
values: ArrayLike<number>;
```

Source: [types/src/index.ts:1606](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1606)

***

### width?

```ts
optional width?: number;
```

Source: [types/src/index.ts:1609](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1609)

Stroke px. Default 1.5.
