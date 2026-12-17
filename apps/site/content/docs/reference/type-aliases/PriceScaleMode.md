---
title: "PriceScaleMode"
description: "How prices map onto the y-axis."
---

```ts
type PriceScaleMode = "linear" | "log" | "percent";
```

Source: [types/src/index.ts:342](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L342)

How prices map onto the y-axis.
  'linear' — default: equal price differences take equal vertical distance.
  'log'    — logarithmic: equal price *ratios* take equal vertical distance
             (a move from 10 to 20 is as tall as 100 to 200). Suits long
             lookbacks and assets that have moved by orders of magnitude.
  'percent' — the axis and price badges read as the change from the first
             candle on screen, which sits at 0% (e.g. `+12.5%`). Suits
             comparing moves across assets and price levels. Display only:
             the candles keep their linear layout and callbacks keep real
             prices.
