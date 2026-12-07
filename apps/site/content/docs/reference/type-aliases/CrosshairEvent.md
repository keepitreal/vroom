---
title: "CrosshairEvent"
description: "Payload passed to onCrosshair as the crosshair shows, moves, or hides."
---

```ts
type CrosshairEvent = {
  active: boolean;
  candle: Candle | null;
  indicator:   | {
     indicatorId: string;
     paneId: string;
     value: number;
   }
     | null;
  pane?: PlotRect | null;
  point?:   | {
     x: number;
     y: number;
   }
     | null;
  price: number | null;
  readouts: CrosshairReadout[];
  reason: "show" | "move" | "hide";
  timeMs: number | null;
};
```

Source: [types/src/index.ts:31](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L31)

Payload passed to `onCrosshair` as the crosshair shows, moves, or hides.

## Properties

### active

```ts
active: boolean;
```

Source: [types/src/index.ts:33](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L33)

True while the crosshair is showing; false when it's dismissed.

***

### candle

```ts
candle: Candle | null;
```

Source: [types/src/index.ts:40](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L40)

OHLCV of the candle under the crosshair, or null when inactive. Also null
when the crosshair is parked on a *future* candle-aligned slot in the empty
space ahead of the most recent candle (no candle exists there yet) — use
`timeMs` to read the slot's time in that case.

***

### indicator

```ts
indicator: 
  | {
  indicatorId: string;
  paneId: string;
  value: number;
}
  | null;
```

Source: [types/src/index.ts:61](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L61)

The indicator sub-pane under the crosshair and its value at the horizontal
line (what that pane's badge shows), or null over the price pane. `value`
is in the pane's own units, e.g. RSI on its 0–100 scale.

***

### pane?

```ts
optional pane?: PlotRect | null;
```

Source: [types/src/index.ts:91](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L91)

The plot area the crosshair sits in, for choosing which side of `point` a
floating tooltip fits on (same convention as `FootprintEvent.pane`). Web
only. Null when inactive or over an indicator sub-pane.

***

### point?

```ts
optional point?: 
  | {
  x: number;
  y: number;
}
  | null;
```

Source: [types/src/index.ts:85](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L85)

Crosshair intersection in logical px relative to the chart element's
top-left — anchor a floating tooltip to it (same coordinate space as
`FootprintEvent.badge`). Web only. Null when inactive, unprojected, or
over an indicator sub-pane.

***

### price

```ts
price: number | null;
```

Source: [types/src/index.ts:55](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L55)

Free price at the crosshair's horizontal line (what the price badge shows),
in data space. Null when inactive. Pair with `timeMs` to mirror this
crosshair onto another chart via its `crosshairOverride` prop.

Over a below-chart indicator pane the line isn't at a price level, so this
is the close of the candle under the vertical line instead — null on an
empty future slot.

***

### readouts

```ts
readouts: CrosshairReadout[];
```

Source: [types/src/index.ts:67](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L67)

Each indicator's values at the candle under the crosshair, in `indicators`
order — for a legend. Empty when inactive, on a future slot, or for
indicators without a `readout`.

***

### reason

```ts
reason: "show" | "move" | "hide";
```

Source: [types/src/index.ts:78](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L78)

Why this event fired — lets the host react differently (e.g. haptics):
  'show' — long-press activated the crosshair
  'move' — the crosshair moved: a different candle (time) or a vertical move
           within the same candle (price). Fires on any positional change so
           `price` stays current for cross-chart sync; for a per-candle
           signal (e.g. haptics), dedupe on `timeMs` yourself.
  'hide' — the crosshair was dismissed
The library never plays haptics itself; the host decides.

***

### timeMs

```ts
timeMs: number | null;
```

Source: [types/src/index.ts:45](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L45)

Bar-open time (Unix epoch ms) of the slot the crosshair snaps to, including
future candle-aligned slots past the last candle. Null when inactive.
