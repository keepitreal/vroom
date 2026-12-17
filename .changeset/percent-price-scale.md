---
"@vroomchart/react": minor
"react-native-vroom-chart": minor
"@vroomchart/core-wasm": minor
"@vroomchart/agent": minor
---

Add a `'percent'` value to `priceScaleMode`. The price axis and the crosshair, price-line and last-price badges read as the change from the first visible candle's close (`+12.5%`, with 0% at that close). The candles keep their linear layout, so switching between linear and percent doesn't move them, and callbacks such as `onCrosshairMove` still report real prices. The agent's `set_chart_display` tool accepts `percent` too.
