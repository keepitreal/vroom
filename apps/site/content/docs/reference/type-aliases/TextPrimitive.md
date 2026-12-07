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

Source: [types/src/index.ts:1717](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1717)

A text label centered vertically on `price`, aligned to the right end of the
time span `startMs`..`endMs`. Set `outsideMs` to place it starting at that
time instead whenever it fits on screen there. Skipped while the span is off
screen. Price pane only.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1724](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1724)

***

### endMs

```ts
endMs: number;
```

Source: [types/src/index.ts:1722](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1722)

***

### fontSize?

```ts
optional fontSize?: number;
```

Source: [types/src/index.ts:1726](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1726)

Default: the axis font size.

***

### outsideMs?

```ts
optional outsideMs?: number;
```

Source: [types/src/index.ts:1723](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1723)

***

### price

```ts
price: number;
```

Source: [types/src/index.ts:1720](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1720)

***

### startMs

```ts
startMs: number;
```

Source: [types/src/index.ts:1721](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1721)

***

### text

```ts
text: string;
```

Source: [types/src/index.ts:1719](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1719)

***

### type

```ts
type: "text";
```

Source: [types/src/index.ts:1718](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1718)
