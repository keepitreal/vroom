---
title: "HLinePrimitive"
description: "A horizontal rule at a value, with an optional y-axis label."
---

```ts
type HLinePrimitive = {
  color: VroomColor;
  label?: string;
  style?: IndicatorLineStyle;
  type: "hline";
  value: number;
  width?: number;
};
```

Source: [types/src/index.ts:1694](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1694)

A horizontal rule at a value, with an optional y-axis label.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1698](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1698)

A transparent color draws the label alone.

***

### label?

```ts
optional label?: string;
```

Source: [types/src/index.ts:1703](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1703)

Shown on the y-axis strip at this level. Sub-panes only.

***

### style?

```ts
optional style?: IndicatorLineStyle;
```

Source: [types/src/index.ts:1701](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1701)

***

### type

```ts
type: "hline";
```

Source: [types/src/index.ts:1695](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1695)

***

### value

```ts
value: number;
```

Source: [types/src/index.ts:1696](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1696)

***

### width?

```ts
optional width?: number;
```

Source: [types/src/index.ts:1700](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1700)

Stroke px. Default 1.
