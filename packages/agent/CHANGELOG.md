# @vroomchart/agent

## 1.0.0

### Major Changes

- 43bb3b5: Indicators are now TypeScript plugins passed through a single `indicators` prop, drawn by the core's new retained scene API (sub-panes, layers, lines, fills, boxes, labels).

  - **Breaking (`@vroomchart/react`, `react-native-vroom-chart`):** the `rsi`, `macd`, `atr`, `movingAverages`, `vwap`, `bollingerBands`, `ichimoku` and `fairValueGaps` props are removed, along with their config types. Install `@vroomchart/core-indicators` (and `@vroomchart/fair-value-gaps`) and pass `indicators={[ema(21), rsi(), macd()]}`. `volume`, `liquidity` and `footprints` are unchanged. Crosshair events report `indicator.indicatorId` and `readouts` instead of a native indicator kind.
  - **Breaking (`@vroomchart/core-wasm`):** the per-indicator setters, their spec types and `indicatorKind` are removed in favour of the pane and layer API.
  - **Breaking (`@vroomchart/agent`):** `ChartState` holds a serializable `indicators: IndicatorSpec[]` list instead of per-indicator keys and `movingAverages`. Tool names and arguments are unchanged. `useAgentChart` needs `@vroomchart/fair-value-gaps` installed.
  - **New `@vroomchart/core-indicators`:** RSI, MACD, ATR, SMA/EMA, VWAP, Bollinger Bands and Ichimoku as plugins, plus pure `compute*` functions and `fromSpec`.
  - **New `@vroomchart/fair-value-gaps`:** Fair Value Gaps as a plugin, plus `computeFairValueGaps` and `fromSpec`.

  See the [migration guide](https://www.vroomvroom.dev/docs/guides/migrating-indicators).

### Patch Changes

- Updated dependencies [43bb3b5]
  - @vroomchart/core-indicators@0.1.0
  - @vroomchart/fair-value-gaps@0.1.0

## 0.1.0

### Minor Changes

- 9fc0436: New package `@vroomchart/agent` for driving a chart from AI agents: JSON Schema tool definitions (OpenAI, Anthropic, MCP), a validating `applyAction` reducer over a JSON `ChartState`, `describeChart` and `findSwingLevels` for market context, and a `useAgentChart` React hook (`@vroomchart/agent/react`).

  `@vroomchart/react`: the managed-drawing controls on `historyRef` (`add`, `update`, `remove`, `list`) now see their own edits immediately when called several times before a render.
