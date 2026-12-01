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

Source: [types/src/index.ts:1582](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1582)

A horizontal rule at a value, with an optional y-axis label.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1586](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1586)

A transparent color draws the label alone.

***

### label?

```ts
optional label?: string;
```

Source: [types/src/index.ts:1591](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1591)

Shown on the y-axis strip at this level. Sub-panes only.

***

### style?

```ts
optional style?: IndicatorLineStyle;
```

Source: [types/src/index.ts:1589](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1589)

***

### type

```ts
type: "hline";
```

Source: [types/src/index.ts:1583](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1583)

***

### value

```ts
value: number;
```

Source: [types/src/index.ts:1584](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1584)

***

### width?

```ts
optional width?: number;
```

Source: [types/src/index.ts:1588](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1588)

Stroke px. Default 1.
