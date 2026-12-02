---
'@vroomchart/react': minor
'react-native-vroom-chart': minor
---

Add `chartRef.current.dismissFootprint()`, which takes down the open footprint badge from code the same way a tap that misses every badge does: the highlight comes off and `onFootprint` fires once with `{ active: false, reason: 'hide' }`. It does nothing, and fires nothing, when no badge is open. Use it when the badge drives UI outside the chart, so clearing that UI clears the badge too.
