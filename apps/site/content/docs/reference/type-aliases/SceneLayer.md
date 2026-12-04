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

Source: [types/src/index.ts:1670](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1670)

One group of primitives drawn together.

## Properties

### futureBars?

```ts
optional futureBars?: number;
```

Source: [types/src/index.ts:1681](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1681)

Empty bars this layer draws into past the newest candle (Ichimoku's
displacement). The chart keeps that much room on the right.

***

### id

```ts
id: string;
```

Source: [types/src/index.ts:1672](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1672)

Unique within the indicator.

***

### pane?

```ts
optional pane?: string;
```

Source: [types/src/index.ts:1674](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1674)

A `PaneSpec.id` of this indicator; omit for the price pane.

***

### primitives

```ts
primitives: ScenePrimitive[];
```

Source: [types/src/index.ts:1682](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1682)

***

### slot?

```ts
optional slot?: SceneLayerSlot;
```

Source: [types/src/index.ts:1676](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1676)

Price pane only. Default `'overCandles'`.
