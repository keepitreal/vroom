---
title: "IndicatorReadout"
description: "One value for the legend or crosshair readout."
---

```ts
type IndicatorReadout = {
  color?: VroomColor;
  label: string;
  value: number | null;
};
```

Source: [types/src/index.ts:1687](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1687)

One value for the legend or crosshair readout.

## Properties

### color?

```ts
optional color?: VroomColor;
```

Source: [types/src/index.ts:1691](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1691)

***

### label

```ts
label: string;
```

Source: [types/src/index.ts:1688](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1688)

***

### value

```ts
value: number | null;
```

Source: [types/src/index.ts:1690](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1690)

Null where the series is undefined (warmup).
