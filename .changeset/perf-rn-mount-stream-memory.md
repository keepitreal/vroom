---
'react-native-vroom-chart': patch
---

Coalesce initial mount and multi-effect renders into a single pass, skip redundant JS-thread renders on iOS (`UI_THREAD_FRAMES`), avoid per-frame `inferStepMs` sorting when `onAwayFromLatestChange` is unset, skip unchanged config syncs (`setSize`, `applyTheme`, `setVolume`, `setPriceLines`, `setFootprints`) during live candle ticks, bound Android `SkImage` retention with a 2-frame delayed-dispose ring buffer, and cache the Skia raster factory lookup in `wrapRasterImage`.
