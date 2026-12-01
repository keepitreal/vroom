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

Source: [types/src/index.ts:1617](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1617)

A text label centered vertically on `price`, aligned to the right end of the
time span `startMs`..`endMs`. Set `outsideMs` to place it starting at that
time instead whenever it fits on screen there. Skipped while the span is off
screen. Price pane only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1624](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1624)

***

### endMs

```ts
endMs: number;
```

Source: [types/src/index.ts:1622](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1622)

***

### fontSize?

```ts
optional fontSize?: number;
```

Source: [types/src/index.ts:1626](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1626)

Default: the axis font size.

***

### outsideMs?

```ts
optional outsideMs?: number;
```

Source: [types/src/index.ts:1623](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1623)

***

### price

```ts
price: number;
```

Source: [types/src/index.ts:1620](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1620)

***

### startMs

```ts
startMs: number;
```

Source: [types/src/index.ts:1621](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1621)

***

### text

```ts
text: string;
```

Source: [types/src/index.ts:1619](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1619)

***

### type

```ts
type: "text";
```

Source: [types/src/index.ts:1618](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1618)
