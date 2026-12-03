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

Source: [types/src/index.ts:307](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L307)

A time window over the candle data, as Unix epoch milliseconds.

## Properties

### endMs

```ts
endMs: number;
```

Source: [types/src/index.ts:311](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L311)

Window end (inclusive), Unix epoch milliseconds.

***

### startMs

```ts
startMs: number;
```

Source: [types/src/index.ts:309](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L309)

Window start (inclusive), Unix epoch milliseconds.
