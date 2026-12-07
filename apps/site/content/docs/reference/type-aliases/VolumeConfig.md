---
title: "VolumeConfig"
description: "Volume bar config."
---

```ts
type VolumeConfig = {
  downColor?: string | number;
  enabled?: boolean;
  height?: number;
  opacity?: number;
  radius?: number;
  upColor?: string | number;
};
```

Source: [types/src/index.ts:733](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L733)

Volume bar config. One bottom-anchored bar per candle on the price pane,
drawn under the candles and sharing their x position and body width.

The bars are on by default, so omitting this prop leaves the chart looking
as it always has.

## Properties

### downColor?

```ts
optional downColor?: string | number;
```

Source: [types/src/index.ts:753](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L753)

Down-bar color (hex string or packed ARGB number). Defaults to `theme.accentBear`.

***

### enabled?

```ts
optional enabled?: boolean;
```

Source: [types/src/index.ts:735](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L735)

Draw the bars. Default true.

***

### height?

```ts
optional height?: number;
```

Source: [types/src/index.ts:747](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L747)

Height of the tallest bar as a fraction of the price pane, 0..1.
Default 0.2.

This is a ceiling rather than a reserved strip: raising it lets the bars
reach further up over the candles rather than compressing them, matching
the conventional volume overlay. Heights always auto-fit the loudest volume
in view, so the tallest bar sits exactly at the ceiling.

***

### opacity?

```ts
optional opacity?: number;
```

Source: [types/src/index.ts:737](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L737)

Bar opacity 0..1 (1 = opaque). Default 0.5, so bars read quieter than the candles.

***

### radius?

```ts
optional radius?: number;
```

Source: [types/src/index.ts:749](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L749)

Corner radius (px) of the *top* of each bar. Defaults to `theme.volumeRadius`, else 0 (square).

***

### upColor?

```ts
optional upColor?: string | number;
```

Source: [types/src/index.ts:751](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L751)

Up-bar color (hex string or packed ARGB number). Defaults to `theme.accentBull`.
