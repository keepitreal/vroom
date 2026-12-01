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

Source: types/src/indicators.ts:197

One group of primitives drawn together.

## Properties

### futureBars?

```ts
optional futureBars?: number;
```

Source: types/src/indicators.ts:208

Empty bars this layer draws into past the newest candle (Ichimoku's
displacement). The chart keeps that much room on the right.

***

### id

```ts
id: string;
```

Source: types/src/indicators.ts:199

Unique within the indicator.

***

### pane?

```ts
optional pane?: string;
```

Source: types/src/indicators.ts:201

A `PaneSpec.id` of this indicator; omit for the price pane.

***

### primitives

```ts
primitives: ScenePrimitive[];
```

Source: types/src/indicators.ts:209

***

### slot?

```ts
optional slot?: SceneLayerSlot;
```

Source: types/src/indicators.ts:203

Price pane only. Default `'overCandles'`.
