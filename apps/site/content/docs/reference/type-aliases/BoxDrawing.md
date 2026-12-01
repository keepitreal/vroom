---
title: "BoxDrawing"
description: "An axis-aligned rectangle whose two opposite corners are points[0] and points[1] (the other two corners are derived)."
---

```ts
type BoxDrawing = DrawingBase & {
  fill?: VroomColor;
  points: [DrawPoint, DrawPoint];
  type: "box";
};
```

Source: [types/src/index.ts:424](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L424)

An axis-aligned rectangle whose two opposite corners are `points[0]` and
`points[1]` (the other two corners are derived).

## Type Declaration

| Name | Type | Description | Source |
| ------ | ------ | ------ | ------ |
| `fill?` | [`VroomColor`](VroomColor.md) | Interior fill, painted beneath the stroke. Omitted, the interior keeps its default tint of the stroke color at 10% alpha. A solid fill hides the candles the box was drawn around, so this usually wants an alpha — as the high byte of an 8-digit hex (`'#5400ce2c'` is a green at 33%), since vroom reads hex as `#aarrggbb`, not CSS `#rrggbbaa`. | [types/src/index.ts:436](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L436) |
| `points` | \[[`DrawPoint`](DrawPoint.md), [`DrawPoint`](DrawPoint.md)\] | Two opposite corners, in data space. | [types/src/index.ts:427](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L427) |
| `type` | `"box"` | - | [types/src/index.ts:425](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L425) |
