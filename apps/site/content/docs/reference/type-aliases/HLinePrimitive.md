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

Source: types/src/indicators.ts:131

A horizontal rule at a value, with an optional y-axis label.

## Properties

### color

```ts
color: VroomColor;
```

Source: types/src/indicators.ts:135

A transparent color draws the label alone.

***

### label?

```ts
optional label?: string;
```

Source: types/src/indicators.ts:140

Shown on the y-axis strip at this level. Sub-panes only.

***

### style?

```ts
optional style?: IndicatorLineStyle;
```

Source: types/src/indicators.ts:138

***

### type

```ts
type: "hline";
```

Source: types/src/indicators.ts:132

***

### value

```ts
value: number;
```

Source: types/src/indicators.ts:133

***

### width?

```ts
optional width?: number;
```

Source: types/src/indicators.ts:137

Stroke px. Default 1.
