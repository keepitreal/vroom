# @vroomchart/fair-value-gaps

Fair Value Gaps for [vroom](https://www.vroomvroom.dev) charts, as a plugin for the `indicators` prop. It draws shaded boxes over three-candle imbalances, tracks when price fills each gap, and can show the inverted zone left behind.

```sh
npm install @vroomchart/fair-value-gaps
```

```tsx
import { VroomChart } from '@vroomchart/react'; // or 'react-native-vroom-chart'
import { fairValueGaps } from '@vroomchart/fair-value-gaps';

<VroomChart candles={candles} indicators={[fairValueGaps({ showInverse: true })]} />;
```

`computeFairValueGaps(candles, options)` returns the same gaps the chart draws, with their fill and inversion times. Use it for backtests and alerts.

See the [indicators guide](https://www.vroomvroom.dev/docs/indicators#fair-value-gaps) for every option.
