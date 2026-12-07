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

Source: [types/src/index.ts:585](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L585)

The currently selected drawing and where it sits on screen.

## Properties

### drawing

```ts
drawing: Drawing;
```

Source: [types/src/index.ts:591](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L591)

The selected drawing. While a drag or reshape is in flight this holds the
last committed geometry — the edit reaches you through `onDrawingChange`
on release — whereas `rect` tracks the shape live.

***

### rect

```ts
rect: DrawingRect;
```

Source: [types/src/index.ts:593](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L593)

The drawing's bounds in CSS px, relative to the chart container.
