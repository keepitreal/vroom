---
title: "VroomTheme"
description: "Color overrides for the chart, passed via the theme prop."
---

```ts
type VroomTheme = {
  accentBear?: VroomColor;
  accentBull?: VroomColor;
  axisFontSize?: number;
  axisText?: VroomColor;
  background?: VroomColor;
  badgeFontData?: ArrayBuffer;
  badgeFontSize?: number;
  badgeText?: VroomColor;
  bear?: VroomColor;
  borderBear?: VroomColor;
  borderBull?: VroomColor;
  bull?: VroomColor;
  candleRadius?: number;
  crosshair?: VroomColor;
  crosshairTarget?: VroomColor;
  fontData?: ArrayBuffer;
  grid?: VroomColor;
  lineColor?: VroomColor;
  lineGradientOpacity?: number;
  lineTension?: number;
  lineTipDot?: boolean;
  lineTipDotRadius?: number;
  lineTipPulse?: boolean;
  lineTipPulseOpacity?: number;
  lineWidth?: number;
  minPriceRangeRatio?: number;
  priceDecimals?: number;
  priceIndicatorBadgeText?: VroomColor;
  priceIndicatorDashGap?: number;
  priceIndicatorDashLength?: number;
  priceIndicatorLineOpacity?: number;
  priceIndicatorLineWidth?: number;
  priceIndicatorRoundCap?: boolean;
  showXAxis?: boolean;
  showYAxis?: boolean;
  simpleCrosshairBadgeFontSize?: number;
  skeleton?: VroomColor;
  volumeRadius?: number;
  wickBear?: VroomColor;
  wickBull?: VroomColor;
  wickRoundCap?: boolean;
  wickWidth?: number;
  yAxisFade?: boolean;
};
```

Source: [types/src/index.ts:102](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L102)

Color overrides for the chart, passed via the `theme` prop.

## Properties

### accentBear?

```ts
optional accentBear?: VroomColor;
```

Source: [types/src/index.ts:112](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L112)

Generic down color for the price indicator, volume bars, and MACD histogram. Defaults to red; independent of `bear`.

***

### accentBull?

```ts
optional accentBull?: VroomColor;
```

Source: [types/src/index.ts:110](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L110)

Generic up color for the price indicator, volume bars, and MACD histogram. Defaults to teal-green; independent of `bull`.

***

### axisFontSize?

```ts
optional axisFontSize?: number;
```

Source: [types/src/index.ts:144](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L144)

Axis label size in integer CSS px, clamped to 10–14. Omit for 11.

Shared by the price ticks, the time labels and the labels in indicator
panes (RSI, MACD, ATR). Badges follow it too unless `badgeFontSize` is set.

***

### axisText?

```ts
optional axisText?: VroomColor;
```

Source: [types/src/index.ts:137](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L137)

Axis label text (price + time).

***

### background?

```ts
optional background?: VroomColor;
```

Source: [types/src/index.ts:104](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L104)

Chart + axis-strip background.

***

### badgeFontData?

```ts
optional badgeFontData?: ArrayBuffer;
```

Source: [types/src/index.ts:166](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L166)

React Native only. A .ttf/.otf file's bytes for the badges `badgeFontSize`
sizes. Omit to follow `fontData`.

***

### badgeFontSize?

```ts
optional badgeFontSize?: number;
```

Source: [types/src/index.ts:151](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L151)

Text size on filled badges in integer CSS px, clamped to 10–14: the
current-price badge, the crosshair's price and time badges, and price-line
pills (unless `priceLinesStyle.fontSize` sets their own). Omit or pass 0 to
follow `axisFontSize`.

***

### badgeText?

```ts
optional badgeText?: VroomColor;
```

Source: [types/src/index.ts:177](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L177)

Text drawn on a filled badge — the current-price indicator, the crosshair's
price and time badges, and price-line pills. Defaults to white, which reads
against the saturated fills those badges use on a dark theme; light themes
generally want a dark value here.

Each of those badges can override it: `priceIndicatorBadgeText` for the
current-price badge, `crosshair.badgeTextColor` for the crosshair's badges,
and `badgeTextColor` on an individual [PriceLine](PriceLine.md).

***

### bear?

```ts
optional bear?: VroomColor;
```

Source: [types/src/index.ts:108](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L108)

Down candle body fill. Wick and border default to this unless overridden.

***

### borderBear?

```ts
optional borderBear?: VroomColor;
```

Source: [types/src/index.ts:116](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L116)

Down candle body border (1px, drawn *inside* the body so it never changes candle width). Omit or set to the bear fill color to hide it.

***

### borderBull?

```ts
optional borderBull?: VroomColor;
```

Source: [types/src/index.ts:114](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L114)

