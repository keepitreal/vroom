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

Source: [types/src/index.ts:1579](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1579)

A sub-pane an indicator owns, stacked below the price pane.

## Properties

### caption?

```ts
optional caption?: string;
```

Source: [types/src/index.ts:1584](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1584)

Text drawn top-left in the pane, e.g. `'RSI 14'`.

***

### decimals?

```ts
optional decimals?: number;
```

Source: [types/src/index.ts:1589](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1589)

Decimals for the crosshair badge over this pane. Defaults to the price
axis's own formatting.

***

### id

```ts
id: string;
```

Source: [types/src/index.ts:1581](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1581)

Unique within the indicator. Layers target it via `SceneLayer.pane`.

***

### peakLabel?

```ts
optional peakLabel?: boolean;
```

Source: [types/src/index.ts:1594](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1594)

`baseline` panes only: label the fitted peak on the y-axis strip, as the
ATR pane does.

***

### scale

```ts
scale: IndicatorPaneScale;
```

Source: [types/src/index.ts:1582](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1582)
