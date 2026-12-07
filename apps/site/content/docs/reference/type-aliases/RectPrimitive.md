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

Source: [types/src/index.ts:1695](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1695)

A box from a time range by a price range. Price pane only.

## Properties

### borderColor?

```ts
optional borderColor?: VroomColor;
```

Source: [types/src/index.ts:1705](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1705)

No border when unset.

***

### borderStyle?

```ts
optional borderStyle?: IndicatorLineStyle;
```

Source: [types/src/index.ts:1708](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1708)

***

### borderWidth?

```ts
optional borderWidth?: number;
```

Source: [types/src/index.ts:1707](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1707)

Default 1.

***

### bottom

```ts
bottom: number;
```

Source: [types/src/index.ts:1700](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1700)

***

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1701](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1701)

***

### endMs

```ts
endMs: number;
```

Source: [types/src/index.ts:1698](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1698)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1703](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1703)

Multiplies the fill color's alpha. Default 1.

***

### startMs

```ts
startMs: number;
```

Source: [types/src/index.ts:1697](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1697)

***

### top

```ts
top: number;
```

Source: [types/src/index.ts:1699](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1699)

***

### type

```ts
type: "rect";
```

Source: [types/src/index.ts:1696](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1696)
