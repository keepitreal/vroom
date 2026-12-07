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

Source: [types/src/index.ts:1707](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1707)

A box from a time range by a price range. Price pane only.

## Properties

### borderColor?

```ts
optional borderColor?: VroomColor;
```

Source: [types/src/index.ts:1717](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1717)

No border when unset.

***

### borderStyle?

```ts
optional borderStyle?: IndicatorLineStyle;
```

Source: [types/src/index.ts:1720](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1720)

***

### borderWidth?

```ts
optional borderWidth?: number;
```

Source: [types/src/index.ts:1719](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1719)

Default 1.

***

### bottom

```ts
bottom: number;
```

Source: [types/src/index.ts:1712](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1712)

***

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1713](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1713)

***

### endMs

```ts
endMs: number;
```

Source: [types/src/index.ts:1710](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1710)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1715](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1715)

Multiplies the fill color's alpha. Default 1.

***

### startMs

```ts
startMs: number;
```

Source: [types/src/index.ts:1709](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1709)

***

### top

```ts
top: number;
```

Source: [types/src/index.ts:1711](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1711)

***

### type

```ts
type: "rect";
```

Source: [types/src/index.ts:1708](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1708)
