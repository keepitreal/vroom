---
title: "RectPrimitive"
description: "A box from a time range by a price range."
---

```ts
type RectPrimitive = {
  borderColor?: VroomColor;
  borderStyle?: IndicatorLineStyle;
  borderWidth?: number;
  bottom: number;
  color: VroomColor;
  endMs: number;
  opacity?: number;
  startMs: number;
  top: number;
  type: "rect";
};
```

Source: [types/src/index.ts:1595](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1595)

A box from a time range by a price range. Price pane only.

## Properties

### borderColor?

```ts
optional borderColor?: VroomColor;
```

Source: [types/src/index.ts:1605](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1605)

No border when unset.

***

### borderStyle?

```ts
optional borderStyle?: IndicatorLineStyle;
```

Source: [types/src/index.ts:1608](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1608)

***

### borderWidth?

```ts
optional borderWidth?: number;
```

Source: [types/src/index.ts:1607](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1607)

Default 1.

***

### bottom

```ts
bottom: number;
```

Source: [types/src/index.ts:1600](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1600)

***

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1601](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1601)

***

### endMs

```ts
endMs: number;
```

Source: [types/src/index.ts:1598](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1598)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1603](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1603)

Multiplies the fill color's alpha. Default 1.

***

### startMs

```ts
startMs: number;
```

Source: [types/src/index.ts:1597](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1597)

***

### top

```ts
top: number;
```

Source: [types/src/index.ts:1599](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1599)

***

### type

```ts
type: "rect";
```

Source: [types/src/index.ts:1596](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1596)
