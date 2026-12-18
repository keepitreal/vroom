# @vroomchart/react

## 1.2.0

### Minor Changes

- 9da91df: Add a `'percent'` value to `priceScaleMode`. The price axis and the crosshair, price-line and last-price badges read as the change from the first visible candle's close (`+12.5%`, with 0% at that close). The candles keep their linear layout, so switching between linear and percent doesn't move them, and callbacks such as `onCrosshairMove` still report real prices. The agent's `set_chart_display` tool accepts `percent` too.

### Patch Changes

- Updated dependencies [9da91df]
  - @vroomchart/core-wasm@1.2.0

## 1.1.0

### Minor Changes

- 671f9ac: - Add `@vroomchart/liquidation-heatmap` plugin for 2D time × price liquidation heatmap overlays with horizontal run-length band coalescing, configurable color scales (`viridis`, `magma`, `thermal`, or custom hex stops), percentile outlier capping, and crosshair hover lookup (`lookupLiquidationHeatmapCell`, `createLiquidationHeatmapHoverHandler`).
  - Add `point` and `pane` logical pixel coordinates to `CrosshairEvent` in `@vroomchart/react` (matching `FootprintEvent`) so host apps can anchor edge-aware floating tooltips without DOM measurement.
- f7c1c9b: Add long and short position tools, a TradingView-style risk/reward projection.

  - **`@vroomchart/react`:** `tool="long-position"` or `"short-position"` places a `PositionDrawing` with one click. Its handles reshape the entry, the end time and each take-profit and stop-loss level, and pressing anywhere on the body drags it. Positions support several targets and stops; inner levels draw dividers. vroom draws only the zones and handles. The new `onPositionLayout` prop reports each position's live screen geometry so the host can render its labels and P&L.
  - **`@vroomchart/core-wasm`:** drawing kind 4 (position), with `levels`, `targetCount` and `lossFill` on `DrawingSpec`, plus `setPositionGeometry` and the `DRAW_PART_TARGET` / `DRAW_PART_STOP` hit-test parts.
  - **`react-native-vroom-chart`:** positions passed through `drawings` render. Placing and editing them is web only for now.
  - **`@vroomchart/agent`:** `update_drawing` refuses positions rather than corrupting them.

### Patch Changes

- Updated dependencies [f7c1c9b]
  - @vroomchart/core-wasm@1.1.0

## 1.0.0

### Major Changes

