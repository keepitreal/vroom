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

Source: [types/src/index.ts:1604](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1604)

A sub-pane an indicator owns, stacked below the price pane.

## Properties

### caption?

```ts
optional caption?: string;
```

Source: [types/src/index.ts:1609](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1609)

Text drawn top-left in the pane, e.g. `'RSI 14'`.

***

### decimals?

```ts
optional decimals?: number;
```

Source: [types/src/index.ts:1614](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1614)

Decimals for the crosshair badge over this pane. Defaults to the price
axis's own formatting.

***

### id

```ts
id: string;
```

Source: [types/src/index.ts:1606](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1606)

Unique within the indicator. Layers target it via `SceneLayer.pane`.

***

### peakLabel?

```ts
optional peakLabel?: boolean;
```

Source: [types/src/index.ts:1619](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1619)

`baseline` panes only: label the fitted peak on the y-axis strip, as the
ATR pane does.

***

### scale

```ts
scale: IndicatorPaneScale;
```

Source: [types/src/index.ts:1607](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1607)
