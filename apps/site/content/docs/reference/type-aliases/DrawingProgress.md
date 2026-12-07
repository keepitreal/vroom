---
title: "DrawingProgress"
description: "Where the user is in placing a drawing on touch."
---

```ts
type DrawingProgress = {
  pointsPlaced: number;
  tool: NonNullable<DrawTool>;
};
```

Source: [react-native/src/types.ts:96](https://github.com/keepitreal/vroom/blob/main/packages/react-native/src/types.ts#L96)

Where the user is in placing a drawing on touch. Line, box and path place
points one tap at a time at a cursor the user drags into position; a pencil
stroke follows the finger and reports 0 until it is committed.

## Properties

### pointsPlaced

```ts
pointsPlaced: number;
```

Source: [react-native/src/types.ts:100](https://github.com/keepitreal/vroom/blob/main/packages/react-native/src/types.ts#L100)

Points placed so far: 0 or 1 for a line or box, 0+ for a path.

***

### tool

```ts
tool: NonNullable<DrawTool>;
```

Source: [react-native/src/types.ts:98](https://github.com/keepitreal/vroom/blob/main/packages/react-native/src/types.ts#L98)

The tool being used.
