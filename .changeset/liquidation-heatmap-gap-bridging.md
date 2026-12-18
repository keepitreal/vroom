---
'@vroomchart/liquidation-heatmap': patch
---

Bridge short gaps between heatmap columns via `maxGapMultiplier` (default `6`) so brief collection gaps and timestamp jitter do not create vertical seams or break horizontal band coalescing.
