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

Source: [types/src/index.ts:1639](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1639)

A text label centered vertically on `price`, aligned to the right end of the
time span `startMs`..`endMs`. Set `outsideMs` to place it starting at that
time instead whenever it fits on screen there. Skipped while the span is off
screen. Price pane only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1646](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1646)

***

### endMs

```ts
endMs: number;
```

Source: [types/src/index.ts:1644](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1644)

***

### fontSize?

```ts
optional fontSize?: number;
```

Source: [types/src/index.ts:1648](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1648)

Default: the axis font size.

***

### outsideMs?

```ts
optional outsideMs?: number;
```

Source: [types/src/index.ts:1645](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1645)

***

### price

```ts
price: number;
```

Source: [types/src/index.ts:1642](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1642)

***

### startMs

```ts
startMs: number;
```

Source: [types/src/index.ts:1643](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1643)

***

### text

```ts
text: string;
```

Source: [types/src/index.ts:1641](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1641)

***

### type

```ts
type: "text";
```

Source: [types/src/index.ts:1640](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1640)
