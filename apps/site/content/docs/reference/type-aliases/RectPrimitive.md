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

Source: types/src/indicators.ts:144

A box from a time range by a price range. Price pane only.

## Properties

### borderColor?

```ts
optional borderColor?: VroomColor;
```

Source: types/src/indicators.ts:154

No border when unset.

***

### borderStyle?

```ts
optional borderStyle?: IndicatorLineStyle;
```

Source: types/src/indicators.ts:157

***

### borderWidth?

```ts
optional borderWidth?: number;
```

Source: types/src/indicators.ts:156

Default 1.

***

### bottom

```ts
bottom: number;
```

Source: types/src/indicators.ts:149

***

### color

```ts
color: VroomColor;
```

Source: types/src/indicators.ts:150

***

### endMs

```ts
endMs: number;
```

Source: types/src/indicators.ts:147

***

### opacity?

```ts
optional opacity?: number;
```

Source: types/src/indicators.ts:152

Multiplies the fill color's alpha. Default 1.

***

### startMs

```ts
startMs: number;
```

Source: types/src/indicators.ts:146

***

### top

```ts
top: number;
```

Source: types/src/indicators.ts:148

***

### type

```ts
type: "rect";
```

Source: types/src/indicators.ts:145
