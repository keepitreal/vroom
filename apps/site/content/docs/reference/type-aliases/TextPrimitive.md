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

Source: [types/src/index.ts:1742](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1742)

A text label centered vertically on `price`, aligned to the right end of the
time span `startMs`..`endMs`. Set `outsideMs` to place it starting at that
time instead whenever it fits on screen there. Skipped while the span is off
screen. Price pane only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1749](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1749)

***

### endMs

```ts
endMs: number;
```

Source: [types/src/index.ts:1747](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1747)

***

### fontSize?

```ts
optional fontSize?: number;
```

Source: [types/src/index.ts:1751](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1751)

Default: the axis font size.

***

### outsideMs?

```ts
optional outsideMs?: number;
```

Source: [types/src/index.ts:1748](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1748)

***

### price

```ts
price: number;
```

Source: [types/src/index.ts:1745](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1745)

***

### startMs

```ts
startMs: number;
```

Source: [types/src/index.ts:1746](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1746)

***

### text

```ts
text: string;
```

Source: [types/src/index.ts:1744](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1744)

***

### type

```ts
type: "text";
```

Source: [types/src/index.ts:1743](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1743)
