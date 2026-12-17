# @vroomchart/liquidation-heatmap

2D liquidation heatmap overlay and crosshair hover lookup for [vroom](https://github.com/keepitreal/vroom) charts.

## Usage

```tsx
import { useMemo, useState } from 'react';
import { VroomChart } from '@vroomchart/react';
import {
  liquidationHeatmap,
  createLiquidationHeatmapHoverHandler,
  type LiquidationHeatmapData,
  type LiquidationHeatmapHoverEvent,
} from '@vroomchart/liquidation-heatmap';

export function ChartWithLiquidationHeatmap({
  candles,
  heatmapData,
}: {
  candles: Candle[];
  heatmapData: LiquidationHeatmapData;
}) {
  const [hover, setHover] = useState<LiquidationHeatmapHoverEvent | null>(null);

  const onCrosshair = useMemo(
    () =>
      createLiquidationHeatmapHoverHandler(heatmapData, (event) => {
        setHover(event.active ? event : null);
      }),
    [heatmapData],
  );

  return (
    <VroomChart
      candles={candles}
      indicators={[liquidationHeatmap(heatmapData, { palette: 'viridis' })]}
      onCrosshair={onCrosshair}
    />
  );
}
```

## Color & Shading Options

All color and shading behavior is configurable via `LiquidationHeatmapConfig`:

- `palette` — `'viridis' | 'magma' | 'thermal'` preset or a custom array of `#rrggbb` stops ordered from low to high intensity (default `'viridis'`).
- `intensityScale` — `'log' | 'sqrt' | 'linear'` transfer curve mapping `total / intensityCap` into `[0, 1]` (default `'log'`).
- `intensityCapPercentile` — percentile ceiling in `(0, 1]` used to clip extreme outliers (default `0.98`).
- `minIntensityRatio` — hide bins below this fraction of the intensity cap (default `0.02`).
- `minOpacity` / `maxOpacity` — fill opacity bounds across rendered tiers (default `0.14` / `0.72`).
- `opacityGamma` — exponent shaping the opacity falloff between `minOpacity` and `maxOpacity` (`1` linear, `> 1` dims low/mid tiers, `< 1` brightens them; default `1`).
- `colorLevels` — number of discrete color/opacity tiers used to coalesce adjacent horizontal bands (default `12`).
