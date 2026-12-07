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

Source: [types/src/index.ts:1616](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1616)

A polyline with one value per candle (NaN for gaps). Works on the price pane
and in sub-panes.

## Properties

### breaks?

```ts
optional breaks?: ArrayLike<number | boolean>;
```

Source: [types/src/index.ts:1626](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1626)

Per candle: truthy starts a new segment at that candle (VWAP's session
resets). Price pane only.

***

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1619](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1619)

***

### shift?

```ts
optional shift?: number;
```

Source: [types/src/index.ts:1631](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1631)

Draw each value this many bars to the right (negative: left) of its own
candle, as Ichimoku's leading and lagging spans do. Price pane only.

***

### type

```ts
type: "line";
```

Source: [types/src/index.ts:1617](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1617)

***

### values

```ts
values: ArrayLike<number>;
```

Source: [types/src/index.ts:1618](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1618)

***

### width?

```ts
optional width?: number;
```

Source: [types/src/index.ts:1621](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1621)

Stroke px. Default 1.5.
