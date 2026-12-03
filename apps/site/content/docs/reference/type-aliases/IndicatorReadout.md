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

Source: [types/src/index.ts:1709](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1709)

One value for the legend or crosshair readout.

## Properties

### color?

```ts
optional color?: VroomColor;
```

Source: [types/src/index.ts:1713](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1713)

***

### label

```ts
label: string;
```

Source: [types/src/index.ts:1710](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1710)

***

### value

```ts
value: number | null;
```

Source: [types/src/index.ts:1712](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1712)

Null where the series is undefined (warmup).
