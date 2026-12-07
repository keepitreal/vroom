---
title: "IndicatorPaneScale"
description: "How a sub-pane maps values onto its height."
---

```ts
type IndicatorPaneScale = 
  | {
  max: number;
  min: number;
  mode: "fixed";
}
  | {
  mode: "symmetric";
  pad?: number;
}
  | {
  mode: "baseline";
  pad?: number;
};
```

Source: [types/src/index.ts:1573](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1573)

How a sub-pane maps values onto its height.
  - `fixed` — a fixed `min`..`max` domain (RSI's 0–100).
  - `symmetric` — zero at the middle, fitted to the largest |value| on
    screen (MACD).
  - `baseline` — zero at the bottom, fitted to the largest value on screen
    (ATR).

`pad` is the share of the half-height (symmetric) or height (baseline) the
fitted peak fills. Default 0.85.
