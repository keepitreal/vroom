---
'react-native-vroom-chart': patch
---

- Push non-morph frames directly through `onFrame` in `useChartCore` when provided, preventing a stale async `setPicture` React commit from overwriting `imageSV` after a `chartType` morph finishes on Android.
- Coalesce concurrent `morph`, `volume`, and `axis` transitions in `VroomChart` onto a single `requestAnimationFrame` loop (`transitionScheduler`) and pause `animRaf` during transitions so the core renders at most once per vsync instead of up to 3× per frame.
