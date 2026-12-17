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

Source: [types/src/index.ts:571](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L571)

Where a position drawing sits on screen, for rendering its labels. All
coordinates are CSS px relative to the chart container.

## Properties

### dragging

```ts
dragging: boolean;
```

Source: [types/src/index.ts:591](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L591)

True while the user is dragging or resizing this position.

***

### drawing

```ts
drawing: PositionDrawing;
```

Source: [types/src/index.ts:578](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L578)

The position's geometry as currently painted. While a drag or resize is in
flight this is the live geometry, ahead of `onDrawingChange` on release.

***

### entry

```ts
entry: PositionLevel;
```

Source: [types/src/index.ts:584](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L584)

The entry (breakeven) line.

***

### id

```ts
id: string;
```

Source: [types/src/index.ts:572](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L572)

***

### left

```ts
left: number;
```

Source: [types/src/index.ts:580](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L580)

Left edge x (the entry time).

***

### right

```ts
right: number;
```

Source: [types/src/index.ts:582](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L582)

Right edge x.

***

### selected

```ts
selected: boolean;
```

Source: [types/src/index.ts:589](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L589)

***

### side

```ts
side: "long" | "short";
```

Source: [types/src/index.ts:573](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L573)

***

### stops

```ts
stops: PositionLevel[];
```

Source: [types/src/index.ts:588](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L588)

Stop-loss lines, nearest the entry first.

***

### targets

```ts
targets: PositionLevel[];
```

Source: [types/src/index.ts:586](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L586)

Take-profit lines, nearest the entry first.
