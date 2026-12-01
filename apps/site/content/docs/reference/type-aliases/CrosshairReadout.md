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

Source: [types/src/index.ts:24](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L24)

An indicator's values at the crosshair's candle.

## Properties

### indicatorId

```ts
indicatorId: string;
```

Source: [types/src/index.ts:26](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L26)

The `VroomIndicator.id` they belong to.

***

### values

```ts
values: IndicatorReadout[];
```

Source: [types/src/index.ts:27](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L27)
