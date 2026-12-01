---
title: "CrosshairReadout"
description: "An indicator's values at the crosshair's candle."
---

```ts
type CrosshairReadout = {
  indicatorId: string;
  values: IndicatorReadout[];
};
```

Source: [types/src/index.ts:49](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L49)

An indicator's values at the crosshair's candle.

## Properties

### indicatorId

```ts
indicatorId: string;
```

Source: [types/src/index.ts:51](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L51)

The `VroomIndicator.id` they belong to.

***

### values

```ts
values: IndicatorReadout[];
```

Source: [types/src/index.ts:52](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L52)
