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

Source: [types/src/index.ts:1707](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1707)

A horizontal rule at a value, with an optional y-axis label.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1711](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1711)

A transparent color draws the label alone.

***

### label?

```ts
optional label?: string;
```

Source: [types/src/index.ts:1716](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1716)

Shown on the y-axis strip at this level. Sub-panes only.

***

### style?

```ts
optional style?: IndicatorLineStyle;
```

Source: [types/src/index.ts:1714](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1714)

***

### type

```ts
type: "hline";
```

Source: [types/src/index.ts:1708](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1708)

***

### value

```ts
value: number;
```

Source: [types/src/index.ts:1709](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1709)

***

### width?

```ts
optional width?: number;
```

Source: [types/src/index.ts:1713](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1713)

Stroke px. Default 1.
