---
title: "DrawingDraftControls"
description: "Controls for the drawing being placed, received through drawingRef."
---

```ts
type DrawingDraftControls = {
  cancel(): void;
  finish(): void;
  undoPoint(): void;
};
```

Source: [react-native/src/types.ts:101](https://github.com/keepitreal/vroom/blob/main/packages/react-native/src/types.ts#L101)

Controls for the drawing being placed, received through `drawingRef`.

## Methods

### cancel()

```ts
cancel(): void;
```

Source: [react-native/src/types.ts:111](https://github.com/keepitreal/vroom/blob/main/packages/react-native/src/types.ts#L111)

Drop the drawing in progress and request pan mode through `onModeChange`.

#### Returns

`void`

***

### finish()

```ts
finish(): void;
```

Source: [react-native/src/types.ts:107](https://github.com/keepitreal/vroom/blob/main/packages/react-native/src/types.ts#L107)

Commit the drawing in progress. Ends a path with the points placed so far
(two or more); a line or box with only its first point is dropped.
Requests pan mode through `onModeChange` either way.

#### Returns

`void`

***

### undoPoint()

```ts
undoPoint(): void;
```

Source: [react-native/src/types.ts:109](https://github.com/keepitreal/vroom/blob/main/packages/react-native/src/types.ts#L109)

Remove the most recently placed point. No-op when none are placed.

#### Returns

`void`
