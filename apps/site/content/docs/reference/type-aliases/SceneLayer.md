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

Source: [types/src/index.ts:1748](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1748)

One group of primitives drawn together.

## Properties

### futureBars?

```ts
optional futureBars?: number;
```

Source: [types/src/index.ts:1759](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1759)

Empty bars this layer draws into past the newest candle (Ichimoku's
displacement). The chart keeps that much room on the right.

***

### id

```ts
id: string;
```

Source: [types/src/index.ts:1750](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1750)

Unique within the indicator.

***

### pane?

```ts
optional pane?: string;
```

Source: [types/src/index.ts:1752](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1752)

A `PaneSpec.id` of this indicator; omit for the price pane.

***

### primitives

```ts
primitives: ScenePrimitive[];
```

Source: [types/src/index.ts:1760](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1760)

***

### slot?

```ts
optional slot?: SceneLayerSlot;
```

Source: [types/src/index.ts:1754](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1754)

Price pane only. Default `'overCandles'`.
