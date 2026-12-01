---
title: "SceneLayerSlot"
description: "Where a price-pane layer sits in the chart's z-order: - underCandles — behind the candles (bands, clouds, boxes)."
---

```ts
type SceneLayerSlot = "underCandles" | "overCandles" | "labels";
```

Source: types/src/indicators.ts:194

Where a price-pane layer sits in the chart's z-order:
  - `underCandles` — behind the candles (bands, clouds, boxes).
  - `overCandles` — over them (lines). The default.
  - `labels` — over everything on the price pane, axis labels included.
