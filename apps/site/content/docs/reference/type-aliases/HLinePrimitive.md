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

Source: [types/src/index.ts:1604](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1604)

A horizontal rule at a value, with an optional y-axis label.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1608](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1608)

A transparent color draws the label alone.

***

### label?

```ts
optional label?: string;
```

Source: [types/src/index.ts:1613](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1613)

Shown on the y-axis strip at this level. Sub-panes only.

***

### style?

```ts
optional style?: IndicatorLineStyle;
```

Source: [types/src/index.ts:1611](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1611)

***

### type

```ts
type: "hline";
```

Source: [types/src/index.ts:1605](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1605)

***

### value

```ts
value: number;
```

Source: [types/src/index.ts:1606](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1606)

***

### width?

```ts
optional width?: number;
```

Source: [types/src/index.ts:1610](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1610)

Stroke px. Default 1.
