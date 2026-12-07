---
title: "PositionDrawing"
description: "A long or short position projection: a reward zone from the entry to the outermost target and a risk zone from the entry to the outermost stop, spanning points[0].timeMs to points[1].timeMs."
---

```ts
type PositionDrawing = DrawingBase & {
  lossFill?: VroomColor;
  points: [DrawPoint, DrawPoint];
  profitFill?: VroomColor;
  side: "long" | "short";
  stops: number[];
  targets: number[];
  type: "position";
};
```

Source: [types/src/index.ts:530](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L530)

A long or short position projection: a reward zone from the entry to the
outermost target and a risk zone from the entry to the outermost stop,
spanning `points[0].timeMs` to `points[1].timeMs`.

vroom draws only the zones, the dividers between levels and the grab
handles. Labels (TP/SL, open P&L, risk/reward) are the host's to render,
positioned from [PositionLayout](PositionLayout.md) via `onPositionLayout`.

Targets sit on the profit side of the entry (above it for a long, below for
a short) and stops on the loss side, each list ordered from the entry
outward. The chart keeps edits within these rules.

## Type Declaration

| Name | Type | Description | Source |
| ------ | ------ | ------ | ------ |
| `lossFill?` | [`VroomColor`](VroomColor.md) | Risk zone fill. Default a translucent red. | [types/src/index.ts:551](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L551) |
| `points` | \[[`DrawPoint`](DrawPoint.md), [`DrawPoint`](DrawPoint.md)\] | The left and right ends of the entry line. Both carry the entry price; `points[0].price` is the one the chart reads. | [types/src/index.ts:537](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L537) |
| `profitFill?` | [`VroomColor`](VroomColor.md) | Reward zone fill. Default a translucent green. | [types/src/index.ts:549](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L549) |
| `side` | `"long"` \| `"short"` | - | [types/src/index.ts:532](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L532) |
| `stops` | `number`[] | Stop-loss prices, nearest the entry first (at least one). The last one is the risk zone's outer edge; each one before it draws a divider. | [types/src/index.ts:547](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L547) |
| `targets` | `number`[] | Take-profit prices, nearest the entry first (at least one). The last one is the reward zone's outer edge; each one before it draws a divider. | [types/src/index.ts:542](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L542) |
| `type` | `"position"` | - | [types/src/index.ts:531](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L531) |
