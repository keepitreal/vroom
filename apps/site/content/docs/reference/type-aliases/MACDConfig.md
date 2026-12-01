---
title: "MACDConfig"
description: "MACD indicator config."
---

```ts
type MACDConfig = {
  enabled?: boolean;
  fast?: number;
  histogramDownColor?: string | number;
  histogramDownFadingColor?: string | number;
  histogramUpColor?: string | number;
  histogramUpFadingColor?: string | number;
  histogramVisible?: boolean;
  lineColor?: string | number;
  lineVisible?: boolean;
  lineWidth?: number;
  maType?: MAKind;
  signal?: number;
  signalColor?: string | number;
  signalMaType?: MAKind;
  signalVisible?: boolean;
  signalWidth?: number;
  slow?: number;
  source?: MASource;
  zeroLineColor?: string | number;
  zeroLineVisible?: boolean;
};
```

Source: [types/src/index.ts:1430](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1430)

MACD indicator config. Rendered in its own pane below the candles: the gap
between a fast and a slow moving average, a signal line smoothing that gap,
and a histogram of the distance between the two.

Every style field is optional and falls back to the stock look, so an
untouched config renders exactly as it always has.

## Properties

### enabled?

```ts
optional enabled?: boolean;
```

Source: [types/src/index.ts:1432](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1432)

Draw the pane. Default false.

***

### fast?

```ts
optional fast?: number;
```

Source: [types/src/index.ts:1434](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1434)

Fast moving-average length. Default 12.

***

### histogramDownColor?

```ts
optional histogramDownColor?: string | number;
```

Source: [types/src/index.ts:1473](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1473)

Bars below zero still growing away from it. Defaults to `theme.accentBear`.

***

### histogramDownFadingColor?

```ts
optional histogramDownFadingColor?: string | number;
```

Source: [types/src/index.ts:1478](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1478)

Bars below zero rising back toward it. Defaults to `histogramDownColor` at
half opacity.

***

### histogramUpColor?

```ts
optional histogramUpColor?: string | number;
```

Source: [types/src/index.ts:1466](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1466)

Bars above zero that are still growing away from it. Defaults to
`theme.accentBull`. Set all four histogram colors alike for a flat,
single-color histogram.

***

### histogramUpFadingColor?

```ts
optional histogramUpFadingColor?: string | number;
```

Source: [types/src/index.ts:1471](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1471)

Bars above zero that are falling back toward it, i.e. momentum easing.
Defaults to `histogramUpColor` at half opacity.

***

### histogramVisible?

```ts
optional histogramVisible?: boolean;
```

Source: [types/src/index.ts:1460](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1460)

Draw the histogram bars. Default true.

***

### lineColor?

```ts
optional lineColor?: string | number;
```

Source: [types/src/index.ts:1447](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1447)

MACD line color (hex string or packed ARGB number). Default blue.

***

### lineVisible?

```ts
optional lineVisible?: boolean;
```

Source: [types/src/index.ts:1451](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1451)

Draw the MACD line. Default true.

***

### lineWidth?

```ts
optional lineWidth?: number;
```

Source: [types/src/index.ts:1449](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1449)

MACD line stroke width in px. Default 1.5.

***

### maType?

```ts
optional maType?: MAKind;
```

Source: [types/src/index.ts:1442](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1442)

Averaging used for the fast and slow legs ([MAKind](MAKind.md)). Default 'ema'.

***

### signal?

```ts
optional signal?: number;
```

Source: [types/src/index.ts:1438](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1438)

Signal-line length. Default 9.

***

### signalColor?

```ts
optional signalColor?: string | number;
```

Source: [types/src/index.ts:1453](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1453)

Signal line color. Default orange.

***

### signalMaType?

```ts
optional signalMaType?: MAKind;
```

Source: [types/src/index.ts:1444](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1444)

Averaging applied to the MACD series for the signal line. Default 'ema'.

***

### signalVisible?

```ts
optional signalVisible?: boolean;
```

Source: [types/src/index.ts:1457](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1457)

Draw the signal line. Default true.

***

### signalWidth?

```ts
optional signalWidth?: number;
```

Source: [types/src/index.ts:1455](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1455)

Signal line stroke width in px. Default 1.5.

***

### slow?

```ts
optional slow?: number;
```

Source: [types/src/index.ts:1436](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1436)

Slow moving-average length (forced > fast). Default 26.

***

### source?

```ts
optional source?: MASource;
```

Source: [types/src/index.ts:1440](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1440)

Price source for the fast/slow legs ([MASource](MASource.md)). Default 'close'.

***

### zeroLineColor?

```ts
optional zeroLineColor?: string | number;
```

Source: [types/src/index.ts:1481](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1481)

Zero-reference line color. Default gray.

***

### zeroLineVisible?

```ts
optional zeroLineVisible?: boolean;
```

Source: [types/src/index.ts:1483](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1483)

Draw the zero-reference line. Default true.
