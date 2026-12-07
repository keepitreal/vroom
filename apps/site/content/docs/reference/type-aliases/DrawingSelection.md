---
title: "DrawingSelection"
description: "The currently selected drawing and where it sits on screen."
---

```ts
type DrawingSelection = {
  drawing: Drawing;
  rect: DrawingRect;
};
```

Source: [types/src/index.ts:598](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L598)

The currently selected drawing and where it sits on screen.

## Properties

### drawing

```ts
drawing: Drawing;
```

Source: [types/src/index.ts:604](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L604)

The selected drawing. While a drag or reshape is in flight this holds the
last committed geometry — the edit reaches you through `onDrawingChange`
on release — whereas `rect` tracks the shape live.

***

### rect

```ts
rect: DrawingRect;
```

Source: [types/src/index.ts:606](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L606)

The drawing's bounds in CSS px, relative to the chart container.
