---
"@vroomchart/liquidation-heatmap": patch
---

Add configurable `intensityScale` (`'log'` | `'sqrt'` | `'linear'`, default `'log'`) and linear tier opacity (`0.14`–`0.72` default) so mid-tier liquidation clusters remain readable when heavy-tailed outlier bins dominate the ceiling.
