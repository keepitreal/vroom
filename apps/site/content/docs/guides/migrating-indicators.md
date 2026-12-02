---
title: "Migrating to indicator plugins"
description: "Move from the per-indicator props to the indicators prop."
---

The per-indicator props (`rsi`, `macd`, `atr`, `movingAverages`, `vwap`,
`bollingerBands`, `ichimoku`, `fairValueGaps`) are gone. Indicators are now
plugins from two packages, passed in one `indicators` list:

```sh
npm install @vroomchart/core-indicators @vroomchart/fair-value-gaps
```

```tsx
// Before
<VroomChart
  candles={candles}
  rsi={{ enabled: true, period: 14 }}
  movingAverages={[{ maType: 'ema', period: 21 }]}
  fairValueGaps={{ enabled: true, showInverse: true }}
/>

// After
import { ema, rsi } from '@vroomchart/core-indicators';
import { fairValueGaps } from '@vroomchart/fair-value-gaps';

<VroomChart
  candles={candles}
  indicators={[ema(21), fairValueGaps({ showInverse: true }), rsi({ period: 14 })]}
/>
```

## Prop by prop

| Before | After |
| --- | --- |
| `rsi={{ enabled: true, ...config }}` | `rsi(config)` |
| `macd={{ enabled: true, ...config }}` | `macd(config)` |
| `atr={{ enabled: true, ...config }}` | `atr(config)` |
| `movingAverages={[{ maType: 'ema', period: 21, ...style }]}` | `ema(21, style)`, `sma(50, style)` or `movingAverage({ maType, period, ...style })`, one per line |
| `vwap={{ enabled: true, ...config }}` | `vwap(config)` |
| `bollingerBands={{ enabled: true, ...config }}` | `bollingerBands(config)` |
| `ichimoku={{ enabled: true, ...config }}` | `ichimoku(config)` |
| `fairValueGaps={{ enabled: true, ...config }}` | `fairValueGaps(config)` from `@vroomchart/fair-value-gaps` |

Every config field keeps its name, type and default. There's no `enabled`: leave
an indicator out of the list to hide it. Each config gains an optional `id`, for
showing two of the same indicator at once.

`volume`, `liquidity` and `footprints` are unchanged.

## Pane order

Sub-panes used to stack in the order their indicators were enabled. They now
stack in list order, so `[rsi(), macd()]` puts RSI above MACD.

## Types

The config types moved with the indicators. Import `RSIConfig`, `MACDConfig`,
`ATRConfig`, `ATRSmoothing`, `VWAPConfig`, `BollingerBandsConfig`,
`IchimokuConfig`, `MASource` and `MAKind` from `@vroomchart/core-indicators`.
`MovingAverageOverlay` is now `MovingAverageConfig`, in the same package.
`FairValueGapsConfig` comes from `@vroomchart/fair-value-gaps`.

## Crosshair events

`CrosshairEvent.indicator` identifies the pane under the crosshair by the
indicator that owns it, rather than by a fixed kind:

```ts
// Before
e.indicator?.kind; // 'rsi' | 'macd' | 'atr'

// After
e.indicator?.indicatorId; // e.g. 'rsi', or your own indicator's id
e.indicator?.paneId;
```

`CrosshairEvent.readouts` is new: every indicator's values at the candle under
the crosshair, price-pane overlays included. See
[Crosshair and events](./crosshair-and-events.mdx).

## AI agents

`ChartState` from `@vroomchart/agent` stores indicators as JSON specs in one
`indicators` list, such as `{ type: 'rsi', period: 14 }`, in place of the old
per-indicator keys. The tools and their arguments are unchanged, so models need
no new prompts. `useAgentChart` turns the specs into plugins for you. It needs
`@vroomchart/fair-value-gaps` installed, which is an optional peer dependency
of the agent package.

## Core WASM

`@vroomchart/core-wasm` no longer has `setRSI`, `setMACD`, `setATR`,
`setOverlays`, `setVWAP`, `setBollinger`, `setIchimoku` or `setFairValueGaps`,
or their `*Spec` types. Indicators draw through `setPanes` and `setLayer`.
`CrosshairInfo.indicatorKind` is gone too; `paneIndex` names the pane.
