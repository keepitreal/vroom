---
title: "PositionLayout"
description: "Where a position drawing sits on screen, for rendering its labels."
---

```ts
type PositionLayout = {
  dragging: boolean;
  drawing: PositionDrawing;
  entry: PositionLevel;
  id: string;
  left: number;
  right: number;
  selected: boolean;
  side: "long" | "short";
  stops: PositionLevel[];
  targets: PositionLevel[];
};
```

Source: [types/src/index.ts:553](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L553)

Where a position drawing sits on screen, for rendering its labels. All
coordinates are CSS px relative to the chart container.

## Properties

### dragging

```ts
dragging: boolean;
```

Source: [types/src/index.ts:573](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L573)

True while the user is dragging or resizing this position.

***

### drawing

```ts
drawing: PositionDrawing;
```

Source: [types/src/index.ts:560](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L560)

The position's geometry as currently painted. While a drag or resize is in
flight this is the live geometry, ahead of `onDrawingChange` on release.

***

### entry

```ts
entry: PositionLevel;
```

Source: [types/src/index.ts:566](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L566)

The entry (breakeven) line.

***

### id

```ts
id: string;
```

Source: [types/src/index.ts:554](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L554)

***

### left

```ts
left: number;
```

Source: [types/src/index.ts:562](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L562)

Left edge x (the entry time).

***

### right

```ts
right: number;
```

Source: [types/src/index.ts:564](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L564)

Right edge x.

***

### selected

```ts
selected: boolean;
```

Source: [types/src/index.ts:571](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L571)

***

### side

```ts
side: "long" | "short";
```

Source: [types/src/index.ts:555](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L555)

***

### stops

```ts
stops: PositionLevel[];
```

Source: [types/src/index.ts:570](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L570)

Stop-loss lines, nearest the entry first.

***

### targets

```ts
targets: PositionLevel[];
```

Source: [types/src/index.ts:568](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L568)

Take-profit lines, nearest the entry first.
