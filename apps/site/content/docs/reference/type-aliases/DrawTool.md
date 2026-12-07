---
title: "DrawTool"
description: "Active drawing tool while in draw mode."
---

```ts
type DrawTool = 
  | null
  | "line"
  | "box"
  | "pencil"
  | "path"
  | "long-position"
  | "short-position";
```

Source: [types/src/index.ts:391](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L391)

Active drawing tool while in `draw` mode. `null` draws nothing.
