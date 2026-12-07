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

Source: [types/src/index.ts:1682](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1682)

A horizontal rule at a value, with an optional y-axis label.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1686](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1686)

A transparent color draws the label alone.

***

### label?

```ts
optional label?: string;
```

Source: [types/src/index.ts:1691](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1691)

Shown on the y-axis strip at this level. Sub-panes only.

***

### style?

```ts
optional style?: IndicatorLineStyle;
```

Source: [types/src/index.ts:1689](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1689)

***

### type

```ts
type: "hline";
```

Source: [types/src/index.ts:1683](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1683)

***

### value

```ts
value: number;
```

Source: [types/src/index.ts:1684](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1684)

***

### width?

```ts
optional width?: number;
```

Source: [types/src/index.ts:1688](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1688)

Stroke px. Default 1.
