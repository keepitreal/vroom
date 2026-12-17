---
title: "VroomIndicator"
description: "An indicator plugin."
---

Source: [types/src/index.ts:1823](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1823)

An indicator plugin. Pass instances via the chart's `indicators` prop, e.g.
`indicators={[rsi({ period: 14 }), myIndicator]}`.

## Type Parameters

| Type Parameter | Default type |
| ------ | ------ |
| <a id="type-parameter-s"></a> `S` | `unknown` |

## Properties

### id

```ts
id: string;
```

Source: [types/src/index.ts:1825](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1825)

Unique among the chart's indicators.

***

### key?

```ts
optional key?: string;
```

Source: [types/src/index.ts:1831](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1831)

Fingerprint of the configuration: the chart recomputes when it changes.
Indicators are usually recreated on every render, so without one a
configuration change only shows on the next candle change.

***

### panes?

```ts
optional panes?: PaneSpec[];
```

Source: [types/src/index.ts:1833](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1833)

Sub-panes this indicator owns, stacked in `indicators` order.

## Methods

### compute()

```ts
compute(ctx): S;
```

Source: [types/src/index.ts:1835](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1835)

Full computation, on the first run and whenever the candles are replaced.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `ctx` | [`IndicatorContext`](../type-aliases/IndicatorContext.md) |

#### Returns

`S`

***

### draw()

```ts
draw(state, ctx): IndicatorScene;
```

Source: [types/src/index.ts:1842](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1842)

Describes what to draw from the computed state.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `state` | `S` |
| `ctx` | [`IndicatorContext`](../type-aliases/IndicatorContext.md) |

#### Returns

[`IndicatorScene`](../type-aliases/IndicatorScene.md)

***

### readout()?

```ts
optional readout(state, index): IndicatorReadout[];
```

Source: [types/src/index.ts:1844](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1844)

Values at candle `index`, for `CrosshairEvent.readouts`.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `state` | `S` |
| `index` | `number` |

#### Returns

[`IndicatorReadout`](../type-aliases/IndicatorReadout.md)[]

***

### update()?

```ts
optional update(prev, ctx): S;
```

Source: [types/src/index.ts:1840](https://github.com/keepitreal/vroom/blob/main/packages/types/src/index.ts#L1840)

Fast path for a live update — the last candle changed, or one was
appended. Falls back to `compute` when absent.

#### Parameters

| Parameter | Type |
| ------ | ------ |
| `prev` | `S` |
| `ctx` | [`IndicatorContext`](../type-aliases/IndicatorContext.md) |

#### Returns

`S`
