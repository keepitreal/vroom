---
title: "Drawing"
description: "A committed drawing."
---

```ts
type Drawing = 
  | LineDrawing
  | BoxDrawing
  | PencilDrawing
  | PathDrawing
  | PositionDrawing;
```

Source: [types/src/index.ts:498](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L498)

A committed drawing. Pass an array of these via the `drawings` prop to render
persisted annotations; the chart appends a new one (via `onDrawingComplete`)
each time the user finishes drawing.

This is a discriminated union on `type` — narrow on it before reading
`points[1]`, since `'pencil'` and `'path'` have variable-length arrays while
`'line'` and `'box'` are always exactly two points.
