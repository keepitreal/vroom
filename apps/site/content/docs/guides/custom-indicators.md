---
title: "Custom indicators"
description: "Write your own indicator in TypeScript against the chart's drawing API."
---

An indicator is a plain object implementing `VroomIndicator`. It does two
things in TypeScript: it computes from the candles, then describes what to draw
as a *scene* of primitives in data coordinates. A data coordinate is one value
per candle, or a time and a price. The stock indicators in
`@vroomchart/core-indicators` are built exactly this way, so anything they draw,
yours can too.

The chart keeps the scene in its C++ core and handles everything that happens
per frame: pan, zoom, pane autoscale, clipping, the timeframe-switch morph and
the crosshair badge. Your code runs only when the candles, the theme or your
indicator's `key` change, never on a pan.

## A first indicator

Rate of change, in its own pane:

```tsx
import { VroomChart, type VroomIndicator } from '@vroomchart/react'; // or 'react-native-vroom-chart'

function rateOfChange(period = 10): VroomIndicator<Float64Array> {
  return {
    id: `roc-${period}`,
    key: String(period),
    panes: [{ id: 'roc', scale: { mode: 'symmetric' }, caption: `ROC ${period}`, decimals: 2 }],
    compute({ candles }) {
      const out = new Float64Array(candles.length).fill(NaN);
      for (let i = period; i < candles.length; i++) {
        const then = candles[i - period].close;
        out[i] = ((candles[i].close - then) / then) * 100;
      }
      return out;
    },
    draw(values, { theme }) {
      return [
        {
          id: 'roc',
          pane: 'roc',
          primitives: [
            { type: 'hline', value: 0, color: '#484f58', style: 'dashed', label: '0' },
            { type: 'line', values, color: theme.lineColor },
          ],
        },
      ];
    },
    readout: (values, i) => [{ label: `ROC ${period}`, value: Number.isFinite(values[i]) ? values[i] : null }],
  };
}

<VroomChart candles={candles} indicators={[rateOfChange(10)]} />;
```

## The contract

| Member | Required | What it does |
| --- | --- | --- |
| `id` | yes | Unique among the chart's indicators. |
| `key` | no | A fingerprint of the config. The chart recomputes when it changes. |
| `panes` | no | Sub-panes this indicator owns, stacked below the price pane. |
| `compute(ctx)` | yes | The full computation. Returns whatever state `draw` needs. |
| `update(prev, ctx)` | no | A fast path for a live tick, when the last candle changed or one was appended. Falls back to `compute`. |
| `draw(state, ctx)` | yes | Returns the scene: a list of layers. |
| `readout(state, index)` | no | Values at a candle, reported in `CrosshairEvent.readouts`. |

`ctx` carries the `candles`, the bar interval as `stepMs`, and the `theme`
colors an indicator can default to (`background`, `axisText`, `accentBull`,
`accentBear`, `lineColor`).

Indicators are usually recreated on every render, as `rateOfChange(10)` is
above. That's fine: the chart compares `id` and `key`, not object identity. Set
`key` from everything in your config that changes the picture, or a config
change only shows on the next candle change. `JSON.stringify(config)` is the
easy choice.

## Layers

A scene is a list of layers, each a group of primitives drawn together:

- `pane` — a `PaneSpec.id` of this indicator. Omit it to draw on the price pane.
- `slot` — on the price pane, where the layer sits in the z-order:
  `'underCandles'` (bands, clouds, boxes), `'overCandles'` (lines, the
  default), or `'labels'` (over everything, axis labels included).
- `futureBars` — empty bars the layer draws into past the newest candle, as
  Ichimoku's leading spans do. The chart keeps that much room on the right.

A series primitive (`line`, `histogram`, `fillBetween`, `cloud`,
`thresholdFill`) takes one value per candle, with `NaN` for gaps. A series of
any other length is skipped, so keep series aligned to `ctx.candles`.

## Primitives

| Type | Where | Draws |
| --- | --- | --- |
| `line` | both | A polyline. `breaks` starts new segments (price pane); `shift` draws each value N bars right or left (price pane). |
| `histogram` | sub-pane | Bars from zero, in a growing and a fading shade per side. |
| `fillBetween` | price pane | A fill between two series. |
| `cloud` | price pane | A fill between two series, colored by which is on top. |
| `thresholdFill` | sub-pane | A shade where a series passes a level, fading in from `from` to `to`. |
| `hline` | both | A horizontal rule, with an optional y-axis label in a sub-pane. |
| `rect` | price pane | A box over a time range and a price range, with an optional border. |
| `text` | price pane | A label at a price, aligned to the end of a time span. |

Colors are any `VroomColor`: a CSS hex string or a packed `0xAARRGGBB` number.

## Panes

A `PaneSpec` picks how values map onto the pane's height:

- `{ mode: 'fixed', min, max }` — a fixed domain, like RSI's 0–100.
- `{ mode: 'symmetric' }` — zero in the middle, fitted to the largest |value|
  on screen, like MACD.
- `{ mode: 'baseline' }` — zero at the bottom, fitted to the largest value on
  screen, like ATR. `peakLabel: true` labels the fitted peak on the axis.

The fitted modes refit as the user pans, in the core, from the series in the
pane. `pad` sets how much of the height the peak fills (default 0.85). The user
can drag a pane's axis strip to zoom it, and the zoom is kept for as long as the
pane keeps its `id`.

`caption` is drawn in the pane's top-left corner. `decimals` sets the
crosshair badge's precision over the pane.

## Live updates

When a candle streams in, the chart calls `update(prev, ctx)` if you provide
one, else `compute`. Recomputing a whole series is cheap: the stock indicators
together take under a millisecond on 5,000 candles. So `update` is an
optimization for expensive indicators, not a requirement.

## Serializing

If your app saves layouts, or an AI agent edits the chart, store plain JSON
rather than plugin objects and rebuild the plugins when you render. The stock
packages do this with `fromSpec`:

```ts
import { fromSpec as core } from '@vroomchart/core-indicators';
import { fromSpec as fvg } from '@vroomchart/fair-value-gaps';

const specs = [{ type: 'rsi', period: 14 }, { type: 'fairValueGaps', showInverse: true }];
const indicators = specs.map((s) => core(s) ?? fvg(s)).filter((p) => p != null);
```

Each `fromSpec` returns `null` for a `type` it doesn't own, so your own
indicators can join the chain the same way.
