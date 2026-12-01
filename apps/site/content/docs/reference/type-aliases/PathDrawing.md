---
title: "PathDrawing"
description: "A multi-segment path: straight segments through points, in order, ending in an arrowhead on the last vertex."
---

```ts
type PathDrawing = DrawingBase & {
  points: DrawPoint[];
  type: "path";
};
```

Source: [types/src/index.ts:491](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L491)

A multi-segment path: straight segments through `points`, in order, ending in
an arrowhead on the last vertex. Like a pencil stroke it holds a variable
number of points, but every one was placed deliberately (one click each), so
each is an individually draggable handle once the path is committed.

## Type Declaration

| Name | Type | Description | Source |
| ------ | ------ | ------ | ------ |
| `points` | [`DrawPoint`](DrawPoint.md)[] | The path's vertices in draw order (at least 2), in data space. | [types/src/index.ts:494](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L494) |
| `type` | `"path"` | - | [types/src/index.ts:492](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L492) |
