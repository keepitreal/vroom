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

Source: [types/src/index.ts:1760](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1760)

One group of primitives drawn together.

## Properties

### futureBars?

```ts
optional futureBars?: number;
```

Source: [types/src/index.ts:1771](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1771)

Empty bars this layer draws into past the newest candle (Ichimoku's
displacement). The chart keeps that much room on the right.

***

### id

```ts
id: string;
```

Source: [types/src/index.ts:1762](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1762)

Unique within the indicator.

***

### pane?

```ts
optional pane?: string;
```

Source: [types/src/index.ts:1764](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1764)

A `PaneSpec.id` of this indicator; omit for the price pane.

***

### primitives

```ts
primitives: ScenePrimitive[];
```

Source: [types/src/index.ts:1772](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1772)

***

### slot?

```ts
optional slot?: SceneLayerSlot;
```

Source: [types/src/index.ts:1766](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1766)

Price pane only. Default `'overCandles'`.
