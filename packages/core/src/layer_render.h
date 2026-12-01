// Renders host-computed indicator layers (see layers.h) — the price-pane slots
// and the layer sub-panes. Built on the same plotting helpers the native
// indicators use (ma_overlay, pane_series), so a layer and the indicator it
// replaces are pixel-identical.

#pragma once

#include <cstddef>
#include <cstdint>

#include "vroom/vroom_chart.h"

class SkCanvas;

namespace vroom {
struct Layout;
struct PriceBounds;
}  // namespace vroom

namespace vroom::layer_render {

// The price-pane layers in `slot` (a VroomLayerSlot), in the order they were
// set. `visible` / `n` / `first` are the visible slice draw_chart resolved;
// `use_capture` and `morph_t` carry the interval morph on the same terms the
// native overlays take it (n == 0 with morph_t == 0 replays the capture alone,
// and skips everything that has none).
void draw_price(SkCanvas* canvas, const VroomChart& chart, const Layout& lay,
                const PriceBounds& bounds, int32_t slot,
                const ::VroomCandle* visible, std::size_t n, std::size_t first,
                int64_t window_ms, float candle_right, float candle_area_h,
                bool use_capture, float morph_t);

// One layer sub-pane, `pane` indexing chart.panes, into the band
// [pane_top, pane_bottom].
void draw_pane(SkCanvas* canvas, const VroomChart& chart, const Layout& lay,
               int pane, const ::VroomCandle* visible, std::size_t n,
               std::size_t first, int64_t window_ms, float candle_right,
               float pane_top, float pane_bottom, bool use_capture,
               float morph_t);

}  // namespace vroom::layer_render
