// Host-computed indicator layers — storage and pane math. Pure, no Skia, so it
// builds into the unit-test target. Rendering lives in layer_render.cpp.
//
// The host restates a layer whenever its data changes (see vroom_chart.h's
// Layers section). Everything here is owned copies of what it passed, so the
// caller's buffers can go away as soon as the setter returns.

#pragma once

#include <cstddef>
#include <cstdint>
#include <string>
#include <vector>

#include "vroom/vroom_chart.h"

namespace vroom::layers {

// Default share of the band an auto-fitted peak fills, so it stops short of
// the separator instead of touching it.
constexpr float kDefaultPad = 0.85f;

// A sub-pane stacked below the price pane (see VroomPane). `y_scale` is the
// user's y-axis drag zoom; it outlives set_panes for an id that survives.
struct Pane {
    std::string id;
    int32_t     scale_mode = VROOM_PANE_SCALE_FIXED;
    double      min = 0.0;
    double      max = 100.0;
    float       pad = kDefaultPad;
    int32_t     decimals = -1;
    std::string caption;
    bool        peak_label = false;
    double      y_scale = 1.0;
};

// Owned counterpart of VroomPrimitive.
struct Primitive {
    int32_t                    kind = VROOM_PRIM_LINE;
    std::vector<double>        values;
    std::vector<double>        values2;
    std::vector<unsigned char> breaks;  // empty = continuous
    int32_t                    shift_slots = 0;
    uint32_t                   color = 0;
    uint32_t                   color2 = 0;
    uint32_t                   color3 = 0;
    uint32_t                   color4 = 0;
    float                      width = 1.5f;
    float                      opacity = 1.f;
    int32_t                    line_style = 0;
    double                     level = 0.0;
    double                     level2 = 0.0;
    int32_t                    flags = 0;
    int64_t                    t0 = 0;
    int64_t                    t1 = 0;
    int64_t                    t2 = 0;
    double                     y0 = 0.0;
    double                     y1 = 0.0;
    float                      font_size = 0.f;
    std::string                text;
};

// Owned counterpart of VroomLayer. `key` is a stable hash of `id`, which is
// what the interval morph pairs captures on.
struct Layer {
    std::string            id;
    std::string            pane;  // empty = price pane
    int32_t                slot = VROOM_LAYER_OVER_CANDLES;
    int32_t                future_slots = 0;
    int32_t                key = 0;
    std::vector<Primitive> prims;
};

// Copies the C structs into owned storage. Pane input is sanitized (unknown
// modes fall back to FIXED, a degenerate fixed range widens, pad defaults).
Pane      to_pane(const ::VroomPane& in);
Layer     to_layer(const ::VroomLayer& in);
Primitive to_primitive(const ::VroomPrimitive& in);

// FNV-1a over the id, folded to a non-negative int32 — the morph key.
int32_t key_of(const std::string& id);

// Whether a primitive's values are a per-candle series (and so need to line up
// with the candles to draw, and take part in the morph and auto-fit).
bool is_series(int32_t kind);

// Whether `p` lines up with a series of `n` candles.
bool aligned(const Primitive& p, std::size_t n);

// Where `v` sits in the pane band, as a fraction of its height — 0 at the
// bottom edge, 1 at the top. `peak` is the auto-fit (unused by FIXED).
double band_fraction(const Pane& pane, double v, double peak);

// Inverse of band_fraction. NaN while an auto-fit pane has nothing on show.
double value_at_fraction(const Pane& pane, double f, double peak);

// The auto-fit peak for `pane` over the candle slice [first, first + n): the
// largest |v| (SYMMETRIC) or v (BASELINE) across the aligned series of every
// layer in that pane. 0 when nothing is on show, and always 0 for FIXED.
double autoscale(const Pane& pane, const std::vector<Layer>& layers,
                 std::size_t candle_count, std::size_t first, std::size_t n);

// The empty slots past the newest bar the layers need, the largest across all
// of them.
int32_t future_slots(const std::vector<Layer>& layers);

// Index of the pane with this id, or -1.
int pane_index(const std::vector<Pane>& panes, const std::string& id);

}  // namespace vroom::layers