- 43bb3b5: Indicators are now TypeScript plugins passed through a single `indicators` prop, drawn by the core's new retained scene API (sub-panes, layers, lines, fills, boxes, labels).

  - **Breaking (`@vroomchart/react`, `react-native-vroom-chart`):** the `rsi`, `macd`, `atr`, `movingAverages`, `vwap`, `bollingerBands`, `ichimoku` and `fairValueGaps` props are removed, along with their config types. Install `@vroomchart/core-indicators` (and `@vroomchart/fair-value-gaps`) and pass `indicators={[ema(21), rsi(), macd()]}`. `volume`, `liquidity` and `footprints` are unchanged. Crosshair events report `indicator.indicatorId` and `readouts` instead of a native indicator kind.
  - **Breaking (`@vroomchart/core-wasm`):** the per-indicator setters, their spec types and `indicatorKind` are removed in favour of the pane and layer API.
  - **Breaking (`@vroomchart/agent`):** `ChartState` holds a serializable `indicators: IndicatorSpec[]` list instead of per-indicator keys and `movingAverages`. Tool names and arguments are unchanged. `useAgentChart` needs `@vroomchart/fair-value-gaps` installed.
  - **New `@vroomchart/core-indicators`:** RSI, MACD, ATR, SMA/EMA, VWAP, Bollinger Bands and Ichimoku as plugins, plus pure `compute*` functions and `fromSpec`.
  - **New `@vroomchart/fair-value-gaps`:** Fair Value Gaps as a plugin, plus `computeFairValueGaps` and `fromSpec`.

  See the [migration guide](https://www.vroomvroom.dev/docs/guides/migrating-indicators).

### Patch Changes

- Updated dependencies [43bb3b5]
  - @vroomchart/core-wasm@1.0.0

## 0.29.0

### Minor Changes

- 921826a: Add `chartRef.current.dismissFootprint()`, which takes down the open footprint badge from code the same way a tap that misses every badge does: the highlight comes off and `onFootprint` fires once with `{ active: false, reason: 'hide' }`. It does nothing, and fires nothing, when no badge is open. Use it when the badge drives UI outside the chart, so clearing that UI clears the badge too.

### Patch Changes

- 4452868: Footprint badges are clipped where the price series is, not at the candle area's edge: they follow the line into the gutter a hidden y-axis frees up and fade out under the axis with `theme.yAxisFade`, instead of being sliced while the series keeps going.
- Updated dependencies [4452868]
  - @vroomchart/core-wasm@0.27.2

## 0.28.1

### Patch Changes

- c9b0bdc: The crosshair's time badges (simple and advanced) stop at the plot's right edge instead of the candle area's, so with the y-axis hidden they sit flush with the chart's edge like they do on the left. With the axis showing they still stop before the price labels.
- Updated dependencies [c9b0bdc]
  - @vroomchart/core-wasm@0.27.1

## 0.28.0

### Minor Changes

- 3f7046b: Under `autoscaleY`, a drag on the price axis now scales how much room the fit leaves around the candles, and the fit goes on following them at that size as the view pans. Before, the drag did nothing on web and panned the chart on React Native. A double tap (double-click on web) on the price axis puts the price scale back to its default, with or without `autoscaleY`.
- 22b5527: Add a headless "back to latest" control. `onAwayFromLatestChange` reports when the user has scrolled far enough into history to show your own button (`awayFromLatestBars` sets how far, default 1 bar), and `chartRef.current.scrollToLatest()` glides the view back to the newest candle, keeping the zoom and returning the price axis to auto-fit so the candles recenter vertically. Pass `{ animated: false }` to jump, or `durationMs` / `easing` to shape the glide.

### Patch Changes

- b1701f9: The scroll wheel now acts on the axis under the pointer. Over the price axis (or an indicator pane's axis) it rescales that axis only, the same as dragging it; over the time axis it only ever moves time, a trackpad pinch included. Previously a wheel over the price axis zoomed time, and a pinch over either axis zoomed both.
- c50b34e: `streamTransition: 'transform'` now eases live ticks on charts with a controlled `visibleRange`. Previously any explicit range turned the animation off and every tick snapped. The window still never slides on its own when the host controls it, and a swap to a different series is never morphed.
- Updated dependencies [3f7046b]
  - @vroomchart/core-wasm@0.27.0

## 0.27.0

### Minor Changes

- ba47d37: Footprints sit on the line in line mode, centered on the candle's close (candle mode keeps the gap above the wick), and glide between the two positions on the chart-type animation's duration and easing. A candle with both buys and sells now draws one combined badge: a bull dot and a bear dot on one disc, the side that traded first upper-left. Hovering or tapping it reports `side: 'both'` in `onFootprint`. `FootprintsStyle.gap` is deprecated and ignored.

### Patch Changes

- a5337b0: Hand the loading line off to the candles when the same `candles` array comes back after loading. Previously the push was skipped and the line kept waving.
- Updated dependencies [ba47d37]
  - @vroomchart/core-wasm@0.26.0

## 0.26.2

### Patch Changes

- 7c85279: Pans and pinches can pull empty future time in past the newest candle again: up to 3/4 of the window, rubber-banded past half (or further when Ichimoku's leading spans need it). The default framing and the line chart's tip clearance are unchanged.
- Updated dependencies [7c85279]
  - @vroomchart/core-wasm@0.25.2

## 0.26.1

### Patch Changes

- 555b90d: Keep candle width across timeframe switches in three cases that crushed or blew up the candles:

  - A switch that goes through the `loading` line now re-anchors from the view the chart had before loading (a different asset still resets), instead of landing the new interval in a window measured in the old interval's milliseconds.
  - The core infers the candle period from the median of the leading intervals, so a series starting with a gap or a repeated timestamp no longer draws candles at the wrong width (or keeps the previous interval's width).
  - Web: with a controlled `visibleRange` the host doesn't move during the switch, the window is re-anchored and reported through `onViewportChange`.

- Updated dependencies [555b90d]
  - @vroomchart/core-wasm@0.25.1

## 0.26.0

### Minor Changes

- f486416: Groundwork for driving the chart from code and AI agents (web):

  - `onViewportChange` now reports the real visible window (epoch ms) once a pan, zoom, or wheel gesture settles, and only when the window changed. Previously it always sent `(0, 0)`.
  - `historyRef` (managed drawings) gains `add`, `update`, `remove`, and `list`. Each edit is one undo step and persists like a gesture.
  - Drawings accept optional `label` and `meta` fields. Neither is drawn; both survive user edits and persistence.
  - `MovingAverageOverlay` accepts an optional `id`.

- f0ee85f: Add a `reduceMotion` prop that turns every animation off, for low-end devices or any host that wants a static chart. `true` behaves as an OS reduced-motion request does; `false` or omitted still follows the OS preference, so the prop can't override a user who asked for less motion.

  The OS preference now also snaps the axis-label fades, which it left animating before. The core gains a `ReduceMotion` float key (`VROOM_FLOAT_REDUCE_MOTION`) for the animations it paces itself, and it drops the line-tip pulse too. On React Native, momentum after a fling is skipped under reduced motion.

  Under reduced motion the candle↔line switch now lands at once instead of crossfading.

### Patch Changes

- 9fc0436: New package `@vroomchart/agent` for driving a chart from AI agents: JSON Schema tool definitions (OpenAI, Anthropic, MCP), a validating `applyAction` reducer over a JSON `ChartState`, `describeChart` and `findSwingLevels` for market context, and a `useAgentChart` React hook (`@vroomchart/agent/react`).

  `@vroomchart/react`: the managed-drawing controls on `historyRef` (`add`, `update`, `remove`, `list`) now see their own edits immediately when called several times before a render.

- Updated dependencies [f0ee85f]
  - @vroomchart/core-wasm@0.25.0

## 0.25.0

### Minor Changes

- c114c40: New `theme.fontData` and `theme.badgeFontData` take font file bytes (e.g. app-bundled fonts): the first for the chart's text, such as axis labels, the second for its badges, which otherwise follow it.

### Patch Changes

- 0099cb1: The loading line ends half a slot short of the plot's edge, where the series' newest point lands.
- Updated dependencies [0099cb1]
  - @vroomchart/core-wasm@0.24.1

## 0.24.0

### Minor Changes

- b78e4fa: `autoscaleY` now stays on: a pinch zooms time only, in any direction, and the price axis no longer rescales.
- 128339c: Redraw the `loading` line as a single sine wave, 7% of the pane in amplitude, drifting leftward, stroked at `lineWidth`, breathing between 14% and 30% of `skeleton`, which now inherits `axisText` instead of `grid`. On hand-off the moving line resolves centre-first onto the candle closes over about 0.9s on Liveline's ease, while the candles grow out of it; in line mode it becomes the series line.

  The hand-off now runs on its own clock: `transitionMs` and `transitionEasing` no longer set its duration or easing, though `transitionMs={0}` still snaps it. If you drive the `@vroomchart/core-wasm` handle directly, call `beginLoadingMorph()` then `beginLoadingReveal()` and keep rendering while `isAnimating()` is true; you no longer drive `setIntervalMorph` to finish it.

- 0bcaf02: New opt-in theme keys `priceDecimals` (fixed label decimals) and `minPriceRangeRatio` (narrowest auto-fit range).
- 153b2ad: New opt-in `theme.yAxisFade`: the price series runs on under the y-axis strip and fades out to the chart's right edge instead of stopping at the strip.
- ad7c615: The simple crosshair's time badge is now a capsule: 15px text on a 20px line, padded 4px by 10px. The new `theme.simpleCrosshairBadgeFontSize` sets its text size.

### Patch Changes

- dd760d6: Axis text colors now keep their own alpha: the label fades scale it instead of overwriting it.
- 34cfa7a: Fading candles no longer show their wick through the body.
- 8800177: With the price axis hidden, the line chart and price lines now run to the chart's right edge instead of stopping at the gutter kept for the axis, and the gutter comes back as the axis shows.
- e4794c6: Pans and pinches stop one candle interval past the newest candle; the 3/4-window allowance and its rubber band are gone. The line chart's tip dot gets more clearance from the right edge.
- 1eb8e6d: Candles in the loading reveal now grow out of the loading line and stay on it until they land. The candle↔line switch grows them out of the line the same way.
- cd9b87b: Live ticks during the loading reveal no longer flash the candles back to grey.
- d5ea13f: Fade the line chart's tip dot and pulse ring with its line, so the line's end no longer shows through the dot while they're translucent.
- 8800177: The line tip's dot and pulse ring now slide off the plot's edge with the line instead of vanishing once the dot's center crosses it.
- Updated dependencies [b78e4fa]
- Updated dependencies [dd760d6]
- Updated dependencies [34cfa7a]
- Updated dependencies [8800177]
- Updated dependencies [128339c]
- Updated dependencies [e4794c6]
- Updated dependencies [0bcaf02]
- Updated dependencies [9b5ff01]
- Updated dependencies [1eb8e6d]
- Updated dependencies [cd9b87b]
- Updated dependencies [153b2ad]
- Updated dependencies [d5ea13f]
- Updated dependencies [ad7c615]
- Updated dependencies [8800177]
  - @vroomchart/core-wasm@0.24.0

## 0.23.0

### Minor Changes

- 31f860f: Badge text color can now be set per badge instead of only through the global `theme.badgeText`. `PriceLine.badgeTextColor` sets the text on one line's y-axis price badge and quantity pill, `crosshair.badgeTextColor` sets the text on the crosshair's badges and plus button, and `theme.priceIndicatorBadgeText` sets the text on the current-price badge. Each falls back to `theme.badgeText` when unset, so nothing changes unless you set them.

  ```tsx
  <VroomChart
    priceLines={[
      {
        id: "tp",
        price: 2555.4,
        color: "#4ade80",
        text: "TP",
        badgeTextColor: "#0b0f14",
      },
    ]}
    crosshair={{ badgeColor: "#9ca3af", badgeTextColor: "#0b0f14" }}
    theme={{ priceIndicatorBadgeText: "#0b0f14" }}
  />
  ```

- 57d62e9: New theme keys style the current-price indicator's dashed line: `priceIndicatorDashLength`, `priceIndicatorDashGap`, `priceIndicatorLineWidth`, `priceIndicatorLineOpacity` and `priceIndicatorRoundCap`. Dash and gap are the lengths you see, so turning on round caps doesn't make the dashes longer. Opacity multiplies the accent color's alpha and leaves the price badge alone. The defaults match today's line (2px dashes, 2px gaps, 1px wide, full opacity, square ends), so nothing changes unless you set them.

### Patch Changes

- 57d62e9: The current-price line's dashes now start at the price pill, so a whole dash always meets it.
- Updated dependencies [31f860f]
- Updated dependencies [57d62e9]
- Updated dependencies [57d62e9]
  - @vroomchart/core-wasm@0.23.0

## 0.22.0

### Minor Changes

- 7198213: Add an `autoscaleY` prop. While it's on and the user hasn't zoomed or scaled either axis, the price axis follows the visible candles during a pan, easing quickly so the high and low always stay in the plot. The vertical part of a one-finger drag is ignored so the fit isn't broken by jitter. Zooming, a pinch, or dragging either axis turns it off until the view is reset or the `seriesKey` changes. A timeframe switch on the same key keeps the current state. The ease is skipped when the OS asks for reduced motion. `@vroomchart/core-wasm` exposes the same mode as `VroomChartHandle.setAutoscaleY(enabled, animate)`.
- eabafde: Add a `crosshair` prop that takes a mode (`'advanced' | 'simple' | 'none'`) or a `CrosshairConfig`.

  - `'advanced'` (default) is the existing crosshair.
  - `'simple'` is a sparkline scrubber: a vertical line that follows x, a time badge at `simple.height` (0 = bottom, 1 = top), and dimming to the right of the line (`simple.dimAhead`, `simple.dimOpacity`).
  - `'none'` stops hover, long-press and press-drag from raising the crosshair or firing `onCrosshair`, and dismisses one that's showing. Pan and zoom still work, and a `crosshairOverride` still draws.

  The config also sets `lineStyle` (`'dashed' | 'dotted' | 'solid'`), `lineWidth`, `timeFormat` (`'datetime' | 'time' | 'date'`), `hour12` and `badgeColor` (the crosshair badge fill, which otherwise follows `theme.crosshairTarget`). `crosshairOffset` and `crosshairButton` are deprecated in favor of `crosshair.offset` and `crosshair.button`.

- 5ce6e16: Rework the line chart's tip pulse to match a live-price knob: a single ring five sixths of the dot radius wide grows out from the dot's edge by twice its width while fading to nothing over 0.9s, then rests, once every 1.5s (was 2.6s) — the same rhythm as Liveline's live dot.

  Two new theme keys: `lineTipPulseOpacity` sets the ring's starting opacity (default 0.4), and `lineTipDotRadius` sets the tip dot's radius in px (default 1.5× `lineWidth`, at least 2px). The ring and the line-mode gutter scale with the dot.

### Patch Changes

- 7b466af: The digits in the current-price, crosshair and price-line axis badges are now centered on the digit height, so a comma no longer nudges them above center, and those pills keep the same height for every price.
- 6d39731: Fix drawing edits jumping back or lagging when the chart's props change mid-drag. Streamed `candles`, a resize or any other prop update re-pushed the committed `drawings` and wiped the live preview: a dragged handle snapped back to where it started, and a translated pencil or path trailed the cursor until release. The edit in progress is now restated right after each re-sync, and a drag is cancelled if the host removes or replaces the drawing being dragged. The `drawings` dependency key is also only serialized once per array instead of on every render.
- 454f03d: Fix candles, volume bars and the line disappearing at the plot edges while still on screen. Every layer now draws each candle whose center is in view plus one past each edge, clipped to the plot, so they run all the way to both edges. The price auto-fit and the crosshair only read candles whose center is in view, so a candle the clip mostly hides never stretches the scale or catches the pointer. `getCrosshairCandle` now returns null on an empty slot (ahead of the newest candle or over a gap in the data), matching `getCrosshairInfo`.
- 5ce6e16: Drop the background-colored ring around the line chart's tip dot. On a dark background it read as a dark outline cutting into the line. The pulse now grows straight out of the dot's edge, and line mode's right gutter is 2px narrower since there is no ring to make room for.
- Updated dependencies [7198213]
- Updated dependencies [7b466af]
- Updated dependencies [eabafde]
- Updated dependencies [454f03d]
- Updated dependencies [5ce6e16]
- Updated dependencies [5ce6e16]
  - @vroomchart/core-wasm@0.22.0

## 0.21.1

### Patch Changes

- 28a360a: Time-axis labels now fade in and out at the left and right edges of the plot as you pan, the same way price labels fade, instead of popping in and out when their text reaches the edge. Gridlines are unchanged.
- Updated dependencies [28a360a]
  - @vroomchart/core-wasm@0.21.1

## 0.21.0

### Minor Changes

- 5034a9a: The crosshair now works over the RSI, MACD and ATR panes: the horizontal line follows the pointer into the pane and its badge reads the pane's value. `CrosshairEvent` gains `indicator` (`{ kind, value }` over a pane, else null), and over a pane `price` is the close of the candle under the line. React Native now reports `price` too.

### Patch Changes

- Updated dependencies [5034a9a]
  - @vroomchart/core-wasm@0.21.0

## 0.20.0

### Minor Changes

- d1826cf: The crosshair plus button now draws inside the crosshair price badge: one pill with the "+" left of the price, and the whole pill is clickable. `CrosshairButtonConfig` is down to `enabled`, `cornerRadius` (now clamped to half the badge height, so large values draw a fully rounded pill; default 6) and `hoverBoost`. **Breaking:** `size`, `background`, `iconColor`, `iconStrokeWidth`, `ring`, `ringColor` and `gap` are removed — the pill takes its colors from the theme (`crosshairTarget` / `badgeText`). `CrosshairButtonEvent.button` is now the pill's rect.

  New `theme.badgeFontSize` (10–14px) sizes the text on every filled badge — the crosshair price and time badges, the current-price badge, and price-line pills unless `priceLinesStyle.fontSize` is set. Omit it (or pass 0) to keep following `axisFontSize`.

### Patch Changes

- Updated dependencies [d1826cf]
  - @vroomchart/core-wasm@0.20.0

## 0.19.0

### Minor Changes

- 87b8833: Add an opt-in crosshair plus button for placing orders from the chart. With `crosshairButton={{ enabled: true }}` a small `+` sits on the crosshair's horizontal line, directly left of the price badge. Clicking or tapping it locks the crosshair and fires `onCrosshairButton` with the price, the time and the button's rect, so the host can render its own order menu beside it. The event fires again with `'move'` whenever the locked button shifts, and with `'close'` when it's dismissed. Size, corner radius, colors, the ring around the plus, the gap and the hover highlight are all configurable.
- 96d0ec4: Add a `priceScaleMode` prop (`'linear' | 'log'`) for a logarithmic price axis. In `'log'` mode equal price ratios take equal vertical distance, and pan, zoom, axis drag and auto-fit all work in log space. The y-axis labels follow TradingView's log tick spacing (e.g. 10k / 20k / 50k / 100k). The host app controls the mode; switching snaps.

### Patch Changes

- Updated dependencies [87b8833]
- Updated dependencies [96d0ec4]
  - @vroomchart/core-wasm@0.19.0

## 0.18.2

### Patch Changes

- f77e842: RSI no longer pins to 100 across flat or zero-backfilled stretches. A window whose closes never moved is now undefined (drawn as a gap), and candles with a close of zero or below are treated as missing data: RSI warms up from the first real candle after them instead of counting the jump from 0 as a gain. The RSI trendline also resumes after a gap instead of stopping for the rest of the chart.
- Updated dependencies [f77e842]
  - @vroomchart/core-wasm@0.18.2

## 0.18.1

### Patch Changes

- Updated dependencies [8f13549]
- Updated dependencies [8f13549]
  - @vroomchart/core-wasm@0.18.1

## 0.18.0

### Minor Changes

- 99c0903: Add a `loading` prop that draws a single line across the plot while a series is
  being fetched, undulating slowly and breathing in and out of view. When the data
  lands the line becomes the chart in two steps: it firms up and reshapes to pass
  through the vertical centre of every candle about to be drawn, then fades out
  while those candles grow outward from it and their colour fades up — so the
  chart resolves into place rather than cutting between scenes.

  The curve is four summed sines at frequencies that aren't multiples of one
  another, each drifting at its own rate, drawn through the same monotone spline
  the line chart uses. Its frequency content is tuned to the texture of real price
  action, so the reshape reads as the same curve coming into focus rather than one
  shape being swapped for another.

  The line shows only when `loading` is true and `candles` is empty, so a
  background refresh leaves the chart the user is reading up and interactive.
  While it's up, gestures, axis text, the price badge, the crosshair and indicator
  panes are all suppressed — the line is unrelated to the asset, so nothing is
  allowed to report a number off it. Style it with the new `theme.skeleton` color,
  which defaults to inheriting `grid` so the line sits in the chart's existing
  tone for structure rather than data; the hand-off shares `transitionMs` /
  `transitionEasing` with the interval switch, and reduced motion holds the line
  still and skips the hand-off.

### Patch Changes

- 58a8d91: Animate the current-price indicator with the candles. The dashed line and its
  price badge mark the latest close, so every tick moved them — but they were read
  straight off the final close while the candle they belong to was still easing
  into place. For the length of the transition the badge sat at a price the chart
  was not yet showing, which read as the indicator coming loose from the series.

  The indicator now rides the same capture and the same clock the candles reshape
  through, so it tracks the newest bar's close edge on every frame instead of only
  at the two ends. Its y is the expression the line chart's tip already uses, which
  glues the badge to the tip by construction rather than by giving the two a
  matching duration. The badge text interpolates alongside the movement, so the
  number always agrees with where the box is sitting, and the accent cross-fades
  when a tick flips the candle's direction instead of snapping from one to the
  other.

  This covers live ticks under `streamTransition: 'transform'` and timeframe
  switches under `intervalTransition: 'transform'`, since both drive the same
  capture. A fade swap is unchanged — there is no geometry to interpolate through
  a cross-dissolve, so the indicator still lands directly. Panned back into
  history the newest candle is off-screen and the capture does not pair with it,
  so the indicator places directly there too, matching the tip marker.

  No API change: the transition and its duration are the existing
  `streamTransition` / `streamTransitionMs` and `intervalTransition` props.

- 3ccff80: Fix the line chart's tip dot being sliced in half by the price axis when the
  view sits on the newest bar. The dot marks the newest close, which a view pinned
  to the latest bar parks within a few pixels of the plot's right edge — closer
  than the dot's own radius — so it was clipped against that edge and read as a
  rendering fault next to the price badge.

  The marker now paints after the axis backgrounds instead of before them, so it
  can use the gutter between the plot and the y-axis strip, and in line mode that
  gutter widens to the dot's radius plus a few pixels of clearance. The dot is
  therefore drawn in full, clear of the axis, in any framing — including a host
  supplied `visibleRange` that ends flush at the newest candle's slot, which
  bypasses the chart's own default framing. The extra gutter eases in with the
  candles-to-line crossfade rather than stepping when the mode changes.

  The pulse ring is deliberately not covered by this. At its widest it is several
  times the dot's radius, and reserving that much gutter would cost the plot real
  estate, so the ring still clips against the axis in tight framings.

- Updated dependencies [58a8d91]
- Updated dependencies [99c0903]
- Updated dependencies [3ccff80]
  - @vroomchart/core-wasm@0.18.0

## 0.17.0

### Minor Changes

- 826b701: Add the Average True Range indicator through a new `atr` prop. ATR renders in
  its own pane below the candles, measuring volatility in price units: True Range
  is the widest of a bar's own high-low span and the two gaps from its extremes to
  the previous close, so an overnight move the bar's range misses still counts.

  `smoothing` chooses how that series is averaged — `'rma'` (Wilder's running
  average, the default every published ATR level assumes), `'sma'`, or `'ema'`.
  The pane fits `0..peak` anchored at its bottom edge, since ATR is strictly
  positive and unbounded, and labels the peak in price units.

  The pane stack now holds three panes rather than two, so RSI, MACD, and ATR can
  all be on at once; they stack in enable order with the most recent at the
  bottom, and the y-axis strip beside each one zooms that pane.

- 409a0a1: Animate indicator lines through timeframe switches. Previously only the candles
  and the close line reshaped when the resolution changed — every moving average,
  VWAP, Bollinger band, Ichimoku line, and the RSI, MACD and ATR panes popped
  straight to the new resolution's values on the first frame, so the indicators
  visibly detached from the price series they describe.

  Each series now captures its outgoing shape before the switch and eases into
  the new one, the same slot pairing the candles use. That covers the Bollinger
  fill and Ichimoku cloud, which are stitched from the same interpolated vertices
  as their edge lines rather than detaching from them, and the MACD histogram,
  whose bars reshape the way candle bodies do. The ATR pane's peak label eases
  between the two fits alongside its curve.

  With `intervalTransition: 'fade'`, the indicator panes used to disappear
  outright — background, divider and all — for the first half of the transition.
  They now fade out with the price series and fade back in with the new data.

  No API change: `intervalTransition` already selected the mode.

- 7fe3fc4: Add inverse Fair Value Gaps, opt-in through `showInverse` on the existing
  `fairValueGaps` prop. A gap that price closes through keeps its place on the
  chart with its polarity flipped — a violated bullish gap becomes bearish
  resistance overhead, a violated bearish gap becomes bullish support — and stays
  there until price reclaims the band by the same rule `fillType` sets.

  The inverse box starts where the original one stops, so the default pairing with
  `deleteAfterFill` reads as one continuous story. It takes its own fill colors
  through `inverseBullishColor` / `inverseBearishColor` and labels itself `iFVG`,
  overridable with `inverseLabel`.

- 7a609cb: Animate live price updates with the new `streamTransition` prop. A chart fed a
  growing `candles` array used to apply every update on the next frame with no
  motion at all: the in-progress bar jumped between shapes, and a newly closed bar
  appeared without the series moving, so at any real tick rate the chart flickered
  rather than ran.

  Set `streamTransition: 'transform'` and the two kinds of update animate
  separately, because they are different motions:

  - A **tick** — the last bar's values change — eases that bar from its old shape
    into its new one, carrying every indicator reading from it along with the
    close line. Ticks that arrive faster than the animation lands resume from the
    shape on screen rather than snapping back, so a fast feed stays smooth.
  - An **append** — a new bar arrives — slides the window one slot left, so the
    series translates and the new bar enters at the right edge. Only when the view
    is still following the newest bar: panned back into history, it is left alone,
    as is a chart driving its own `visibleRange`. A pan or pinch mid-slide takes
    over immediately.

  `streamTransitionMs` sets the duration, defaulting to 150 — shorter than
  `transitionMs`, since ticks can land faster than a 300ms curve. Easing follows
  `transitionEasing`, and a reduced-motion preference snaps.

  Unlike a timeframe switch, the price axis holds still through a tick: the
  interval hasn't changed, so its ticks are still the right ones.

  `streamTransition` defaults to `'none'`, which behaves exactly as before.

- 826f014: Add the Fair Value Gap indicator: shaded boxes over three-candle imbalances,
  where the first and third candles' wicks never overlap and leave a band of price
  that was skipped.

  Gaps are tracked until price trades back through them — settled by a close past
  the far edge or by a wick reaching it — and a filled gap either disappears or
  stops at the bar that filled it. Boxes draw behind the candles with a
  per-direction fill color and opacity, an optional solid/dotted/dashed outline,
  and a label that sits inside the box or out past the newest candle when the
  boxes are extended.

- 7a609cb: Shade the RSI pane where the reading runs past a band. The wash fades out at
  the rule and deepens the further past it the line goes, so the size of an
  excursion reads at a glance rather than just the fact of one — colored from the
  theme's `accentBull` and `accentBear`, and never opaque enough to bury the line
  or the rule. On by default; turn it off with `rsi.extremeFill: false`.
- a1185c8: Add the Ichimoku Cloud indicator as a price-pane overlay via the new `ichimoku`
  prop: Tenkan, Kijun, Senkou Span A/B and Chikou, with the cloud shaded between
  the leading spans and tinted per direction, splitting cleanly at each crossover.

  Each of the five lines takes its own color, width and visibility, and the cloud
  takes a color per direction plus an opacity.

  The leading spans plot 26 bars past the newest candle by default, so the chart
  now reserves that much empty time on the right when it frames itself, and
  enabling the indicator later pulls the view forward to match.

### Patch Changes

- Updated dependencies [826b701]
- Updated dependencies [409a0a1]
- Updated dependencies [7fe3fc4]
- Updated dependencies [7a609cb]
- Updated dependencies [826f014]
- Updated dependencies [7a609cb]
- Updated dependencies [a1185c8]
  - @vroomchart/core-wasm@0.17.0

## 0.16.0

### Minor Changes

- f7585d4: Add footprints: circular badges marking executed trades above the bar they filled in

  Pass executed trades as `footprints` and the chart marks each one above its candle — a `+` badge in the bull color for an entry, a `−` in the bear color for an exit. Style them with `footprintsStyle`.

  Timestamps are raw execution times, not bar-open times: the chart buckets every trade into whichever candle's window contains it and re-buckets on its own whenever the candles change, so one array renders correctly at every interval. At most two badges render per candle — one for its buys, one for its sells — however many fills went into each, stacked so the side whose last fill came first sits nearer the bar.

  Hovering a badge (tapping, on React Native) fires `onFootprint` with every trade on that candle, the badge's on-screen position, and `pane` — the plot rect, axis strips excluded. The chart draws no tooltip of its own; that event is the hook for yours, and `pane` is what lets you pick a side for it without measuring the DOM (the element you'd measure includes the price axis, so it overstates the room beside a badge near the edge).

  Panning, zooming, an axis drag, or raising the crosshair on touch all fire a `'hide'`, so a tooltip is never left anchored to a bar that has moved and you don't need a gesture listener of your own to take it down.

### Patch Changes

- Updated dependencies [f7585d4]
  - @vroomchart/core-wasm@0.16.0

## 0.15.0

### Minor Changes

- 5216a7e: Add a host-controlled default drawing style

  New drawings always stamped a hardcoded `#ff2962ff` stroke, so a host fallback
  (`drawing.color ?? accent`) never won, and CSS swatches previewed that 8-digit
  `#aarrggbb` as red. Pass `drawingStyle` on web and RN `VroomChart` to set the
  stroke (and draft preview) for newly created line, box, pencil, and path
  drawings — 6-digit hex like `'#00FFFF'` is treated as opaque. `fill` applies to
  new boxes only; omit it to keep the 10% stroke tint. Paste still copies the
  source drawing's style.

  Drawings remain web-only on React Native; the prop type-checks there so the
  surfaces stay aligned.

- 5216a7e: Let hosts pick fade or transform for interval switches

  A same-asset resolution change always slot-lerped columns, which looks wrong when the two windows don't share a 1:1 pairing (e.g. a fixed lookback). Pass `intervalTransition="fade"` to fade the old scene out then the new one in; `'transform'` (the default) keeps today's reshape. Same duration and easing as `transitionMs`; reduced motion still snaps.

### Patch Changes

- Updated dependencies [5216a7e]
  - @vroomchart/core-wasm@0.15.0

## 0.14.0

### Minor Changes

- 8a7f04d: Abbreviate million/billion/trillion y-axis labels as M / B / T.

  A market-cap series in the tens of millions was printing `32,192,381.38` and
  widening the price strip to hold it. Assets at or above a million now share a
  compact format (`32.19M`, `34.54B`, `1.20T`) across ticks, the last-price pill,
  the crosshair, and price-line badges. The axis strip sizes to the shorter
  strings. Prices below a million, including thousands with grouping, are
  unchanged.

### Patch Changes

- Updated dependencies [8a7f04d]
  - @vroomchart/core-wasm@0.14.0

## 0.13.0

### Minor Changes

- 63068c2: Add `theme.badgeText`, controlling the text drawn on filled badges.

  The current-price indicator's label was hardcoded white, along with the
  crosshair's price and time badges and the price-line pills. All four now read
  one theme color, so a light theme can make them legible instead of leaving
  white text on a pale fill.

  ```tsx
  <VroomChart theme={{ badgeText: "#1b1f24" }} />
  ```

  Defaults to white, so existing themes render exactly as before.

  **Breaking (core-wasm only):** the `ColorKey` enum drops `TooltipBg` and
  `TooltipText`. Both were vestigial — they had palette defaults but were never
  read by any draw call and were not reachable through `VroomTheme`. Slot 8 is
  now `ColorKey.BadgeText`; slot 7 is `Reserved7`, held empty so the indices
  after it don't shift, since the theme maps hardcode them.

- 63068c2: Add `theme.showXAxis` / `theme.showYAxis` to hide either axis.

  Hiding an axis collapses its strip and hands the reclaimed space to the plot, so
  the candles grow to fill it. The strip's contents — labels, the current-price
  badge, the crosshair and price-line badges — fade out over the first half of the
  collapse, so text is never squeezed into a strip too narrow to hold it. Both
  default to `true` and animate over `transitionMs`, snapping under reduced motion.

  Also fixes the volume-collapse animation not handing back to the render loop
  when it finishes, which could leave the line-tip pulse frozen after toggling
  volume — the same defect fixed for the candle↔line morph in #50.

### Patch Changes

- 3494fa2: Fix the line-tip pulse freezing after a candle → line switch.

  With `lineTipPulse` on, the ring stopped animating once you switched to candle
  mode and back. The chart drives two independent frame loops: the candle↔line
  morph runs its own clock, and a second loop sustains anything the core reports
  as still animating. Settling in line mode is the moment the pulse turns on, but
  the morph loop ended without handing frames over, so the ring sat frozen until
  an unrelated repaint — a pan, a zoom, a data push — happened to restart the
  other loop.

  Every exit from the morph now hands off: the animated completion, the
  `transitionMs: 0` snap, the fresh-handle snap, and the already-at-target
  no-op. Settling in candle mode is unaffected, since there is nothing to
  animate. Reduced motion is also unaffected, as it disables the pulse outright.

- Updated dependencies [63068c2]
- Updated dependencies [63068c2]
  - @vroomchart/core-wasm@0.13.0

## 0.12.0

### Minor Changes

- 92f4c1e: Expose the selected drawing, add `fill` and `locked`, and let managed mode restyle

  Four additions for hosts building formatting UI around drawings (web only):

  - **`onSelectionChange`** fires with the selected `Drawing` and its `rect` — the
    bounds in CSS px relative to the chart container — and again whenever that rect
    moves. The rect is recomputed from live core state once per painted frame, so a
    floating toolbar anchored to it tracks the drawing through pans, zooms, resizes
    and drags rather than snapping into place when the gesture ends. Mid-drag,
    `rect` is live while `selection.drawing` still holds the last committed
    geometry, which reaches you through `onDrawingChange` on release.
  - **`fill`** on `BoxDrawing` paints the rectangle's interior beneath the stroke.
    Note that vroom reads 8-digit hex as `#aarrggbb`, not CSS's `#rrggbbaa` — a
    green at 33% is `'#5400ce2c'`. Boxes without a `fill` are unchanged.
  - **`locked`** on any drawing keeps it selectable — so a toolbar can offer to
    unlock it — while blocking drags, reshapes and delete. Its grab handles are no
    longer drawn, since nothing about it can be grabbed.
  - **`restyle(id, patch)`** on the object published through `historyRef`, for
    changing a drawing's appearance in managed mode (where the chart owns the
    drawings array). It records one undo step and persists like any other edit.
    That type is now named `DrawingControls`; `UndoRedoControls` remains as a
    deprecated alias.

  Drawings created by a gesture now carry their stroke `color` and `width`
  explicitly instead of leaving them unset, so a host color swatch shows what is
  actually on screen. Rendering is unchanged.

  `react-native-vroom-chart` bundles the C++ core, so it takes a patch for the
  rebuilt binary; drawings remain web-only there.

### Patch Changes

- Updated dependencies [92f4c1e]
  - @vroomchart/core-wasm@0.12.0

## 0.11.0

### Minor Changes

- 7ccad07: **Price labels now follow the asset's own scale instead of the tick interval.**
  Deriving decimals from the interval got both ends of the range wrong: a
  five-figure asset printed `84000` where it should read `84,000.00`, and a
  sub-cent one printed `0.000060` where the digits that distinguish it start at
  the seventh decimal.

  Precision is now a fixed five significant digits with a two-decimal floor, keyed
  to the latest close, and prices carry thousands separators:

  | Price       | Renders as    |
  | ----------- | ------------- |
  | 0.000044094 | `0.000044094` |
  | 0.023397    | `0.023397`    |
  | 2513.92     | `2,513.92`    |
  | 80285.20    | `80,285.20`   |

  Because it keys to the asset rather than the visible range, the precision holds
  steady while you pan and zoom rather than shifting under your finger. The y-axis
  strip measures itself against the resulting labels, so it widens to fit nine
  decimals and stays narrow for two. The tick interval keeps one job: a zoom deep
  enough to make adjacent labels collide still adds decimals.

  This applies everywhere a price is drawn — axis labels, the current-price
  indicator, the crosshair badge, and price-line labels.

### Patch Changes

- 7ccad07: **The line chart's tip dot no longer pins itself to the right edge when you pan
  into history.** It anchored to the newest _visible_ close, so scrolling back
  dragged the marker along with the viewport instead of leaving it on the candle
  it belongs to. It now anchors to the newest close in the series and simply
  scrolls off the pane with it, matching the current-price indicator.
- Updated dependencies [7ccad07]
- Updated dependencies [7ccad07]
  - @vroomchart/core-wasm@0.11.0

## 0.10.1

### Patch Changes

- ce6b4a9: **Short series no longer stretch candles to fill the plot.** `defaultCandleWidth`
  is a target body width, not a starting hint: if there aren't enough bars to fill
  the window, empty slots sit to the left of the first candle and each bar stays
  that many pixels wide. Asset switches onto a 9-candle daily series no longer
  draw ~120px-wide bars. Panning that view is a no-op (candles stay right-aligned)
  instead of snapping the bars to the left edge and locking.

  Y-axis labels also pick their decimal places from the tick interval, so a
  0.00–0.04 range no longer prints duplicate `0.01`s, and sub-cent prices
  (including ~1e-7) stay distinguishable.

- Updated dependencies [ce6b4a9]
  - @vroomchart/core-wasm@0.10.1

## 0.10.0

### Minor Changes

- b053080: **The line chart's corners can now be rounded** with a new `lineTension` theme
  field, from `0` (the existing straight segments between closes) to `1` (fully
  smooth). Defaults to `0`, so nothing changes without opting in:

  ```tsx
  theme={{ lineTension: 0.5 }}
  ```

  The curve is monotone-limited rather than a plain spline, which matters for
  price: smoothing can never overshoot into a price that didn't trade. Every peak
  and trough stays on an actual close, and the curve never leaves the range of the
  two closes it connects — so a rounded line can't invent a high that would read as
  a level someone might trade against. The gradient fill beneath the line follows
  the same path, so the two stay flush.

- b053080: **The line chart's newest end is now marked with a dot**, with an optional pulse
  expanding out from behind it. Two new boolean theme fields:

  ```tsx
  theme={{ lineTipDot: true, lineTipPulse: true }}
  ```

  `lineTipDot` defaults to **true**, so line-mode charts pick up the dot without
  any change — the one visible difference in this release for existing consumers.
  Set it to `false` to opt out. Everything about it is derived rather than
  separately configurable: the dot takes `line` for its color and scales its radius
  off `lineWidth`, wrapped in a 2px ring of `background` that separates it from the
  line's own stroke cap.

  `lineTipPulse` defaults to **false**. When on, a ring expands out of the dot and
  fades, once every 2.6 seconds, with a rest between beats. Because the ring never
  settles, turning it on
  keeps the chart repainting continuously; leave it off for charts that should be
  able to go idle. An OS reduced-motion preference suppresses the pulse (the dot
  stays), the same bargain the candle↔line morph already strikes when it keeps its
  crossfade but skips the collapse.

  The pulse is driven entirely by the core's frame clock rather than a host
  animation loop, so it needs nothing from consumers and stays in step with the
  candle↔line and interval morphs — the dot rides the line's end through a
  timeframe switch instead of detaching from it.

  **The default view now leaves a gap between the newest candle and the price
  axis**, on candles and the line alike. Previously the newest bar sat flush
  against the axis, which read as cramped and left the pulse ring nowhere to expand
  into. Charts that pass an explicit `visibleRange` are unaffected, and a timeframe
  switch carries the gap over so it stays put.

### Patch Changes

- Updated dependencies [b053080]
- Updated dependencies [b053080]
  - @vroomchart/core-wasm@0.10.0

## 0.9.0

### Minor Changes

- 5e26557: **New `path` drawing tool** — a multi-segment polyline that ends in an arrowhead,
  for marking out a move leg by leg.

  Set `tool="path"` in draw mode. The first click drops the starting vertex and
  each click after adds a segment, with a preview segment tracking the cursor in
  between. Since there's no point count to finish on, the path ends when you say
  so: **Escape**, **double-click**, or **right-click** all keep it as drawn, and
  **⌘Z / Backspace / Delete** take back the last vertex. Hold **Shift** to
  constrain a segment to 45°. Once committed every vertex is its own drag handle,
  so a leg can be reshaped without redrawing. Capped at 64 vertices.

  `DrawTool` gains `'path'` and the `Drawing` union gains a `PathDrawing` variant
  (variable-length `points`, like `'pencil'`). Code that already narrows on `type`
  before reading `points[1]` is unaffected. `LineDrawing`, `BoxDrawing`,
  `PencilDrawing` and `PathDrawing` are now all exported from `@vroomchart/react`.

  Persisted payloads are unchanged in shape (no envelope version bump); a build
  without the path tool drops unknown drawings on load as before.

  Drawing remains web-only, so `react-native-vroom-chart` is unaffected.

### Patch Changes

- Updated dependencies [5e26557]
  - @vroomchart/core-wasm@0.9.0

## 0.8.0

### Minor Changes

- a5df8f1: Animate the candles themselves across a timeframe switch: each one slides and
  stretches into the shape of its counterpart in the new interval instead of the
  whole series jumping.

  Because the time axis preserves each candle's pixel slot across a switch, the
  k-th candle from the right edge occupies the same columns before and after — so
  only y has to move. The core now captures the outgoing wick and body geometry
  (as price-band fractions, which keeps frame 0 pixel-identical to the pre-switch
  frame and survives a resize mid-animation) and interpolates each slot toward its
  new counterpart. A candle that changes direction crossfades its color; a slot
  present on only one side fades rather than pops.

  Add `transitionEasing` (`'linear' | 'ease-in' | 'ease-out' | 'ease-in-out'`,
  default `'ease-in-out'`) alongside `transitionMs`, which now covers both this
  animation and the candle↔line switch. `transitionMs={0}` or an OS reduced-motion
  preference snaps as before, skipping the capture entirely.

  Two new handle methods back this, both web-only for now:
  `beginIntervalMorph` captures the geometry and `setIntervalMorph` advances the
  animation. Volume bars, overlays and indicators still snap.

- 6ece5a9: Give every indicator config one set of naming conventions, and bring RSI and
  VWAP up to the styling other indicators already had.

  RSI now takes colors, widths, and visibility for the index line, the trendline,
  and the pair of dashed band rules, plus an SMA/EMA choice for the trendline
  (`maType`). VWAP keeps its `color` and `width` but is now marshalled as a struct
  like the rest. Both are unchanged visually until you set something: unset colors
  and widths still resolve to the stock look in the renderer.

  `'sma' | 'ema'` is now the shared `MAKind` union wherever it appears, matching
  how `MASource` is already shared.

  Renamed fields:

  | Before                                               | After                                     |
  | ---------------------------------------------------- | ----------------------------------------- |
  | `MovingAverageOverlay.kind`                          | `maType`                                  |
  | `MovingAverageOverlay.length`                        | `period`                                  |
  | `BollingerBandsConfig.basis`                         | `maType`                                  |
  | `BollingerBandsConfig.fill`                          | `fillVisible`                             |
  | `RSIConfig.maEnabled`                                | `maVisible`                               |
  | `MACDConfig.macdColor` / `macdWidth` / `macdVisible` | `lineColor` / `lineWidth` / `lineVisible` |

  The low-level `VroomChartHandle.setRSI` and `setVWAP` now take a single spec
  object instead of positional arguments, matching `setMACD` and `setBollinger`.

- a5df8f1: Line-chart mode now defaults to a violet stroke and fills a gradient beneath the
  line.

  The default `lineColor` moves from the neutral foreground to `#8957e5`, matching
  the RSI line. A gradient using that same color is now filled under the polyline,
  strongest at the line's peak and ramping to fully transparent at the bottom of
  the price pane. It fades in with the candle-to-line morph and reshapes with the
  line through a timeframe switch, since it's built from the same vertices.

  New `theme.lineGradientOpacity` sets the fill's strength at its strongest point
  (default 0.28); set it to 0 to render the bare line as before.

  The fill draws behind the volume bars rather than with the line, so bars stay
  legible on top of it. Skia's linear-gradient API differs between the Skia the
  WASM build uses and the one react-native-skia bundles; the selection shim that
  already existed for liquidity bands moved into a shared `gradient.h` so both
  layers build the ramp the same way.

- a5df8f1: Animate the line chart across a timeframe switch: each vertex slides to its new
  close instead of the whole polyline jumping.

  Line mode reuses the geometry the candle interval morph already captures — a
  snapshot's `x` and `close` fractions are exactly what a polyline vertex needs —
  so `transitionMs` and `transitionEasing` drive it with no extra API. Vertices
  pair by slot, the same position-from-the-right-edge rule the candle morph uses,
  so only y moves.

  The close line now has its own entry point rather than borrowing the MA-overlay
  routine, which also drops a per-frame heap allocation on the line-mode draw path.
  Indicator overlays (SMA/EMA, VWAP, Bollinger) and volume still snap; their series
  aren't candle closes, so the capture can't stand in for them.

- 6ece5a9: Expand the MACD config beyond its four lengths.

  Inputs gain a price `source` and an SMA/EMA choice for the fast and slow legs
  (`maType`) and for the signal line (`signalMaType`). Styling gains per-series
  color, width, and visibility for the MACD and signal lines, four histogram
  colors (above and below zero, each with a shade for bars building and a lighter
  one for bars easing back toward zero), and a configurable zero line. Hiding a
  series rescales the pane around what is left on show.

  Every new field is optional and falls back to the previous look, so existing
  charts render unchanged: histogram bars still follow `theme.accentBull` /
  `theme.accentBear`, and an unset fading color derives from its base at half
  opacity.

  The low-level `VroomChartHandle.setMACD` now takes a single spec object instead
  of four positional arguments. Consumers of the `<VroomChart>` components are
  unaffected.

- a5df8f1: Scale-lock the price axis across a timeframe switch, so candles keep their
  vertical size when the interval changes.

  Switching intervals re-buckets the same price action into a smaller or larger
  high-low span. The time axis already preserved each candle's pixel width; the
  price axis dropped back to auto-fit, which threw away any zoom the user had
  applied to the y-axis and made the candles abruptly shrink or grow. The switch
  now rescales that zoom instead: the visible high-low envelope keeps the exact
  pixel height and position it had a frame earlier, and the price labels crossfade
  to the new values.

  Auto-y is unchanged — auto-fit widens the envelope by a fixed factor, so its
  pixel height was already interval-invariant.

  Two new handle methods back this, both web-only for now: `getVisiblePriceEnvelope`
  reads the visible min-low/max-high, and `preservePriceEnvelope` applies the
  rescale (a no-op in auto-y mode).

- a5df8f1: Volume bars are now configurable through a `volume` prop, alongside the other
  indicators:

  ```tsx
  <VroomChart
    candles={candles}
    volume={{ enabled: true, opacity: 0.35, height: 0.25, radius: 2 }}
  />
  ```

  - `enabled` toggles the bars. It defaults to `true`, so omitting the prop leaves
    existing charts unchanged; pass `{ enabled: false }` to hide them.
  - `opacity` (default 0.5) sets how much quieter the bars read than the candles.
  - `height` (default 0.2) is the tallest bar as a fraction of the price pane.
    It's a ceiling rather than a reserved strip, matching the conventional volume
    overlay: raising it lets the bars reach further up over the candles instead of
    compressing them.
  - `radius`, `upColor` and `downColor` restyle the bars, defaulting to
    `theme.volumeRadius` and `theme.accentBull` / `theme.accentBear`.

  `theme.volumeRadius` is deprecated in favor of `volume.radius`, which sits with
  the rest of the volume styling. It still applies when `volume.radius` is omitted.

- a5df8f1: Toggling `volume.enabled` now animates the bars instead of snapping them.

  Turning volume off sinks the bars out of view in a staggered cascade: each bar
  falls over the last `height / tallestHeight` of the transition, so the tallest
  starts immediately and takes the whole window, shorter bars start progressively
  later, and every bar reaches the axis at the same moment. Turning volume back on
  plays the same timeline backwards, which brings the shortest bars home first and
  lands the tallest last.

  Because each bar runs on its own window, the easing has to be applied per bar
  rather than to the animation as a whole — the host feeds the core linear progress
  and the core applies `transitionEasing` inside each window. A bar too short to
  warrant its own window gets a floor so it falls rather than pops, and toggling
  mid-animation reverses from wherever the bars are instead of jumping.

  `transitionMs` and `transitionEasing` drive it, matching the candle↔line and
  timeframe transitions; `transitionMs: 0` or `prefers-reduced-motion` still snaps.
  No API change — `volume.enabled` is unchanged.

### Patch Changes

- a5df8f1: Fix axis label fades never animating on web, and swap the axes with a fade-out
  then fade-in across a timeframe switch instead of letting them snap.

  The label fade machinery has been in place for a while, but on web it never ran:
  `vroom_chart_draw` — the entry point the WASM build uses — called `draw_chart`
  directly, while the per-frame `dt` was computed in `rebuild_chart_picture`, which
  only the React Native SkPicture path goes through. `dt` therefore sat at 0
  forever, and 0 is the fade updaters' "snap to target" signal. The clock now lives
  in `draw_chart`, so both hosts tick it.

  A second snap hid behind the first: a gap over 100ms clamped `dt` to 0, the very
  thing the surrounding comment said the clamp was there to prevent. Since a
  discrete event (timeframe switch, asset switch) always starts from an idle chart,
  its first frame took the snap path and finished every fade at once. Long gaps now
  clamp to a nominal frame instead.

  An interval morph then hands the axes to a two-phase envelope: the pre-switch
  ticks fade out over the first half of the morph, the new ones fade in over the
  second. Nothing translates. Both halves are clocked off the morph's eased
  progress, so the axes take `transitionMs`, follow `transitionEasing`, and land
  with the candles. While fading out, the axes stay laid out against the captured
  pre-switch scale and window rather than the new ones, so a label is never drawn
  anywhere it wasn't already; the tick set is swapped at the midpoint, when the axis
  is fully transparent.

- 6ece5a9: Show the newest candle on first render instead of hiding it behind the price
  axis.

  The default framing pinned the right edge of the visible window to the last
  candle's `timeMs`. A candle occupies the slot `[timeMs, timeMs + duration)` and
  draws centered in it, so that put the newest candle's center half a slot past
  the plot area and its whole body inside the reserved y-axis strip, which the
  renderer then paints over. The last-price line and badge still rendered, so the
  price was visible but the candle it came from was not — it only appeared once
  the user panned right.

  The window now ends at the last slot's end, so the newest candle sits flush
  against the right edge of the plot area. This applies to both the
  `defaultCandleWidth`-driven framing and the legacy "most recent ~80 candles"
  fallback, and to `resetView` since it re-runs the same framing.

- Updated dependencies [a5df8f1]
- Updated dependencies [a5df8f1]
- Updated dependencies [6ece5a9]
- Updated dependencies [6ece5a9]
- Updated dependencies [a5df8f1]
- Updated dependencies [a5df8f1]
- Updated dependencies [6ece5a9]
- Updated dependencies [a5df8f1]
- Updated dependencies [a5df8f1]
- Updated dependencies [a5df8f1]
  - @vroomchart/core-wasm@0.8.0

## 0.7.0

### Minor Changes

- eead2e2: Add consumer-supplied horizontal price status lines, in the style of the order
  and position lines trading terminals draw. Pass `priceLines` to render a line at
  a price with a label group — body text, an optional quantity segment, and an
  optional close button — plus a matching badge in the price axis.

  Lines can be dragged vertically when `draggable` is set: `onPriceLineDrag` fires
  continuously and `onPriceLineDragEnd` fires on drop, and because `priceLines` is
  a controlled prop a host that rejects the move simply doesn't update state and
  the line snaps back. Supplying `onPriceLineClose` renders the close button on
  lines marked `closable`. Escape cancels an in-progress drag on web, where the
  hovered segment also brightens and the cursor becomes `ns-resize`.

  Rendering and hit-testing live in the C++ core, so web and React Native share
  one implementation.

### Patch Changes

- Updated dependencies [eead2e2]
  - @vroomchart/core-wasm@0.7.0

## 0.6.0

### Minor Changes

- 9feb921: Add a Bollinger Bands overlay indicator (`bollingerBands` prop): a basis
  SMA/EMA over a configurable period with upper/lower bands at ± N population
  standard deviations, per-line colors/widths, and an optional translucent fill
  between the bands. Defaults match the standard settings (20-period SMA of close, ±2σ).

### Patch Changes

- Updated dependencies [9feb921]
  - @vroomchart/core-wasm@0.6.0

## 0.5.0

### Minor Changes

- c2f1d1a: New **box** drawing tool (web) — an axis-aligned rectangle annotation, alongside the
  existing line:

  - **`tool="box"`** — in `draw` mode, click to place one corner and click again to
    commit. A live preview rectangle tracks the cursor between the two clicks; hold
    **Shift** to constrain it to a perfect square.
  - **4 corner anchors** — selecting a box shows a handle on each corner. Dragging one
    resizes the box from that corner while the diagonally opposite corner stays fixed,
    so all four corners always stay at 90°. Shift snaps to a square here too.
  - **Move / edit** — the faint interior fill is grabbable to drag the whole box; delete
    and copy/paste work exactly as they do for lines.
  - **Persistence** — boxes serialize through the same `drawingStore` envelope as lines.
    The `Drawing` type's `type` field widens to `'line' | 'box'`, with `points` holding
    the two opposite corners; `DrawTool` widens to `'line' | 'box'`.

  Additive — existing line drawings and their behavior are unchanged.

- b705ea8: New **pencil** drawing tool (web) — freehand strokes, alongside the existing line
  and box:

  - **`tool="pencil"`** — press and drag to draw for as long as the button is held;
    releasing commits the stroke (`onDrawingComplete`). The tool stays active so you
    can draw several strokes in a row. The path is rendered as a smoothed,
    constant-width stroke with round caps.
  - **Translate-only editing** — a committed stroke is never reshaped. Selecting it
    shows anchors on its first and last point as a visual cue that it can be moved;
    dragging an anchor translates the whole path exactly like dragging any other
    part of it. Delete and copy/paste work as they do for the other tools.
  - **Automatic thinning** — a drag generates hundreds of samples, so strokes are
    simplified before being committed and persisted (typically a few dozen points),
    keeping `drawingStore` payloads reasonable.

  **`Drawing` is now a discriminated union.** `'line'` and `'box'` keep their exact
  `[DrawPoint, DrawPoint]` tuple; `'pencil'` carries a variable-length
  `DrawPoint[]`. Code that reads `points[1]` on a general `Drawing` now needs to
  narrow on `type` first — existing code that already works with a known line or
  box is unaffected. `LineDrawing`, `BoxDrawing` and `PencilDrawing` are exported.

  Persisted payloads are unchanged in shape (no envelope version bump); a build
  without the pencil tool drops unknown strokes on load as before. Deserialization
  now also validates each drawing's `points`, so a corrupt entry from a store is
  dropped instead of reaching the renderer.

### Patch Changes

- Updated dependencies [c2f1d1a]
- Updated dependencies [a947d48]
- Updated dependencies [b705ea8]
  - @vroomchart/core-wasm@0.5.0

## 0.4.0

### Minor Changes

- 727c79d: Line chart mode with an animated candle↔line transition (web + React Native):

  - **`chartType` prop** (`'candles' | 'line'`) — `'line'` hides the candles and draws
    a polyline through each candle's close. Volume, indicators (RSI/MACD/MAs/VWAP),
    crosshair, and drawings all keep rendering. Style the line with `theme.lineColor`
    and `theme.lineWidth`.
  - **Animated transition** — switching `chartType` smoothly morphs between the two:
    each candle collapses toward its close as the connecting line fades in (and the
    reverse). Control the duration with the new **`transitionMs`** prop (default ~300 ms;
    `0` snaps instantly). Honors `prefers-reduced-motion` on web (a plain cross-fade with
    no vertical motion) and retargets smoothly if toggled mid-transition.

  Both are additive and default to the previous behavior (candlesticks).

### Patch Changes

- Updated dependencies [727c79d]
  - @vroomchart/core-wasm@0.4.0

## 0.3.0

### Minor Changes

- c09c30f: Line tool editing + managed drawing persistence (web):

  - **Select, edit, and delete lines** — click a line to select it (endpoint handles
    appear), drag a handle to move an endpoint, drag the line body to translate the
    whole line, and press Delete/Backspace to remove a selected line.
  - **Copy / paste** a selected line with Cmd/Ctrl+C / Cmd/Ctrl+V — pasted under the
    crosshair at the same grab point, or above/below the original when the pointer
    hasn't moved.
  - **Shift-constrained drawing** — hold Shift while placing the second point to snap
    the line to the nearest 45°.
  - **Cancel an in-progress line** — Escape/Delete/Backspace after the first point
    cancels it while staying in draw mode.
  - **Managed drawing persistence** — new optional `drawingStore` prop. Provide a
    small string key-value adapter and the chart owns, loads, and saves drawings for
    you (keyed by `seriesKey`, so they persist across timeframes but not markets),
    instead of wiring the controlled `drawings` prop + `onDrawing*` callbacks. The
    stored string is a versioned, migratable envelope owned by the library, so the
    adapter never changes as the drawing schema grows. `serializeDrawings` /
    `deserializeDrawings` helpers are exported for pre-seeding or import/export.

  All additive — the controlled `drawings` model is unchanged. Drawing tools remain
  web-only.

### Patch Changes

- Updated dependencies [c09c30f]
  - @vroomchart/core-wasm@0.3.0

## 0.2.0

### Minor Changes

- Candle styling + initial-zoom controls (web + React Native):

  - `defaultCandleWidth` prop — drive the initial zoom from a target candle body width.
  - Candle body border now draws **inside** the body (never changes candle width) and can be hidden.
  - New `setFloat` theme-float bridge, exposing configurable numeric/boolean theme fields:
    - `theme.wickWidth` — wick stroke width (px)
    - `theme.candleRadius` — candle body corner radius (px)
    - `theme.wickRoundCap` — rounded wick end caps
    - `theme.volumeRadius` — rounded top corners on volume bars

  All new styling defaults to off, so existing charts are visually unchanged.

### Patch Changes

- Updated dependencies
  - @vroomchart/core-wasm@0.2.0

## 0.1.7

### Patch Changes

- cb61128: feat: liquidity bands overlay (order-book depth)

  Render resting-order / L2 liquidity as horizontal price-interval bands behind the
  candles. Each band is anchored at the inner edge of the price axis, stretches left
  and fades out with a gradient, is colored by buy/sell side, and takes its opacity
  from the order volume. Bands are defined in price space so they scale with the
  y-axis. New controlled `liquidity` prop on `<VroomChart>` (`LiquidityConfig` /
  `LiquidityBand`), plumbed through the core (`vroom_chart_set_liquidity`), the WASM
  handle (`setLiquidity`), and React.

- Updated dependencies [cb61128]
  - @vroomchart/core-wasm@0.1.5

## 0.1.6

### Patch Changes

- fd4636d: Fix cross-chart viewport reset with gappy candle series. Streaming an in-place update (or append) to a chart whose series has interior gaps — missing bars from downtime / illiquid periods — was misclassified as a full data reset, snapping the panned/zoomed viewport back to auto-fit. Stream detection now locates the previous last bar by timestamp (binary search) rather than a uniform-grid index, so it tolerates non-uniform grids. Most visible with two charts on different timeframes, where the deeper-history pane accumulates gaps.

## 0.1.5

### Patch Changes

- c9c78da: Cross-chart crosshair sync: hovering one chart can drive another's crosshair. Adds `price` to the `onCrosshair` event, a controlled `crosshairOverride` prop to mirror a crosshair in data space, and the `setCrosshairData(timeMs, price)` handle / `vroom_chart_set_crosshair_data` core method. The `onCrosshair` `move` event now also fires on vertical (price) moves within a candle so the synced price stays current.
- Updated dependencies [c9c78da]
  - @vroomchart/core-wasm@0.1.4

## 0.1.4

### Patch Changes

- Republish: 0.1.3 shipped an unresolvable `workspace:*` dependency on @vroomchart/core-wasm (published with npm publish, which does not rewrite the workspace protocol)

## 0.1.3

### Patch Changes

- 955df2c: Improve chart handling when switching time frames and assets: constant candle width across timeframe changes, full view reset on symbol change, continuous y auto-fit
- Updated dependencies [955df2c]
  - @vroomchart/core-wasm@0.1.3

## 0.1.2

### Patch Changes

- Customizable candle/indicator styling and new web gestures.

  - Per-variant candle border and wick colors (`borderBull`/`borderBear`,
    `wickBull`/`wickBear`) that inherit the body fill when left transparent.
  - Generic `accentBull`/`accentBear` colors for the current-price indicator,
    volume bars, and MACD histogram, decoupled from the candle bull/bear colors.
  - Web: draggable separator to resize the indicator band vs the price pane
    without rescaling candles, and a scalable indicator y-axis (drag the strip
    beside an RSI/MACD pane to zoom its value range independently).

- Updated dependencies
  - @vroomchart/core-wasm@0.1.2

## 0.1.1

### Patch Changes

- x-axis: calendar-aware tick labels (month/year cadences) so labels no longer overlap when zoomed out, and extend the future-scroll cap to 25% candles visible with rubber-band resistance.
- Updated dependencies
  - @vroomchart/core-wasm@0.1.1

## 0.1.0

### Minor Changes

- 5649f45: Initial public release.

  - `react-native-vroom-chart` — Skia candlestick chart for React Native (iOS native + JS), with RSI/MACD/MA/VWAP indicators, theming, crosshair, and pan/zoom/axis gestures.
  - `@vroomchart/core-wasm` — framework-agnostic web core: the C++/Skia renderer compiled to WebAssembly (bundled), with a Canvas2D fallback.
  - `@vroomchart/react` — React DOM `<VroomChart>` over the WASM core, API-matched to the React Native component.

### Patch Changes

- Updated dependencies [5649f45]
  - @vroomchart/core-wasm@0.1.0
