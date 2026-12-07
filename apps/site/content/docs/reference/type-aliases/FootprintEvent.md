---
title: "FootprintEvent"
description: "Fired when the pointer enters, moves between, or leaves footprint badges (on touch platforms, when one is tapped or dismissed)."
---

```ts
type FootprintEvent = {
  active: boolean;
  badge:   | {
     radius: number;
     x: number;
     y: number;
   }
     | null;
  footprints: Footprint[];
  pane: PlotRect | null;
  reason: "show" | "move" | "hide";
  side: FootprintSide | "both" | null;
  timeMs: number | null;
};
```

Source: [types/src/index.ts:990](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L990)

Fired when the pointer enters, moves between, or leaves footprint badges (on
touch platforms, when one is tapped or dismissed).

The chart draws no tooltip of its own — this event is the hook for yours.
Position your UI off `badge` and `pane`, both in the same coordinate space as
the chart element, and fill it from `footprints`.

Panning or zooming fires a `'hide'`, since the bar the badge belongs to has
moved: you don't need your own gesture listener to take the tooltip down.

## Properties

### active

```ts
active: boolean;
```

Source: [types/src/index.ts:992](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L992)

True while a badge is hovered/tapped; false when it's dismissed.

***

### badge

```ts
badge: 
  | {
  radius: number;
  x: number;
  y: number;
}
  | null;
```

Source: [types/src/index.ts:1019](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1019)

The badge's center and radius in logical px relative to the chart element's
top-left — anchor your tooltip to it. Null when inactive.

***

### footprints

```ts
footprints: Footprint[];
```

Source: [types/src/index.ts:1014](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1014)

Every footprint bucketed into that candle, *both* sides, ascending by
`timeMs`. Empty when inactive. Filter on `side` to show only the hovered
badge's trades, or render the whole bar's activity at once.

***

### pane

```ts
pane: PlotRect | null;
```

Source: [types/src/index.ts:1031](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1031)

The plot area the badge sits in, for choosing which side of it your tooltip
fits on. Null when inactive (there is nothing to place).

Only you know how big your tooltip is, so the chart reports the rect rather
than picking a side:

```ts
const fitsRight = badge.x + badge.radius + 8 + width <= pane.right;
```

***

### reason

```ts
reason: "show" | "move" | "hide";
```

Source: [types/src/index.ts:1001](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1001)

Why this event fired:
  'show' — a badge became hovered/tapped from nothing
  'move' — the pointer moved to a *different* badge without leaving in between
  'hide' — the badge was dismissed: the pointer left (or a tap missed), the
           chart was panned or zoomed out from under it, or the crosshair
           took the pane over

***

### side

```ts
side: FootprintSide | "both" | null;
```

Source: [types/src/index.ts:1006](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1006)

Which badge: `'buy'` or `'sell'` for a candle holding one side, `'both'` for
the combined badge on a candle holding buys and sells. Null when inactive.

***

### timeMs

```ts
timeMs: number | null;
```

Source: [types/src/index.ts:1008](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1008)

Bar-open time (epoch ms) of the candle the badge sits on. Null when inactive.
