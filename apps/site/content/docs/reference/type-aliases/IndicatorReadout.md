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

Source: [types/src/index.ts:1787](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1787)

One value for the legend or crosshair readout.

## Properties

### color?

```ts
optional color?: VroomColor;
```

Source: [types/src/index.ts:1791](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1791)

***

### label

```ts
label: string;
```

Source: [types/src/index.ts:1788](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1788)

***

### value

```ts
value: number | null;
```

Source: [types/src/index.ts:1790](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1790)

Null where the series is undefined (warmup).
