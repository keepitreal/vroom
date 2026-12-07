---
title: "ChartMode"
description: "Chart interaction mode."
---

```ts
type ChartMode = "pan" | "draw";
```

Source: [types/src/index.ts:320](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L320)

Chart interaction mode.
  'pan'  — default: drag to pan, pinch/wheel to zoom, hover/long-press crosshair.
  'draw' — left-clicks place drawing points; panning/zooming are suppressed.
