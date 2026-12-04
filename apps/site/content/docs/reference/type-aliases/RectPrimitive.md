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

Source: [types/src/index.ts:1617](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1617)

A box from a time range by a price range. Price pane only.

## Properties

### borderColor?

```ts
optional borderColor?: VroomColor;
```

Source: [types/src/index.ts:1627](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1627)

No border when unset.

***

### borderStyle?

```ts
optional borderStyle?: IndicatorLineStyle;
```

Source: [types/src/index.ts:1630](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1630)

***

### borderWidth?

```ts
optional borderWidth?: number;
```

Source: [types/src/index.ts:1629](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1629)

Default 1.

***

### bottom

```ts
bottom: number;
```

Source: [types/src/index.ts:1622](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1622)

***

### color

```ts
color: VroomColor;
```

Source: [types/src/index.ts:1623](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1623)

***

### endMs

```ts
endMs: number;
```

Source: [types/src/index.ts:1620](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1620)

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:1625](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1625)

Multiplies the fill color's alpha. Default 1.

***

### startMs

```ts
startMs: number;
```

Source: [types/src/index.ts:1619](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1619)

***

### top

```ts
top: number;
```

Source: [types/src/index.ts:1621](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1621)

***

### type

```ts
type: "rect";
```

Source: [types/src/index.ts:1618](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1618)
