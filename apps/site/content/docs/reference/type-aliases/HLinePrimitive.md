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

Source: [types/src/index.ts:1695](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1695)

A horizontal rule at a value, with an optional y-axis label.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1699](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1699)

A transparent color draws the label alone.

***

### label?

```ts
optional label?: string;
```

Source: [types/src/index.ts:1704](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1704)

Shown on the y-axis strip at this level. Sub-panes only.

***

### style?

```ts
optional style?: IndicatorLineStyle;
```

Source: [types/src/index.ts:1702](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1702)

***

### type

```ts
type: "hline";
```

Source: [types/src/index.ts:1696](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1696)

***

### value

```ts
value: number;
```

Source: [types/src/index.ts:1697](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1697)

***

### width?

```ts
optional width?: number;
```

Source: [types/src/index.ts:1701](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1701)

Stroke px. Default 1.
