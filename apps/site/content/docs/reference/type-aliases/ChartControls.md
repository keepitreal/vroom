---
title: "ChartControls"
description: "Programmatic controls for a mounted chart, received through the chartRef prop."
---

```ts
type ChartControls = {
  dismissFootprint(): void;
  scrollToLatest(options?): void;
};
```

Source: [types/src/index.ts:374](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L374)

Programmatic controls for a mounted chart, received through the `chartRef`
prop.

## Methods

### dismissFootprint()

```ts
dismissFootprint(): void;
```

Source: [types/src/index.ts:360](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L360)

Dismiss the open footprint badge, as a tap that misses every badge does:
the highlight comes off and `onFootprint` fires once with
`{ active: false, reason: 'hide' }`. A no-op, with no event, when no badge
is open.

For a host whose badge drives UI outside the chart, such as a list filtered
to the tapped candle's trades, so clearing that UI can clear the badge too.

#### Returns

`void`

***

### scrollToLatest()

```ts
scrollToLatest(options?): void;
```

Source: [types/src/index.ts:385](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L385)

Scroll back so the newest candle sits at the right edge, keeping the
current zoom. The price axis returns to auto-fit, so a range the user
dragged is dropped and the candles refit vertically as the view travels
(easing under `autoscaleY`). A pan, pinch or wheel during the glide takes
over from it. Fires `onViewportChange` once the view lands.

Pair with `onAwayFromLatestChange` to show your own "back to latest"
button only while the user is reading history.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `options?` | [`ScrollToLatestOptions`](ScrollToLatestOptions.md) |

#### Returns

`void`
