---
'@vroomchart/core-wasm': patch
'react-native-vroom-chart': patch
'@vroomchart/react': patch
---

Footprints join the loading reveal instead of popping in at their final spots when the data lands. Each badge rides its bar out of the loading line, centered on the line in line mode and over the growing candle otherwise, while the badges fade and spring up from nothing one after another from left to right, all of them in before the line has finished.
