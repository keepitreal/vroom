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

Source: [types/src/index.ts:1617](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1617)

A polyline with one value per candle (NaN for gaps). Works on the price pane
and in sub-panes.

## Properties

### breaks?

```ts
optional breaks?: ArrayLike<number | boolean>;
```

Source: [types/src/index.ts:1627](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1627)

Per candle: truthy starts a new segment at that candle (VWAP's session
resets). Price pane only.

***

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1620](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1620)

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1632](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1632)

Draw each value this many bars to the right (negative: left) of its own
candle, as Ichimoku's leading and lagging spans do. Price pane only.

***

### type

```ts
type: "line";
```

Source: [types/src/index.ts:1618](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1618)

***

### values

```ts
values: ArrayLike<number>;
```

Source: [types/src/index.ts:1619](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1619)

***

### width?

```ts
optional width?: number;
```

Source: [types/src/index.ts:1622](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1622)

Stroke px. Default 1.5.
