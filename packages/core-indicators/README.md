# @vroomchart/core-indicators

The standard [vroom](https://www.vroomvroom.dev) chart indicators as plugins for the `indicators` prop. These are moving averages, VWAP, Bollinger Bands, Ichimoku, RSI, MACD and ATR.

```sh
npm install @vroomchart/core-indicators
```

```tsx
import { VroomChart } from '@vroomchart/react'; // or 'react-native-vroom-chart'
import { bollingerBands, ema, macd, rsi } from '@vroomchart/core-indicators';

<VroomChart
  candles={candles}
  indicators={[ema(21), bollingerBands(), rsi({ period: 14 }), macd()]}
/>;
```

Each indicator is computed in TypeScript whenever the candles or its config change. The chart then draws the result natively, so panning and zooming run no JavaScript.

The math is exported on its own too: `computeRSI`, `computeMACD`, `computeATR`, `computeMA`, `computeVWAP`, `computeBollinger` and `computeIchimoku`. Use them in backtests, alerts or anywhere else you need the same numbers the chart shows.

See the [indicators guide](https://www.vroomvroom.dev/docs/indicators) for every option.
