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

Source: [types/src/index.ts:1605](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1605)

A box from a time range by a price range. Price pane only.

## Properties

### borderColor?

```ts
optional borderColor?: VroomColor;
```

Source: [types/src/index.ts:1615](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1615)

No border when unset.

***

### borderStyle?

```ts
optional borderStyle?: IndicatorLineStyle;
```

Source: [types/src/index.ts:1618](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1618)

***

### borderWidth?

```ts
optional borderWidth?: number;
```

Source: [types/src/index.ts:1617](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1617)

Default 1.

***

### bottom

```ts
bottom: number;
```

Source: [types/src/index.ts:1610](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1610)

***

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1611](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1611)

***

### endMs

```ts
endMs: number;
```

Source: [types/src/index.ts:1608](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1608)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1613](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1613)

Multiplies the fill color's alpha. Default 1.

***

### startMs

```ts
startMs: number;
```

Source: [types/src/index.ts:1607](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1607)

***

### top

```ts
top: number;
```

Source: [types/src/index.ts:1609](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1609)

***

### type

```ts
type: "rect";
```

Source: [types/src/index.ts:1606](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1606)
