---
title: "PaneSpec"
description: "A sub-pane an indicator owns, stacked below the price pane."
---

```ts
type PaneSpec = {
  caption?: string;
  decimals?: number;
  id: string;
  peakLabel?: boolean;
  scale: IndicatorPaneScale;
};
```

Source: types/src/indicators.ts:28

A sub-pane an indicator owns, stacked below the price pane.

## Properties

### caption?

```ts
optional caption?: string;
```

Source: types/src/indicators.ts:33

Text drawn top-left in the pane, e.g. `'RSI 14'`.

***

### decimals?

```ts
optional decimals?: number;
```

Source: types/src/indicators.ts:38

Decimals for the crosshair badge over this pane. Defaults to the price
axis's own formatting.

***

### id

```ts
id: string;
```

Source: types/src/indicators.ts:30

Unique within the indicator. Layers target it via `SceneLayer.pane`.

***

### peakLabel?

```ts
optional peakLabel?: boolean;
```

Source: types/src/indicators.ts:43

`baseline` panes only: label the fitted peak on the y-axis strip, as the
ATR pane does.

***

### scale

```ts
scale: IndicatorPaneScale;
```

Source: types/src/indicators.ts:31
