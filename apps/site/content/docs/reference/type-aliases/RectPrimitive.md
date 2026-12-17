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

Source: [types/src/index.ts:1720](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1720)

A box from a time range by a price range. Price pane only.

## Properties

### borderColor?

```ts
optional borderColor?: VroomColor;
```

Source: [types/src/index.ts:1730](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1730)

No border when unset.

***

### borderStyle?

```ts
optional borderStyle?: IndicatorLineStyle;
```

Source: [types/src/index.ts:1733](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1733)

***

### borderWidth?

```ts
optional borderWidth?: number;
```

Source: [types/src/index.ts:1732](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1732)

Default 1.

***

### bottom

```ts
bottom: number;
```

Source: [types/src/index.ts:1725](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1725)

***

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1726](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1726)

***

### endMs

```ts
endMs: number;
```

Source: [types/src/index.ts:1723](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1723)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1728](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1728)

Multiplies the fill color's alpha. Default 1.

***

### startMs

```ts
startMs: number;
```

Source: [types/src/index.ts:1722](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1722)

***

### top

```ts
top: number;
```

Source: [types/src/index.ts:1724](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1724)

***

### type

```ts
type: "rect";
```

Source: [types/src/index.ts:1721](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1721)
