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

Source: [types/src/index.ts:1800](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1800)

One value for the legend or crosshair readout.

## Properties

### color?

```ts
optional color?: VroomColor;
```

Source: [types/src/index.ts:1804](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1804)

***

### label

```ts
label: string;
```

Source: [types/src/index.ts:1801](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1801)

***

### value

```ts
value: number | null;
```

Source: [types/src/index.ts:1803](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1803)

Null where the series is undefined (warmup).
