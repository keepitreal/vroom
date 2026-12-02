---
title: "LineDrawing"
description: "A two-point trendline from points[0] to points[1]."
---

```ts
type LineDrawing = DrawingBase & {
  points: [DrawPoint, DrawPoint];
  type: "line";
};
```

Source: [types/src/index.ts:434](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L434)

A two-point trendline from `points[0]` to `points[1]`.

## Type Declaration

| Name | Type | Description | Source |
| ------ | ------ | ------ | ------ |
| `points` | \[[`DrawPoint`](DrawPoint.md), [`DrawPoint`](DrawPoint.md)\] | The two endpoints, in data space. | [types/src/index.ts:437](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L437) |
| `type` | `"line"` | - | [types/src/index.ts:435](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L435) |
