---
title: "TextPrimitive"
description: "A text label centered vertically on price, aligned to the right end of the time span startMs..endMs."
---

```ts
type TextPrimitive = {
  color: VroomColor;
  endMs: number;
  fontSize?: number;
  outsideMs?: number;
  price: number;
  startMs: number;
  text: string;
  type: "text";
};
```

Source: [types/src/index.ts:1627](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1627)

A text label centered vertically on `price`, aligned to the right end of the
time span `startMs`..`endMs`. Set `outsideMs` to place it starting at that
time instead whenever it fits on screen there. Skipped while the span is off
screen. Price pane only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1634](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1634)

***

### endMs

```ts
endMs: number;
```

Source: [types/src/index.ts:1632](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1632)

***

### fontSize?

```ts
optional fontSize?: number;
```

Source: [types/src/index.ts:1636](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1636)

Default: the axis font size.

***

### outsideMs?

```ts
optional outsideMs?: number;
```

Source: [types/src/index.ts:1633](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1633)

***

### price

```ts
price: number;
```

Source: [types/src/index.ts:1630](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1630)

***

### startMs

```ts
startMs: number;
```

Source: [types/src/index.ts:1631](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1631)

***

### text

```ts
text: string;
```

Source: [types/src/index.ts:1629](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1629)

***

### type

```ts
type: "text";
```

Source: [types/src/index.ts:1628](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1628)
