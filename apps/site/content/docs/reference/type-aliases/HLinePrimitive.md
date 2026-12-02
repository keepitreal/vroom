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

Source: [types/src/index.ts:1592](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1592)

A horizontal rule at a value, with an optional y-axis label.

## Properties

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1596](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1596)

A transparent color draws the label alone.

***

### label?

```ts
optional label?: string;
```

Source: [types/src/index.ts:1601](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1601)

Shown on the y-axis strip at this level. Sub-panes only.

***

### style?

```ts
optional style?: IndicatorLineStyle;
```

Source: [types/src/index.ts:1599](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1599)

***

### type

```ts
type: "hline";
```

Source: [types/src/index.ts:1593](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1593)

***

### value

```ts
value: number;
```

Source: [types/src/index.ts:1594](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1594)

***

### width?

```ts
optional width?: number;
```

Source: [types/src/index.ts:1598](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1598)

Stroke px. Default 1.
