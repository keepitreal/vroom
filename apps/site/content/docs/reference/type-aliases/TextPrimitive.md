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

Source: types/src/indicators.ts:166

A text label centered vertically on `price`, aligned to the right end of the
time span `startMs`..`endMs`. Set `outsideMs` to place it starting at that
time instead whenever it fits on screen there. Skipped while the span is off
screen. Price pane only.

## Properties

### color

```ts
color: VroomColor;
```

Source: types/src/indicators.ts:173

***

### endMs

```ts
endMs: number;
```

Source: types/src/indicators.ts:171

***

### fontSize?

```ts
optional fontSize?: number;
```

Source: types/src/indicators.ts:175

Default: the axis font size.

***

### outsideMs?

```ts
optional outsideMs?: number;
```

Source: types/src/indicators.ts:172

***

### price

```ts
price: number;
```

Source: types/src/indicators.ts:169

***

### startMs

```ts
startMs: number;
```

Source: types/src/indicators.ts:170

***

### text

```ts
text: string;
```

Source: types/src/indicators.ts:168

***

### type

```ts
type: "text";
```

Source: types/src/indicators.ts:167
