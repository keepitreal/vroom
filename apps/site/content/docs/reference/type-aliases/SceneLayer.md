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

Source: [types/src/index.ts:1648](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1648)

One group of primitives drawn together.

## Properties

### futureBars?

```ts
optional futureBars?: number;
```

Source: [types/src/index.ts:1659](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1659)

Empty bars this layer draws into past the newest candle (Ichimoku's
displacement). The chart keeps that much room on the right.

***

### id

```ts
id: string;
```

Source: [types/src/index.ts:1650](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1650)

Unique within the indicator.

***

### pane?

```ts
optional pane?: string;
```

Source: [types/src/index.ts:1652](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1652)

A `PaneSpec.id` of this indicator; omit for the price pane.

***

### primitives

```ts
primitives: ScenePrimitive[];
```

Source: [types/src/index.ts:1660](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1660)

***

### slot?

```ts
optional slot?: SceneLayerSlot;
```

Source: [types/src/index.ts:1654](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1654)

Price pane only. Default `'overCandles'`.
