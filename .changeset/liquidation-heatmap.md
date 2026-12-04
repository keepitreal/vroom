---
'@vroomchart/liquidation-heatmap': minor
'@vroomchart/react': minor
---

- Add `@vroomchart/liquidation-heatmap` plugin for 2D time × price liquidation heatmap overlays with horizontal run-length band coalescing, configurable color scales (`viridis`, `magma`, `thermal`, or custom hex stops), percentile outlier capping, and crosshair hover lookup (`lookupLiquidationHeatmapCell`, `createLiquidationHeatmapHoverHandler`).
- Add `point` and `pane` logical pixel coordinates to `CrosshairEvent` in `@vroomchart/react` (matching `FootprintEvent`) so host apps can anchor edge-aware floating tooltips without DOM measurement.
