---
title: "Candle"
description: "A single OHLCV bar."
---

```ts
type Candle = {
  close: number;
  high: number;
  low: number;
  open: number;
  timeMs: number;
  volume: number;
};
```

Source: [types/src/index.ts:33](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L33)

A single OHLCV bar. `candles` is an array of these.

## Properties

### close

```ts
close: number;
```

Source: [types/src/index.ts:43](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L43)

Closing price.

***

### high

```ts
high: number;
```

Source: [types/src/index.ts:39](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L39)

Highest price during the bar.

***

### low

```ts
low: number;
```

Source: [types/src/index.ts:41](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L41)

Lowest price during the bar.

***

### open

```ts
open: number;
```

Source: [types/src/index.ts:37](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L37)

Opening price.

***

### timeMs

```ts
timeMs: number;
```

Source: [types/src/index.ts:35](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L35)

Bar open time as Unix epoch milliseconds.

***

### volume

```ts
volume: number;
```

Source: [types/src/index.ts:45](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L45)

Traded volume during the bar.
