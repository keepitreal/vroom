---
title: "SceneLayer"
description: "One group of primitives drawn together."
---

```ts
type SceneLayer = {
  futureBars?: number;
  id: string;
  pane?: string;
  primitives: ScenePrimitive[];
  slot?: SceneLayerSlot;
};
```

Source: [types/src/index.ts:1761](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1761)

One group of primitives drawn together.

## Properties

### futureBars?

```ts
optional futureBars?: number;
```

Source: [types/src/index.ts:1772](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1772)

Empty bars this layer draws into past the newest candle (Ichimoku's
displacement). The chart keeps that much room on the right.

***

### id

```ts
id: string;
```

Source: [types/src/index.ts:1763](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1763)

Unique within the indicator.

***

### pane?

```ts
optional pane?: string;
```

Source: [types/src/index.ts:1765](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1765)

A `PaneSpec.id` of this indicator; omit for the price pane.

***

### primitives

```ts
primitives: ScenePrimitive[];
```

Source: [types/src/index.ts:1773](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1773)

***

### slot?

```ts
optional slot?: SceneLayerSlot;
```

Source: [types/src/index.ts:1767](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1767)

Price pane only. Default `'overCandles'`.
