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

Source: [types/src/index.ts:1812](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1812)

One value for the legend or crosshair readout.

## Properties

### color?

```ts
optional color?: VroomColor;
```

Source: [types/src/index.ts:1816](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1816)

***

### label

```ts
label: string;
```

Source: [types/src/index.ts:1813](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1813)

***

### value

```ts
value: number | null;
```

Source: [types/src/index.ts:1815](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1815)

Null where the series is undefined (warmup).
