---
title: "PencilDrawing"
description: "A freehand pencil stroke: an open path through points, in order."
---

```ts
type PencilDrawing = DrawingBase & {
  points: DrawPoint[];
  type: "pencil";
};
```

Source: [types/src/index.ts:471](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L471)

A freehand pencil stroke: an open path through `points`, in order. Unlike the
other tools a stroke has a variable number of points, and once committed it
can only be translated — never reshaped.

## Type Declaration

| Name | Type | Description | Source |
| ------ | ------ | ------ | ------ |
| `points` | [`DrawPoint`](DrawPoint.md)[] | The path's points in draw order (at least 2), in data space. | [types/src/index.ts:474](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L474) |
| `type` | `"pencil"` | - | [types/src/index.ts:472](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L472) |
