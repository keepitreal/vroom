---
"@vroomchart/liquidation-heatmap": patch
---

Add configurable `intensityScale` (`'sqrt'` | `'log'` | `'linear'`, default `'sqrt'`) for sub-linear liquidation intensity mapping so mid-tier clusters remain readable when heavy-tailed outlier bins dominate the ceiling.
