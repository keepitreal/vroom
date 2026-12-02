#include "layers.h"

#include <algorithm>
#include <cmath>

namespace vroom::layers {

Pane to_pane(const ::VroomPane& in) {
    Pane p;
    if (in.id) p.id = in.id;
    p.scale_mode = in.scale_mode;
    if (p.scale_mode != VROOM_PANE_SCALE_SYMMETRIC &&
        p.scale_mode != VROOM_PANE_SCALE_BASELINE) {
        p.scale_mode = VROOM_PANE_SCALE_FIXED;
    }
    p.min = std::isfinite(in.min) ? in.min : 0.0;
    p.max = std::isfinite(in.max) ? in.max : 100.0;
    if (!(p.max > p.min)) p.max = p.min + 1.0;
    p.pad = in.pad > 0.f ? in.pad : kDefaultPad;
    p.decimals = std::min(in.decimals, 8);
    if (in.caption) p.caption = in.caption;
    p.peak_label = in.peak_label != 0;
    return p;
}

Primitive to_primitive(const ::VroomPrimitive& in) {
    Primitive p;
    p.kind = in.kind;
    if (in.values && in.count > 0) p.values.assign(in.values, in.values + in.count);
    if (in.values2 && in.count > 0) {
        p.values2.assign(in.values2, in.values2 + in.count);
    }
    if (in.breaks && in.count > 0) p.breaks.assign(in.breaks, in.breaks + in.count);
    p.shift_slots = in.shift_slots;
    p.color = in.color;
    p.color2 = in.color2;
    p.color3 = in.color3;
    p.color4 = in.color4;
    p.width = in.width;
    p.opacity = std::clamp(in.opacity, 0.f, 1.f);
    p.line_style = std::clamp(in.line_style, 0, 2);
    p.level = in.level;
    p.level2 = in.level2;
    p.flags = in.flags;
    p.t0 = in.t0;
    p.t1 = in.t1;
    p.t2 = in.t2;
    p.y0 = in.y0;
    p.y1 = in.y1;
    p.font_size = in.font_size;
    if (in.text) p.text = in.text;
    return p;
}

Layer to_layer(const ::VroomLayer& in) {
    Layer l;
    if (in.id) l.id = in.id;
    if (in.pane) l.pane = in.pane;
    l.slot = std::clamp(in.slot, 0, 2);
    l.future_slots = std::max(in.future_slots, 0);
    l.key = key_of(l.id);
    if (in.primitives) {
        l.prims.reserve(in.count);
        for (std::size_t i = 0; i < in.count; ++i) {
            l.prims.push_back(to_primitive(in.primitives[i]));
        }
    }
    return l;
}

int32_t key_of(const std::string& id) {
    uint32_t h = 2166136261u;
    for (unsigned char c : id) {
        h ^= c;
        h *= 16777619u;
    }
    return static_cast<int32_t>(h & 0x7fffffffu);
}

bool is_series(int32_t kind) {
    return kind == VROOM_PRIM_LINE || kind == VROOM_PRIM_HISTOGRAM ||
           kind == VROOM_PRIM_FILL_BETWEEN || kind == VROOM_PRIM_CLOUD ||
           kind == VROOM_PRIM_THRESHOLD_FILL;
}

bool aligned(const Primitive& p, std::size_t n) {
    if (p.values.size() != n) return false;
    const bool two_edged =
        p.kind == VROOM_PRIM_FILL_BETWEEN || p.kind == VROOM_PRIM_CLOUD;
    return !two_edged || p.values2.size() == n;
}

double band_fraction(const Pane& pane, double v, double peak) {
    switch (pane.scale_mode) {
        case VROOM_PANE_SCALE_SYMMETRIC:
            // Nothing on show yet — everything collapses onto the zero line
            // rather than dividing by zero.
            if (!(peak > 0.0)) return 0.5;
            return 0.5 + (v / peak) * 0.5 * pane.pad * pane.y_scale;
        case VROOM_PANE_SCALE_BASELINE:
            if (!(peak > 0.0)) return 0.0;
            return (v / peak) * pane.pad * pane.y_scale;
        default: {
            const double mid = 0.5 * (pane.min + pane.max);
            return 0.5 + ((v - mid) / (pane.max - pane.min)) * pane.y_scale;
        }
    }
}

double value_at_fraction(const Pane& pane, double f, double peak) {
    if (!(pane.y_scale > 0.0)) return std::nan("");
    switch (pane.scale_mode) {
        case VROOM_PANE_SCALE_SYMMETRIC:
            if (!(peak > 0.0)) return std::nan("");
            return (f - 0.5) * peak / (0.5 * pane.pad * pane.y_scale);
        case VROOM_PANE_SCALE_BASELINE:
            if (!(peak > 0.0)) return std::nan("");
            return f * peak / (pane.pad * pane.y_scale);
        default: {
            const double mid = 0.5 * (pane.min + pane.max);
            return mid + (f - 0.5) * (pane.max - pane.min) / pane.y_scale;
        }
    }
}

double autoscale(const Pane& pane, const std::vector<Layer>& layers,
                 std::size_t candle_count, std::size_t first, std::size_t n) {
    if (pane.scale_mode == VROOM_PANE_SCALE_FIXED) return 0.0;
    if (first + n > candle_count) return 0.0;
    const bool symmetric = pane.scale_mode == VROOM_PANE_SCALE_SYMMETRIC;
    double peak = 0.0;
    const auto track = [&](const std::vector<double>& s) {
        for (std::size_t i = first; i < first + n; ++i) {
            const double v = s[i];
            if (!std::isfinite(v)) continue;
            peak = std::max(peak, symmetric ? std::abs(v) : v);
        }
    };
    for (const Layer& l : layers) {
        if (l.pane != pane.id) continue;
        for (const Primitive& p : l.prims) {
            if (!is_series(p.kind) || p.kind == VROOM_PRIM_THRESHOLD_FILL) continue;
            if (!aligned(p, candle_count)) continue;
            track(p.values);
            if (!p.values2.empty()) track(p.values2);
        }
    }
    return peak;
}

int32_t future_slots(const std::vector<Layer>& layers) {
    int32_t most = 0;
    for (const Layer& l : layers) most = std::max(most, l.future_slots);
    return most;
}

int pane_index(const std::vector<Pane>& panes, const std::string& id) {
    for (std::size_t i = 0; i < panes.size(); ++i) {
        if (panes[i].id == id) return static_cast<int>(i);
    }
    return -1;
}

}  // namespace vroom::layers
