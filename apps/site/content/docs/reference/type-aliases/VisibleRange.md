---
title: "VisibleRange"
description: "A time window over the candle data, as Unix epoch milliseconds."
---

```ts
type VisibleRange = {
  endMs: number;
  startMs: number;
};
```

Source: [types/src/index.ts:295](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L295)

A time window over the candle data, as Unix epoch milliseconds.

## Properties

### endMs

```ts
endMs: number;
```

Source: [types/src/index.ts:299](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L299)

Window end (inclusive), Unix epoch milliseconds.

***

### startMs

```ts
startMs: number;
```

Source: [types/src/index.ts:297](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L297)

Window start (inclusive), Unix epoch milliseconds.
