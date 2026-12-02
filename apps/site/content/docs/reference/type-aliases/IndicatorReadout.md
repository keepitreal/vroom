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

Source: [types/src/index.ts:1697](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1697)

One value for the legend or crosshair readout.

## Properties

### color?

```ts
optional color?: VroomColor;
```

Source: [types/src/index.ts:1701](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1701)

***

### label

```ts
label: string;
```

Source: [types/src/index.ts:1698](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1698)

***

### value

```ts
value: number | null;
```

Source: [types/src/index.ts:1700](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1700)

Null where the series is undefined (warmup).
