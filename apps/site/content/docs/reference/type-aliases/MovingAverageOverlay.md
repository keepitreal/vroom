---
title: "MovingAverageOverlay"
description: "A moving-average overlay line drawn on the price pane."
---

```ts
type MovingAverageOverlay = {
  color?: string | number;
  id?: string;
  maType: MAKind;
  period: number;
  source?: MASource;
  width?: number;
};
```

Source: [types/src/index.ts:722](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L722)

A moving-average overlay line drawn on the price pane. Provide an array of
these via `movingAverages` to render a ribbon of SMA/EMA lines.

## Properties

### color?

```ts
optional color?: string | number;
```

Source: [types/src/index.ts:735](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L735)

Line color (hex string or packed ARGB number).

***

### id?

```ts
optional id?: string;
```

Source: [types/src/index.ts:727](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L727)

Optional stable id, so a host or AI agent can update or remove one line in
the ribbon without matching on its settings. Not used by the renderer.

***

### maType

```ts
maType: MAKind;
```

Source: [types/src/index.ts:729](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L729)

Averaging for this line ([MAKind](MAKind.md)).

***

### period

```ts
period: number;
```

Source: [types/src/index.ts:731](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L731)

Lookback in candles.

***

### source?

```ts
optional source?: MASource;
```

Source: [types/src/index.ts:733](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L733)

Price source ([MASource](MASource.md)). Default 'close'.

***

### width?

```ts
optional width?: number;
```

Source: [types/src/index.ts:737](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L737)

Stroke width in px. Default 1.5.
