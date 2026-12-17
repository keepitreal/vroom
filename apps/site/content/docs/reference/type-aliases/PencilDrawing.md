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

Source: [types/src/index.ts:489](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L489)

A freehand pencil stroke: an open path through `points`, in order. Unlike the
other tools a stroke has a variable number of points, and once committed it
can only be translated — never reshaped.

## Type Declaration

| Name | Type | Description | Source |
| ------ | ------ | ------ | ------ |
| `points` | [`DrawPoint`](DrawPoint.md)[] | The path's points in draw order (at least 2), in data space. | [types/src/index.ts:492](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L492) |
| `type` | `"pencil"` | - | [types/src/index.ts:490](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L490) |
