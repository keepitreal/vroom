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

Source: types/src/indicators.ts:236

One value for the legend or crosshair readout.

## Properties

### color?

```ts
optional color?: VroomColor;
```

Source: types/src/indicators.ts:240

***

### label

```ts
label: string;
```

Source: types/src/indicators.ts:237

***

### value

```ts
value: number | null;
```

Source: types/src/indicators.ts:239

Null where the series is undefined (warmup).
