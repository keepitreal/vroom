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

Source: [types/src/index.ts:1773](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1773)

One group of primitives drawn together.

## Properties

### futureBars?

```ts
optional futureBars?: number;
```

Source: [types/src/index.ts:1784](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1784)

Empty bars this layer draws into past the newest candle (Ichimoku's
displacement). The chart keeps that much room on the right.

***

### id

```ts
id: string;
```

Source: [types/src/index.ts:1775](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1775)

Unique within the indicator.

***

### pane?

```ts
optional pane?: string;
```

Source: [types/src/index.ts:1777](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1777)

A `PaneSpec.id` of this indicator; omit for the price pane.

***

### primitives

```ts
primitives: ScenePrimitive[];
```

Source: [types/src/index.ts:1785](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1785)

***

### slot?

```ts
optional slot?: SceneLayerSlot;
```

Source: [types/src/index.ts:1779](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1779)

Price pane only. Default `'overCandles'`.