Up candle body border (1px, drawn *inside* the body so it never changes candle width). Omit or set to the bull fill color to hide it.

***

### bull?

```ts
optional bull?: VroomColor;
```

Source: [types/src/index.ts:106](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L106)

Up candle body fill. Wick and border default to this unless overridden.

***

### candleRadius?

```ts
optional candleRadius?: number;
```

Source: [types/src/index.ts:124](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L124)

Corner radius (px) of candle bodies. Defaults to 0 (square).

***

### crosshair?

```ts
optional crosshair?: VroomColor;
```

Source: [types/src/index.ts:179](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L179)

Crosshair dashed lines.

***

### crosshairTarget?

```ts
optional crosshairTarget?: VroomColor;
```

Source: [types/src/index.ts:181](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L181)

Crosshair target — the hollow ring/dot at the intersection.

***

### fontData?

```ts
optional fontData?: ArrayBuffer;
```

Source: [types/src/index.ts:161](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L161)

React Native only. A .ttf/.otf file's bytes for the chart's text, e.g. axis
labels. Omit for the system font.

***

### grid?

```ts
optional grid?: VroomColor;
```

Source: [types/src/index.ts:135](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L135)

Gridlines.

***

### lineColor?

```ts
optional lineColor?: VroomColor;
```

Source: [types/src/index.ts:183](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L183)

Line-chart-mode close polyline color. Defaults to violet, matching the RSI line.

***

### lineGradientOpacity?

```ts
optional lineGradientOpacity?: number;
```

Source: [types/src/index.ts:204](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L204)

Opacity of the gradient filled beneath the line-chart polyline, at its
strongest point. The fill uses `lineColor` and ramps to fully transparent at
the bottom of the price pane. Defaults to 0.28; set to 0 to disable the fill.

***

### lineTension?

```ts
optional lineTension?: number;
```

Source: [types/src/index.ts:214](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L214)

How much to round the line chart's corners, from 0 (straight segments
between closes) to 1 (fully smooth). Defaults to 0.

The curve is monotone-limited, so smoothing can never overshoot into a price
that didn't trade: every peak and trough stays on an actual close, and the
curve never leaves the range of the two closes it connects. Applies to the
gradient fill beneath the line as well, so the two stay flush.

***

### lineTipDot?

```ts
optional lineTipDot?: boolean;
```

Source: [types/src/index.ts:223](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L223)

Mark the line chart's newest end with a dot. Defaults to `true`.

Takes its color from `line` and its radius from `lineTipDotRadius`.

Only drawn in line mode, and it crossfades along with the line during a
candle↔line transition.

***

### lineTipDotRadius?

```ts
optional lineTipDotRadius?: number;
```

Source: [types/src/index.ts:229](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L229)

Radius of the `lineTipDot` in px. Defaults to 1.5× `lineWidth`, and never
less than 2px. The `lineTipPulse` ring scales with it: five sixths of the
radius wide, reaching 3.5× the radius at its widest.

***

### lineTipPulse?

```ts
optional lineTipPulse?: boolean;
```

Source: [types/src/index.ts:237](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L237)

Pulse a ring outward from the tip dot, once every 1.5s. Defaults to `false`.

Ignored when `lineTipDot` is off, and suppressed when the OS asks for reduced
motion. Because the ring never stops, enabling it keeps the chart repainting
continuously — leave it off for charts that should be able to go idle.

***

### lineTipPulseOpacity?

```ts
optional lineTipPulseOpacity?: number;
```

Source: [types/src/index.ts:242](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L242)

Opacity of the `lineTipPulse` ring as it leaves the dot, from 0 to 1. The
ring fades from here to fully transparent as it grows. Defaults to 0.4.

***

### lineWidth?

```ts
optional lineWidth?: number;
```

Source: [types/src/index.ts:198](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L198)

Line-chart-mode polyline stroke width in px, also the loading line's. Defaults to 1.5.

***

### minPriceRangeRatio?

```ts
optional minPriceRangeRatio?: number;
```

Source: [types/src/index.ts:304](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L304)

Narrowest auto-fit range as a fraction of the mid price (0.02 = ±1%); omit for none.

***

### priceDecimals?

```ts
optional priceDecimals?: number;
```

Source: [types/src/index.ts:302](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L302)

Fixed decimals for every price label and badge (0–12); omit for automatic.

***

### priceIndicatorBadgeText?

```ts
optional priceIndicatorBadgeText?: VroomColor;
```

Source: [types/src/index.ts:274](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L274)

Text on the current-price badge in the y-axis strip. Defaults to
`badgeText`. Useful when `accentBull` / `accentBear` are light enough that
the shared badge text doesn't read against them.

***

### priceIndicatorDashGap?

```ts
optional priceIndicatorDashGap?: number;
```

