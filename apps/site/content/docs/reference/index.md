---
title: "Overview"
description: "Every type and function exported by react-native-vroom-chart and @vroomchart/react."
---

## Type Aliases

| Type Alias | Description |
| ------ | ------ |
| [ATRConfig](type-aliases/ATRConfig.md) | ATR (Average True Range) indicator config. Rendered in its own pane below the candles: a single line measuring volatility in price units. |
| [ATRSmoothing](type-aliases/ATRSmoothing.md) | How the true-range series is smoothed into ATR. `'rma'` is Wilder's original (alpha = 1/period) and the conventional default; the other two are the ordinary moving averages applied to the same series. |
| [BollingerBandsConfig](type-aliases/BollingerBandsConfig.md) | Bollinger Bands overlay config. A basis moving average of `source` over `period`, banded at ± `stdDev` × population standard deviation of the same window, drawn as three lines on the price pane with an optional translucent fill between the bands. No pane is reserved. |
| [BoxDrawing](type-aliases/BoxDrawing.md) | An axis-aligned rectangle whose two opposite corners are `points[0]` and `points[1]` (the other two corners are derived). |
| [Candle](type-aliases/Candle.md) | A single OHLCV bar. `candles` is an array of these. |
| [ChartControls](type-aliases/ChartControls.md) | Programmatic controls for a mounted chart, received through the `chartRef` prop. |
| [ChartMode](type-aliases/ChartMode.md) | Chart interaction mode. 'pan' — default: drag to pan, pinch/wheel to zoom, hover/long-press crosshair. 'draw' — left-clicks place drawing points; panning/zooming are suppressed. |
| [ChartType](type-aliases/ChartType.md) | How the price series is drawn. 'candles' — default: candlestick bodies + wicks. 'line' — a single polyline through each candle's close. Volume, indicators, overlays, crosshair, and drawings still render. |
| [CrosshairButtonConfig](type-aliases/CrosshairButtonConfig.md) | The crosshair plus button: a "+" drawn inside the crosshair's price badge, turning the whole badge into a button — the order-entry affordance. |
| [CrosshairButtonEvent](type-aliases/CrosshairButtonEvent.md) | Fired when the crosshair plus button is activated and the crosshair locks (`'open'`), when the locked button moves on screen (`'move'`), and when it unlocks (`'close'`). |
| [CrosshairConfig](type-aliases/CrosshairConfig.md) | Crosshair behavior and look. Every field is optional; colors come from the theme (`crosshair` for the lines, `crosshairTarget` for the ring and badge fill, `badgeText` for badge text) unless `badgeColor` / `badgeTextColor` set the badge fill / text. |
| [CrosshairEvent](type-aliases/CrosshairEvent.md) | Payload passed to `onCrosshair` as the crosshair shows, moves, or hides. |
| [CrosshairIndicatorKind](type-aliases/CrosshairIndicatorKind.md) | A below-chart indicator pane the crosshair can read. |
| [CrosshairLineStyle](type-aliases/CrosshairLineStyle.md) | Stroke pattern for the crosshair lines. |
| [CrosshairMode](type-aliases/CrosshairMode.md) | Which crosshair hover, long-press and press-drag raise. 'advanced' — default: vertical and horizontal lines, a ring where they meet, a time badge in the x-axis strip and a price (or indicator) badge in the y-axis strip. The plus button lives here. 'simple' — one vertical line snapped to the candle, with a time badge on top. Dragging moves it along the time axis only. Suits sparkline-style charts. See [CrosshairConfig.simple](type-aliases/CrosshairConfig.md#simple). 'none' — gestures never raise a crosshair or fire `onCrosshair`, and one already up is dismissed with a `'hide'`. Pan and zoom are unaffected, and a `crosshairOverride` still draws. |
| [CrosshairTimeFormat](type-aliases/CrosshairTimeFormat.md) | The crosshair time badge's text, in local time. 'datetime' — `10/14 11:30` 'time' — `11:30` 'date' — `Oct 14` |
| [DataTransition](type-aliases/DataTransition.md) | How a new `candles` array relates to the one the chart already holds: `'initial'` is the first data, `'stream'` a live update to the same series, `'timeframe'` the same asset re-bucketed into a different interval, and `'reset'` a different series entirely. |
| [DefaultDrawingStyle](type-aliases/DefaultDrawingStyle.md) | Default appearance for drawings the user creates — the live draft and the object handed to `onDrawingComplete`. Paste copies the source drawing's style instead of this default. |
| [Drawing](type-aliases/Drawing.md) | A committed drawing. Pass an array of these via the `drawings` prop to render persisted annotations; the chart appends a new one (via `onDrawingComplete`) each time the user finishes drawing. |
| [DrawingDraftControls](type-aliases/DrawingDraftControls.md) | Controls for the drawing being placed, received through `drawingRef`. |
| [DrawingProgress](type-aliases/DrawingProgress.md) | Where the user is in placing a drawing on touch. Line, box and path place points one tap at a time at a cursor the user drags into position; a pencil stroke follows the finger and reports 0 until it is committed. |
| [DrawingRect](type-aliases/DrawingRect.md) | An axis-aligned rectangle in CSS px, relative to the chart container. |
| [DrawingSelection](type-aliases/DrawingSelection.md) | The currently selected drawing and where it sits on screen. |
| [DrawPoint](type-aliases/DrawPoint.md) | A drawing anchor in data space, so it stays glued to the candles on pan/zoom. |
| [DrawTool](type-aliases/DrawTool.md) | Active drawing tool while in `draw` mode. `null` draws nothing. |
| [FairValueGapsConfig](type-aliases/FairValueGapsConfig.md) | Fair Value Gap overlay config. Shaded boxes on the price pane marking three-candle imbalances — a run so fast the first and third candles' wicks never overlap, leaving a band of price that was skipped. |
| [Footprint](type-aliases/Footprint.md) | A single filled trade, drawn as a circular badge above the candle it fell in — the "footprint" a trader leaves on the chart: `buy` marks an entry (a `+` badge in the bull color), `sell` marks an exit (a `−` badge in the bear color). In line mode the badge sits centered on the line at that candle's close, and it glides between the two positions as the chart type animates. |
| [FootprintEvent](type-aliases/FootprintEvent.md) | Fired when the pointer enters, moves between, or leaves footprint badges (on touch platforms, when one is tapped or dismissed). |
| [FootprintSide](type-aliases/FootprintSide.md) | Which side of a position a footprint marks. |
| [FootprintsStyle](type-aliases/FootprintsStyle.md) | Shared layout/style for every footprint badge, passed via `footprintsStyle`. |
| [IchimokuConfig](type-aliases/IchimokuConfig.md) | Ichimoku Kinko Hyo overlay config. Five lines on the price pane plus the cloud (kumo) shaded between the two leading spans. No pane is reserved. |
| [IntervalTransition](type-aliases/IntervalTransition.md) | How a same-asset interval switch animates. `'transform'` (default) lerps each visible column into its counterpart. `'fade'` fades the old scene out then the new one in — use when the two windows don’t share a 1:1 pairing (e.g. a fixed lookback). |
| [LineDrawing](type-aliases/LineDrawing.md) | A two-point trendline from `points[0]` to `points[1]`. |
| [MACDConfig](type-aliases/MACDConfig.md) | MACD indicator config. Rendered in its own pane below the candles: the gap between a fast and a slow moving average, a signal line smoothing that gap, and a histogram of the distance between the two. |
| [MAKind](type-aliases/MAKind.md) | Averaging used by a moving average: simple or exponential. |
| [MASource](type-aliases/MASource.md) | Price source for a moving average. |
| [MovingAverageOverlay](type-aliases/MovingAverageOverlay.md) | A moving-average overlay line drawn on the price pane. Provide an array of these via `movingAverages` to render a ribbon of SMA/EMA lines. |
| [PathDrawing](type-aliases/PathDrawing.md) | A multi-segment path: straight segments through `points`, in order, ending in an arrowhead on the last vertex. Like a pencil stroke it holds a variable number of points, but every one was placed deliberately (one click each), so each is an individually draggable handle once the path is committed. |
| [PencilDrawing](type-aliases/PencilDrawing.md) | A freehand pencil stroke: an open path through `points`, in order. Unlike the other tools a stroke has a variable number of points, and once committed it can only be translated — never reshaped. |
| [PlotRect](type-aliases/PlotRect.md) | The chart's plot area in logical px relative to the chart element's top-left: the candles and everything drawn over them, with the price and time axis strips excluded. |
| [PriceLine](type-aliases/PriceLine.md) | A consumer-supplied horizontal status line at a fixed price — the primitive behind resting limit orders, take-profits, stop-losses and liquidation levels. |
| [PriceLinesStyle](type-aliases/PriceLinesStyle.md) | Shared layout/style for every price line, passed via `priceLinesStyle`. |
| [PriceScaleMode](type-aliases/PriceScaleMode.md) | How prices map onto the y-axis. 'linear' — default: equal price differences take equal vertical distance. 'log' — logarithmic: equal price *ratios* take equal vertical distance (a move from 10 to 20 is as tall as 100 to 200). Suits long lookbacks and assets that have moved by orders of magnitude. |
| [RSIConfig](type-aliases/RSIConfig.md) | RSI indicator config. Rendered in a pane below the candles when enabled: the RSI line, an optional moving-average trendline over it, and two dashed rules at the overbought and oversold levels. |
| [ScrollToLatestOptions](type-aliases/ScrollToLatestOptions.md) | How [ChartControls.scrollToLatest](type-aliases/ChartControls.md#scrolltolatest) gets there. |
| [StreamTransition](type-aliases/StreamTransition.md) | How a live update to the series being displayed animates. `'none'` (default) applies it on the next frame with no animation and leaves the viewport where it is. `'transform'` eases the in-progress bar into its new values and, when the view is already pinned to the newest bar, slides the series left as each new bar arrives. |
| [TransitionEasing](type-aliases/TransitionEasing.md) | Easing curve for animated transitions (candle↔line and interval switches). Defaults to `'ease-in-out'`. |
| [VisibleRange](type-aliases/VisibleRange.md) | A time window over the candle data, as Unix epoch milliseconds. |
| [VolumeConfig](type-aliases/VolumeConfig.md) | Volume bar config. One bottom-anchored bar per candle on the price pane, drawn under the candles and sharing their x position and body width. |
| [VroomChartProps](type-aliases/VroomChartProps.md) | Props for the [VroomChart](functions/VroomChart.md) component. The cross-platform props come from VroomChartCoreProps; `style` is the React Native flavor. |
| [VroomColor](type-aliases/VroomColor.md) | A color value: a hex string (`'#0d1117'`, or 8-digit `'#aarrggbb'`) or a packed ARGB number. In `VroomTheme` every field is optional — omitted colors keep the library default. |
| [VroomTheme](type-aliases/VroomTheme.md) | Color overrides for the chart, passed via the `theme` prop. |
| [VWAPConfig](type-aliases/VWAPConfig.md) | VWAP overlay config (session anchor). Drawn as a single line on the price pane, resetting each session. |

## Functions

| Function | Description |
| ------ | ------ |
| [classifyTransition](functions/classifyTransition.md) | Classify a candles-prop change. `prev` is the previously rendered array (null on first render); `seriesKeyChanged` forces `reset` regardless of the data (the explicit escape hatch). |
| [inferStepMs](functions/inferStepMs.md) | The candle period in ms, inferred as the median of the first few intervals (robust to a single gap). Null when there are fewer than two candles. |
| [timeframeWindow](functions/timeframeWindow.md) | The visible window to apply after a timeframe switch so each candle keeps the exact pixel width it had before: the visible slot count is preserved and the right edge re-anchors on the newest candle (any future-gap overshoot is carried over in slots, clamped to 3/4 of the window). The new start may precede the first candle — that gap is intentional, width wins. |
| [VroomChart](functions/VroomChart.md) | Skia-rendered candlestick chart. Pass OHLCV `candles` and size it via `style` (it fills its parent by default). Pan to scroll, pinch to zoom, drag the price/time axes to rescale, and long-press for the crosshair. Optional indicators (`rsi`, `macd`, `movingAverages`, `vwap`, `bollingerBands`, `ichimoku`, and more), colors (`theme`), and events (`onCrosshair`, `onViewportChange`) are configured through props. |
