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

Source: [types/src/index.ts:1729](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1729)

A text label centered vertically on `price`, aligned to the right end of the
time span `startMs`..`endMs`. Set `outsideMs` to place it starting at that
time instead whenever it fits on screen there. Skipped while the span is off
screen. Price pane only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1736](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1736)

***

### endMs

```ts
endMs: number;
```

Source: [types/src/index.ts:1734](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1734)

***

### fontSize?

```ts
optional fontSize?: number;
```

Source: [types/src/index.ts:1738](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1738)

Default: the axis font size.

***

### outsideMs?

```ts
optional outsideMs?: number;
```

Source: [types/src/index.ts:1735](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1735)

***

### price

```ts
price: number;
```

Source: [types/src/index.ts:1732](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1732)

***

### startMs

```ts
startMs: number;
```

Source: [types/src/index.ts:1733](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1733)

***

### text

```ts
text: string;
```

Source: [types/src/index.ts:1731](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1731)

***

### type

```ts
type: "text";
```

Source: [types/src/index.ts:1730](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1730)
