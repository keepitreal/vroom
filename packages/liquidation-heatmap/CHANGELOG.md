# @vroomchart/liquidation-heatmap

## 0.1.1

### Patch Changes

- b0e078c: Add configurable `intensityScale` (`'log'` | `'sqrt'` | `'linear'`, default `'log'`) and `opacityGamma` (default `1`, linear opacity with `0.14`–`0.72` bounds) so client apps can control heatmap shading and colors directly.

## 0.1.0

### Minor Changes

- 671f9ac: - Add `@vroomchart/liquidation-heatmap` plugin for 2D time × price liquidation heatmap overlays with horizontal run-length band coalescing, configurable color scales (`viridis`, `magma`, `thermal`, or custom hex stops), percentile outlier capping, and crosshair hover lookup (`lookupLiquidationHeatmapCell`, `createLiquidationHeatmapHoverHandler`).
  - Add `point` and `pane` logical pixel coordinates to `CrosshairEvent` in `@vroomchart/react` (matching `FootprintEvent`) so host apps can anchor edge-aware floating tooltips without DOM measurement.
