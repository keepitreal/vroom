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

Source: [types/src/index.ts:320](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L320)

A time window over the candle data, as Unix epoch milliseconds.

## Properties

### endMs

```ts
endMs: number;
```

Source: [types/src/index.ts:324](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L324)

Window end (inclusive), Unix epoch milliseconds.

***

### startMs

```ts
startMs: number;
```

Source: [types/src/index.ts:322](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L322)

Window start (inclusive), Unix epoch milliseconds.
