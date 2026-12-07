---
"@vroomchart/react": minor
"@vroomchart/core-wasm": minor
"react-native-vroom-chart": minor
"@vroomchart/agent": patch
---

Add long and short position tools, a TradingView-style risk/reward projection.

- **`@vroomchart/react`:** `tool="long-position"` or `"short-position"` places a `PositionDrawing` with one click. Its handles reshape the entry, the end time and each take-profit and stop-loss level, and pressing anywhere on the body drags it. Positions support several targets and stops; inner levels draw dividers. vroom draws only the zones and handles. The new `onPositionLayout` prop reports each position's live screen geometry so the host can render its labels and P&L.
- **`@vroomchart/core-wasm`:** drawing kind 4 (position), with `levels`, `targetCount` and `lossFill` on `DrawingSpec`, plus `setPositionGeometry` and the `DRAW_PART_TARGET` / `DRAW_PART_STOP` hit-test parts.
- **`react-native-vroom-chart`:** positions passed through `drawings` render. Placing and editing them is web only for now.
- **`@vroomchart/agent`:** `update_drawing` refuses positions rather than corrupting them.
