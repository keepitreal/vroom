---
'@vroomchart/core-wasm': patch
'react-native-vroom-chart': patch
'@vroomchart/react': patch
---

Footprints join the loading reveal instead of popping in at their final spots when the data lands. Each badge rides its bar out of the loading line, centered on the line in line mode and over the growing candle otherwise, and fades in as the line resolves at its bar, centre first like the candles.
