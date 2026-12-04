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