Source: [types/src/index.ts:256](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L256)

Gap in px between the current-price indicator's dashes. Defaults to 2; 0
draws a solid line.

Like `priceIndicatorDashLength`, this is the gap you see, caps included.

***

### priceIndicatorDashLength?

```ts
optional priceIndicatorDashLength?: number;
```

Source: [types/src/index.ts:249](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L249)

Dash length in px of the current-price indicator's dashed line. Defaults to 2.

This is the length you see, caps included: with `priceIndicatorRoundCap`
on, the round ends are taken out of it rather than added to it.

***

### priceIndicatorLineOpacity?

```ts
optional priceIndicatorLineOpacity?: number;
```

Source: [types/src/index.ts:266](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L266)

Opacity of the current-price indicator's dashed line, from 0 to 1. Defaults
to 1.

Multiplies the alpha of `accentBull` / `accentBear`, so a translucent accent
gets fainter still. The price badge keeps the accent's own alpha.

***

### priceIndicatorLineWidth?

```ts
optional priceIndicatorLineWidth?: number;
```

Source: [types/src/index.ts:258](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L258)

Stroke width in px of the current-price indicator's dashed line. Defaults to 1.

***

### priceIndicatorRoundCap?

```ts
optional priceIndicatorRoundCap?: boolean;
```

Source: [types/src/index.ts:268](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L268)

Round the ends of the current-price indicator's dashes. Defaults to `false`.

***

### showXAxis?

```ts
optional showXAxis?: boolean;
```

Source: [types/src/index.ts:300](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L300)

Show the time (x) axis strip along the bottom. Defaults to `true`.

Behaves like [VroomTheme.showYAxis](#showyaxis): the strip collapses, the plot
grows into it, and the time labels and crosshair time badge fade first.

***

### showYAxis?

```ts
optional showYAxis?: boolean;
```

Source: [types/src/index.ts:287](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L287)

Show the price (y) axis strip down the right edge. Defaults to `true`.

Hiding it collapses the strip and hands the reclaimed width to the plot, so
the candles widen to fill it. Its contents — price labels, the current-price
badge, the crosshair price badge, price-line axis badges — fade out ahead of
the collapse; gridlines and the price indicator's dotted line stay. Animated
over `transitionMs` unless the OS asks for reduced motion.

The axis drag-to-scale region goes with the strip, so a hidden axis can't be
scaled by dragging it.

***

### simpleCrosshairBadgeFontSize?

```ts
optional simpleCrosshairBadgeFontSize?: number;
```

Source: [types/src/index.ts:156](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L156)

Text size on the simple crosshair's capsule time badge, in CSS px; the
capsule scales with it. Omit for 15, or pass 0 to follow `badgeFontSize`.

***

### skeleton?

```ts
optional skeleton?: VroomColor;
```

Source: [types/src/index.ts:196](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L196)

The line drawn across the plot while loading (see the `loading` prop).
Defaults to inheriting `axisText`, the tone Liveline draws its loading
line in. The breath keeps it faint, so it still reads as structure
rather than as a series.

The line breathes between 14% and 30% of whatever color it ends up with,
on a cycle of about 2.4s. Any alpha given here multiplies into that, so
an opaque color is the usual choice. Pass `lineColor` to make the line
read as the chart's own series warming up instead, as Liveline does in
line mode.

***

### ~~volumeRadius?~~

```ts
optional volumeRadius?: number;
```

Source: [types/src/index.ts:133](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L133)

Corner radius (px) of the *top* of volume bars. Defaults to 0 (square).

#### Deprecated

Use `volume.radius`, which sits with the rest of the volume
styling. This still applies when `volume.radius` is omitted.

***

### wickBear?

```ts
optional wickBear?: VroomColor;
```

Source: [types/src/index.ts:120](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L120)

Down candle wick color. Defaults to the bear fill color.

***

### wickBull?

```ts
optional wickBull?: VroomColor;
```

Source: [types/src/index.ts:118](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L118)

Up candle wick color. Defaults to the bull fill color.

***

### wickRoundCap?

```ts
optional wickRoundCap?: boolean;
```

Source: [types/src/index.ts:126](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L126)

Round the wick end caps. Defaults to false.

***

### wickWidth?

```ts
optional wickWidth?: number;
```

Source: [types/src/index.ts:122](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L122)

Wick stroke width in px (applies to both up and down wicks). Defaults to 1.

***

### yAxisFade?

```ts
optional yAxisFade?: boolean;
```

Source: [types/src/index.ts:293](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L293)

Run the price series on under the y-axis strip, fading it out to the right
edge, instead of stopping it at the strip. Defaults to `false`. The labels
and badges stay drawn over it, and it goes with the strip as it hides.
