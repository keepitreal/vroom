// VroomChart engine — orchestration only.
//
// The struct definition lives in chart.h; per-subsystem rendering and the
// public C facade live in candles.cpp, labels.cpp, and chart_facade.cpp.
// This file keeps just the constructor, the small helpers used everywhere
// (mark_dirty, layout, is_animating_now), the picture cache lifecycle
// (rebuild_chart_picture), and the top-level draw_chart that composes all
// the layers in z-order.

#include "chart.h"

#include <algorithm>
#include <cmath>
#include <limits>

#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdocumentation"
#include "include/core/SkCanvas.h"
#include "include/core/SkPaint.h"
#include "include/core/SkPicture.h"
#include "include/core/SkPictureRecorder.h"
#include "include/core/SkRect.h"
#pragma clang diagnostic pop

#include "candles.h"
#include "chart_internal.h"
#include "crosshair.h"
#include "drawings.h"
#include "footprints.h"
#include "gradient.h"
#include "labels.h"
#include "layer_render.h"
#include "liquidity.h"
#include "loading_line.h"
#include "loading_wave.h"
#include "ma_overlay.h"
#include "percent_scale.h"
#include "price_indicator.h"
#include "price_lines.h"
#include "tip_anchor.h"
#include "tip_geometry.h"
#include "tip_pulse.h"
#include "volume.h"
#include "theme.h"
#include "viewport.h"

namespace {
// With Y_AXIS_FADE on and the price axis showing, the series runs on under it,
// fading out from this far inside the plot to the chart's right edge.
constexpr float kRightFadeOverhangPx = 11.25f;
}  // namespace

VroomChart::VroomChart() : theme(vroom::default_theme()) {}

void VroomChart::mark_dirty() {
    chart_dirty = true;
    if (cb.on_redraw_requested) cb.on_redraw_requested(user_ctx);
}

vroom::Layout VroomChart::layout() const {
    const float axis_w = axis_width_px > 0.f
        ? axis_width_px
        : width_px * theme.floats[VROOM_FLOAT_Y_AXIS_WIDTH_RATIO];
    const float indicator_h = static_cast<float>(pane_count()) * height_px *
                              theme.floats[VROOM_FLOAT_INDICATOR_HEIGHT_FRAC];

    // The line chart's tip dot is anchored to the newest close and overhangs the
    // plot's right edge by its own radius, so the gutter has to be at least that
    // wide or the dot lands under the y-axis strip (see tip_geometry.h). Only
    // line mode needs it, and interpolating on morph_fade rather than switching
    // on chart_type lets the few pixels of reflow ride the candles→line
    // crossfade instead of stepping the instant the mode changes.
    const float base_pad = theme.floats[VROOM_FLOAT_RIGHT_PADDING_PX];
    float right_pad = base_pad;
    if (theme.floats[VROOM_FLOAT_LINE_TIP_DOT] > 0.5f) {
        const float wanted = std::max(
            base_pad, vroom::tip_geometry::gutter_px(
                          theme.floats[VROOM_FLOAT_LINE_WIDTH_PX],
                          theme.floats[VROOM_FLOAT_LINE_TIP_DOT_RADIUS_PX]));
        right_pad = base_pad + (wanted - base_pad) *
                                   std::clamp(morph_fade, 0.f, 1.f);
    }

    return vroom::Layout{
        width_px,
        height_px,
        vroom::axis_extent(axis_w, y_axis_collapse_t),
        vroom::axis_extent(theme.floats[VROOM_FLOAT_X_AXIS_HEIGHT_PX],
                           x_axis_collapse_t),
        right_pad,
        theme.floats[VROOM_FLOAT_CANDLE_WIDTH_RATIO],
        0.05f,
        0.05f,
        indicator_h,
        vroom::axis_opacity(y_axis_collapse_t),
        vroom::axis_opacity(x_axis_collapse_t),
    };
}

int VroomChart::pane_count() const {
    return std::min(static_cast<int>(panes.size()), vroom::kMaxLayerPanes);
}

float VroomChart::indicator_pane_h() const {
    return height_px * theme.floats[VROOM_FLOAT_INDICATOR_HEIGHT_FRAC];
}

bool VroomChart::pane_rect_at(const vroom::Layout& lay, float y_px,
                              float* top, float* bottom, int* index) const {
    if (lay.indicator_area_h <= 0.f) return false;
    const int count = pane_count();
    const float pane_h = indicator_pane_h();
    if (count == 0 || pane_h <= 0.f) return false;

    float pane_top = vroom::price_pane_bottom(lay);
    for (int i = 0; i < count; ++i) {
        const float pane_bottom = pane_top + pane_h;
        if (y_px >= pane_top && y_px < pane_bottom) {
            if (index) *index = i;
            if (top) *top = pane_top;
            if (bottom) *bottom = pane_bottom;
            return true;
        }
        pane_top = pane_bottom;
    }
    return false;
}

vroom::IndicatorReadout VroomChart::indicator_readout(const vroom::Layout& lay,
                                                      std::size_t first,
                                                      std::size_t n,
                                                      float y_px) {
    vroom::IndicatorReadout r;
    if (!pane_rect_at(lay, y_px, &r.pane_top, &r.pane_bottom, &r.index)) {
        return r;
    }
    const float band_h = r.pane_bottom - r.pane_top;
    if (band_h <= 0.f) return r;
    r.active = true;

    const double f = static_cast<double>((r.pane_bottom - y_px) / band_h);
    const auto& pane = panes[static_cast<std::size_t>(r.index)];
    const double peak =
        vroom::layers::autoscale(pane, layers, candles.size(), first, n);
    r.value = vroom::layers::value_at_fraction(pane, f, peak);
    return r;
}

void VroomChart::draw_indicator_panes(SkCanvas* canvas,
                                      const vroom::Layout& lay,
                                      const VroomCandle* visible,
                                      std::size_t n, std::size_t first,
                                      int64_t window_ms, float candle_right,
                                      float pane_top, bool use_capture,
                                      float morph_t) {
    const int count = pane_count();
    const float pane_h = indicator_pane_h();
    for (int i = 0; i < count; ++i) {
        const float pane_bottom = pane_top + pane_h;
        vroom::layer_render::draw_pane(canvas, *this, lay, i, visible, n, first,
                                       window_ms, candle_right, pane_top,
                                       pane_bottom, use_capture, morph_t);
        pane_top = pane_bottom;
    }
}

void VroomChart::ensure_footprint_buckets() {
    if (!footprint_buckets_dirty) return;
    footprint_buckets = vroom::footprints::build_buckets(
        candles.data(), candles.size(), candle_duration_ms, footprints.data(),
        footprints.size());
    footprint_buckets_dirty = false;
}

float VroomChart::series_clip_right(const vroom::Layout& lay) const {
    const bool right_fade =
        theme.floats[VROOM_FLOAT_Y_AXIS_FADE] > 0.5f && lay.y_axis_opacity > 0.f;
    return right_fade ? lay.width_px : vroom::plot_right(lay);
}

vroom::IndexRange VroomChart::draw_range() const {
    // The series runs on past the window into the gutter a hiding y-axis frees
    // up, or under the axis with Y_AXIS_FADE.
    int64_t end_ms = visible_end_ms;
    const auto lay = layout();
    const float area_w = vroom::candle_area_width(lay);
    const float past = series_clip_right(lay) - area_w;
    if (past > 0.f && area_w > 0.f) {
        end_ms += static_cast<int64_t>(
            static_cast<double>(visible_end_ms - visible_start_ms) * past / area_w);
    }
    return vroom::draw_indices(candles.data(), candles.size(),
                               visible_start_ms, end_ms, candle_duration_ms);
}

vroom::IndexRange VroomChart::fit_range() const {
    return vroom::fit_indices(candles.data(), candles.size(),
                              visible_start_ms, visible_end_ms,
                              candle_duration_ms);
}

double VroomChart::percent_base() const {
    return vroom::percent_base(candles.data(), candles.size(), fit_range());
}

vroom::PriceBounds VroomChart::screen_price_bounds() const {
    if (price_bounds_manual) return price_bounds;
    const bool engaged = autoscale_y_engaged();
    if (engaged && autoscale_display_valid &&
        autoscale_display.log == price_bounds.log) {
        return autoscale_display;
    }
    const auto fit = fit_range();
    const auto bounds = vroom::auto_price_bounds(
        candles.data() + fit.start, fit.end - fit.start, price_bounds.log,
        theme.floats[VROOM_FLOAT_MIN_PRICE_RANGE_RATIO]);
    // Before the first engaged frame has seeded the eased range.
    return engaged && fit.end > fit.start
        ? vroom::zoom_auto_fit(bounds, autoscale_zoom)
        : bounds;
}

bool VroomChart::autoscale_target(vroom::PriceBounds* target,
                                  vroom::PriceBounds* envelope) const {
    const auto fit = fit_range();
    if (fit.end <= fit.start) return false;
    const ::VroomCandle* first = candles.data() + fit.start;
    const std::size_t n = fit.end - fit.start;
    *target = vroom::zoom_auto_fit(
        vroom::auto_price_bounds(first, n, price_bounds.log,
                                 theme.floats[VROOM_FLOAT_MIN_PRICE_RANGE_RATIO]),
        autoscale_zoom);
    *envelope = vroom::price_bounds(first, n);
    return true;
}

void VroomChart::snap_autoscale() {
    vroom::PriceBounds target{}, envelope{};
    autoscale_display_valid = autoscale_target(&target, &envelope);
    if (autoscale_display_valid) autoscale_display = target;
}

bool VroomChart::autoscale_animating() const {
    if (!autoscale_y_engaged() || !autoscale_display_valid || loading) {
        return false;
    }
    vroom::PriceBounds target{}, envelope{};
    if (!autoscale_target(&target, &envelope)) return false;
    return autoscale_display.min != target.min ||
           autoscale_display.max != target.max ||
           autoscale_display.log != target.log;
}

vroom::SnapResult VroomChart::crosshair_snap(const vroom::Layout& lay) const {
    return vroom::snap_to_fit_slot(
        lay, candles.data(), candles.size(), fit_range(), candle_duration_ms,
        visible_start_ms, visible_end_ms - visible_start_ms, crosshair_x_px);
}

vroom::IndexRange VroomChart::shifted_source_range(int64_t shift_ms) const {
    return vroom::shifted_source_range(
        candles.data(), candles.size(), visible_start_ms - candle_duration_ms,
        visible_end_ms + candle_duration_ms, shift_ms);
}

void VroomChart::draw_overlay_fills(SkCanvas* canvas, const vroom::Layout& lay,
                                    const vroom::PriceBounds& bounds,
                                    const VroomCandle* visible, std::size_t n,
                                    std::size_t first, int64_t window_ms,
                                    float candle_right, float candle_area_h,
                                    bool use_capture, float morph_t) {
    vroom::layer_render::draw_price(canvas, *this, lay, bounds,
                                    VROOM_LAYER_UNDER_CANDLES, visible, n, first,
                                    window_ms, candle_right, candle_area_h,
                                    use_capture, morph_t);
}

void VroomChart::draw_overlay_lines(SkCanvas* canvas, const vroom::Layout& lay,
                                    const vroom::PriceBounds& bounds,
                                    const VroomCandle* visible, std::size_t n,
                                    std::size_t first, int64_t window_ms,
                                    float candle_right, float candle_area_h,
                                    bool use_capture, float morph_t) {
    vroom::layer_render::draw_price(canvas, *this, lay, bounds,
                                    VROOM_LAYER_OVER_CANDLES, visible, n, first,
                                    window_ms, candle_right, candle_area_h,
                                    use_capture, morph_t);
}

void VroomChart::capture_morph_lines(const vroom::Layout& lay,
                                     const vroom::PriceBounds& bounds,
                                     vroom::IndexRange range,
                                     int64_t window_ms) {
    morph_lines.clear();
    const float area_w = vroom::candle_area_width(lay);
    const std::size_t n = range.end - range.start;
    if (area_w <= 0.f || window_ms <= 0 || n == 0) return;
    const ::VroomCandle* visible = candles.data() + range.start;
    const std::size_t sz = candles.size();

    // Captures one series newest-first, matching the slot indexing every morph
    // draw pairs on. `src` is the slice the values were drawn against — the
    // visible one for everything except a displaced series, which plots at
    // `time_ms + shift_ms` from a window of their own. `frac` maps a value
    // into its band; it's the only part that differs between the price pane and
    // an indicator pane.
    const auto capture = [&](vroom::LineKey key, const ::VroomCandle* src,
                             std::size_t src_n, const double* values,
                             int64_t shift_ms, double scale, auto&& frac) {
        if (!values || src_n == 0) return;
        vroom::LineMorph line;
        line.key = key;
        line.scale = scale;
        line.pts.resize(src_n);
        for (std::size_t k = 0; k < src_n; ++k) {
            const std::size_t i = src_n - 1 - k;
            const double v = values[i];
            const bool defined = std::isfinite(v);
            line.pts[k] = vroom::LineSnapshot{
                vroom::candle_center_x(lay, src[i].time_ms + shift_ms,
                                       candle_duration_ms, visible_start_ms,
                                       window_ms) /
                    area_w,
                defined ? static_cast<float>(frac(v)) : 0.f,
                defined,
            };
        }
        morph_lines.push_back(std::move(line));
    };

    // Price-pane series share the band the candle capture was taken against, so
    // they keep their position relative to the candles through the switch. Pane
    // series normalize against their pane's own band and fit instead.
    const auto price_frac = [&](double v) {
        return vroom::price_fraction(bounds, v);
    };
    // Layer series, each edge of a two-edged fill separately, keyed the way
    // layer_render pairs them. Price-pane layers capture on the price band,
    // pane layers on their pane's band and fit.
    for (const vroom::layers::Layer& layer : layers) {
        int pane = -1;
        if (!layer.pane.empty()) {
            pane = vroom::layers::pane_index(panes, layer.pane);
            if (pane < 0 || pane >= vroom::kMaxLayerPanes) continue;
        }
        const double peak =
            pane >= 0 ? vroom::layers::autoscale(panes[static_cast<std::size_t>(pane)],
                                                 layers, sz, range.start, n)
                      : 0.0;
        const auto pane_frac = [&](double v) {
            return vroom::layers::band_fraction(panes[static_cast<std::size_t>(pane)],
                                                v, peak);
        };
        for (std::size_t pi = 0; pi < layer.prims.size(); ++pi) {
            const vroom::layers::Primitive& p = layer.prims[pi];
            if (!vroom::layers::is_series(p.kind) || !vroom::layers::aligned(p, sz)) {
                continue;
            }
            const auto key = [&](int edge) {
                return vroom::LineKey{layer.key,
                                      static_cast<int32_t>(pi * 2 + edge)};
            };
            if (pane >= 0) {
                capture(key(0), visible, n, p.values.data() + range.start, 0, peak,
                        pane_frac);
                continue;
            }
            const int64_t shift_ms =
                static_cast<int64_t>(p.shift_slots) * candle_duration_ms;
            vroom::IndexRange r = range;
            if (shift_ms != 0) {
                r = shifted_source_range(shift_ms);
                if (r.end <= r.start) continue;
            }
            capture(key(0), candles.data() + r.start, r.end - r.start,
                    p.values.data() + r.start, shift_ms, 0.0, price_frac);
            if (!p.values2.empty()) {
                capture(key(1), candles.data() + r.start, r.end - r.start,
                        p.values2.data() + r.start, shift_ms, 0.0, price_frac);
            }
        }
    }
}

void VroomChart::draw_chart(SkCanvas* canvas) {
    begin_frame();
    // Fit the strip to the labels this frame will draw before layout reads the
    // width. The price scale does not depend on the strip, so this cannot
    // feedback, and a pan, y-zoom, or price-line font change refits immediately.
    vroom::labels::recompute_axis_width(*this);
    const auto lay = layout();

    // 1. Background
    SkPaint bg;
    bg.setColor(theme.colors[VROOM_COLOR_BACKGROUND]);
    canvas->drawRect(SkRect::MakeWH(width_px, height_px), bg);

    // 1b. Loading line, in place of the scene (stages 1 and 2). Above the
    //     `candles.empty()` return because `loading` is authoritative: the host
    //     may still be holding the previous asset's bars while the new one
    //     loads, and the line has to win over them. Returning here is also what
    //     suppresses the axis text, price badge, crosshair and indicator panes
    //     until stage 3 releases the flag.
    if (loading) {
        if (loading_fade_in < 1.f) {
            canvas->saveLayerAlphaf(nullptr, loading_fade_in);
            vroom::loading_line::draw(canvas, *this, lay);
            canvas->restore();
        } else {
            vroom::loading_line::draw(canvas, *this, lay);
        }
        return;
    }

    if (candles.empty()) return;

    // 2. Visible slice + bounds + window_ms + geometry
    const auto range = draw_range();
    const size_t n = range.end - range.start;
    if (n == 0) return;
    const ::VroomCandle* visible = candles.data() + range.start;

    const auto bounds = screen_price_bounds();
    const int64_t window_ms = visible_end_ms - visible_start_ms;

    const float candle_area_h = vroom::price_pane_bottom(lay);
    const float candle_right =
        width_px - lay.y_axis_width_px - lay.right_padding_px;
    // The line tip is the one plot layer allowed past candle_right: its dot
    // overhangs the newest candle's center, which the pinned-to-latest framing
    // puts within a few pixels of that edge. It stops at the y-axis strip.
    const float tip_clip_right = width_px - lay.y_axis_width_px;
    const float plot_right = vroom::plot_right(lay);
    const bool right_fade =
        theme.floats[VROOM_FLOAT_Y_AXIS_FADE] > 0.5f && lay.y_axis_opacity > 0.f;
    // Where the line series' clip stops; candles and volume have none.
    const float series_right = series_clip_right(lay);

    // 3. Update label fade state ONCE per frame — both gridlines and labels
    //    share these opacities so their animations stay in lockstep.
    //    While an interval morph fades the old ticks out, the axes are still laid
    //    out against the pre-switch scale and window so nothing appears to move;
    //    they adopt the new ones at the midpoint, invisible. Every axis call in
    //    the frame has to agree on which of the two it's using.
    const auto axis_phase = vroom::labels::interval_phase(*this);
    const auto& axis_bounds = axis_phase.outgoing ? morph_from_bounds : bounds;
    const int64_t axis_start_ms =
        axis_phase.outgoing ? morph_from_start_ms : visible_start_ms;
    const int64_t axis_end_ms =
        axis_phase.outgoing ? morph_from_end_ms : visible_end_ms;
    vroom::labels::update_y_fades(*this, lay, axis_bounds);
    vroom::labels::update_x_fades(*this, lay, axis_start_ms, axis_end_ms);

    // 4. Gridlines — drawn before candles so candle bodies overlay them.
    //    Vertical (time) gridlines are intentionally disabled for now —
    //    re-enable by adding `vroom::labels::draw_x_gridlines(canvas, *this,
    //    axis_start_ms, axis_end_ms, candle_right, candle_area_h);` here.
    vroom::labels::draw_y_gridlines(canvas, *this, lay, axis_bounds,
                                    candle_right, candle_area_h);

    // 4.35. Price-series morph state, shared by the gradient fill below and the
    //       series itself (5). `morph_fade` crossfades candles→line and
    //       `morph_collapse` folds them into the line, the loading reveal run
    //       backwards; fade 0 = pure candles, fade 1 = pure line.
    //
    //       An interval *transform* reshapes each slot from the geometry it held
    //       before the timeframe switch (see `morph_from`). A host-chosen
    //       *fade* skips the pairing and uses the same envelope as the axes
    //       (`labels::interval_phase`): outgoing snapshot out, then new scene in.
    const float fade = morph_fade;
    const float collapse = morph_collapse;
    const bool morphing = interval_morph_t < 1.f && !morph_from.empty();
    const std::size_t morph_n = morphing ? morph_from.size() : 0;
    const bool fade_swap = morphing && interval_morph_fade;
    const bool fade_out = fade_swap && axis_phase.outgoing;
    const bool fade_in = fade_swap && !axis_phase.outgoing;
    const bool reshape = morphing && !fade_swap;
    const vroom::CandleSnapshot* morph_src = reshape ? morph_from.data() : nullptr;
    const std::size_t morph_n_draw = reshape ? morph_n : 0;
    const float morph_t = reshape ? interval_morph_t : 1.f;

    // Line-mode tip marker, resolved by whichever branch below draws the price
    // series and painted at step 6.5. It is the only plot layer that has to
    // outlive the axis backgrounds, so it can't be drawn in place like the rest.
    float tip_opacity = 0.f;
    std::size_t tip_slots = 0;
    const vroom::CandleSnapshot* tip_from = nullptr;
    std::size_t tip_from_n = 0;
    float tip_morph_t = 1.f;
    // The disc the series line leaves unstroked for that dot when the two are
    // translucent and the dot sits on the line's end (see draw_close_line).
    const float tip_dot_r =
        theme.floats[VROOM_FLOAT_LINE_TIP_DOT] > 0.5f
            ? vroom::tip_geometry::of(
                  theme.floats[VROOM_FLOAT_LINE_WIDTH_PX],
                  theme.floats[VROOM_FLOAT_LINE_TIP_DOT_RADIUS_PX])
                  .dot_r
            : 0.f;
    const auto tip_hole_r = [&](float alpha, bool at_line_end) {
        const bool translucent =
            alpha < 1.f || SkColorGetA(theme.colors[VROOM_COLOR_LINE]) < 255;
        return at_line_end && translucent ? tip_dot_r : 0.f;
    };

    if (right_fade) canvas->saveLayer(nullptr, nullptr);
    if (fade_out) {
        // First half: only what was captured, at the axis envelope opacity.
        // Layers with no snapshot (volume, liquidity, drawings) would
        // already be the new data, so they stay hidden until the incoming half.
        // morph_t = 0 draws every capture pixel-identically.
        const float layer = axis_phase.opacity;
        // Groups the captured indicators into one layer rather than threading
        // the envelope through as a per-paint alpha, so overlapping strokes
        // composite once and the panes keep their signatures. The price series
        // below fades per-paint, as it always has.
        const auto push_fade_layer = [&]() -> bool {
            if (layer >= 0.999f) return false;
            canvas->saveLayerAlpha(nullptr,
                                   static_cast<U8CPU>(layer * 255.f + 0.5f));
            return true;
        };
        if (layer > 0.f) {
            // Behind the candles, as in the settled z-order.
            const bool fills_wrapped = push_fade_layer();
            draw_overlay_fills(canvas, lay, bounds, visible, 0, range.start,
                               window_ms, candle_right, candle_area_h, true, 0.f);
            if (fills_wrapped) canvas->restore();

            if (fade > 0.f) {
                vroom::ma_overlay::draw_close_gradient(
                    canvas, lay, bounds, visible, 0, window_ms,
                    visible_start_ms, candle_duration_ms, series_right,
                    candle_area_h, theme.colors[VROOM_COLOR_LINE],
                    theme.floats[VROOM_FLOAT_LINE_GRADIENT_OPACITY],
                    fade * layer, morph_from.data(), morph_n, 0.f,
                    theme.floats[VROOM_FLOAT_LINE_TENSION]);
            }
            if (fade < 1.f) {
                vroom::candles::draw(canvas, visible, 0, lay, theme, bounds,
                                     window_ms, visible_start_ms,
                                     candle_duration_ms,
                                     (1.f - fade) * layer, morph_from.data(),
                                     morph_n, 0.f);
            }
            if (fade > 0.f) {
                vroom::ma_overlay::draw_close_line(
                    canvas, lay, bounds, visible, 0, window_ms,
                    visible_start_ms, candle_duration_ms, series_right,
                    candle_area_h, theme.colors[VROOM_COLOR_LINE],
                    theme.floats[VROOM_FLOAT_LINE_WIDTH_PX], fade * layer,
                    morph_from.data(), morph_n, 0.f,
                    theme.floats[VROOM_FLOAT_LINE_TENSION],
                    tip_hole_r(fade * layer, true));
                tip_opacity = fade * layer;
                tip_slots = 0;
                tip_from = morph_from.data();
                tip_from_n = morph_n;
                tip_morph_t = 0.f;
            }

            // Over the candles, and the panes below them. One layer for both:
            // they occupy disjoint bands, so nothing overlaps across the two.
            const bool lines_wrapped = push_fade_layer();
            draw_overlay_lines(canvas, lay, bounds, visible, 0, range.start,
                               window_ms, candle_right, candle_area_h, true, 0.f);
            if (lay.indicator_area_h > 0.f) {
                draw_indicator_panes(canvas, lay, visible, 0, range.start,
                                     window_ms, candle_right, candle_area_h,
                                     true, 0.f);
            }
            if (lines_wrapped) canvas->restore();
        }
    } else {
        // Incoming fade: the new scene at envelope opacity, no slot lerp
        // (`morph_t` is already 1). Transforms use the reshape path above.
        const bool wrap = fade_in && axis_phase.opacity > 0.f &&
                          axis_phase.opacity < 0.999f;
        if (wrap) {
            canvas->saveLayerAlpha(
                nullptr, static_cast<U8CPU>(axis_phase.opacity * 255.f + 0.5f));
        }
        const bool draw_new = !fade_in || axis_phase.opacity > 0.f;
        // Through a loading reveal the loading line stands in for the close
        // line, its tip and the wash under it (see loading_line::draw_reveal).
        const float series_line = loading_line_revealing ? 0.f : 1.f;
        // Mid-switch the bars grow out of the line, or fold back into it, on
        // the loading reveal's slots: centre first, each about the line.
        const auto grow = collapse > 0.f && fade < 1.f && !reshape &&
                                  !loading_line_revealing
                              ? reveal_slots(1.f - collapse, 1.f)
                              : std::vector<vroom::CandleSnapshot>{};

        if (draw_new) {
            // 4.4. Line-mode gradient fill — the wash under the close polyline.
            if (loading_line_revealing) {
                vroom::loading_line::draw_reveal_fill(canvas, *this, lay);
            } else if (fade > 0.f) {
                vroom::ma_overlay::draw_close_gradient(
                    canvas, lay, bounds, visible, n, window_ms,
                    visible_start_ms, candle_duration_ms, series_right,
                    candle_area_h, theme.colors[VROOM_COLOR_LINE],
                    theme.floats[VROOM_FLOAT_LINE_GRADIENT_OPACITY], fade,
                    morph_src, morph_n_draw, morph_t,
                    theme.floats[VROOM_FLOAT_LINE_TENSION]);
            }

            // 4.5. Volume bars — drawn under the candles so candles z-index above.
            //      Through a loading reveal they grow up off the axis on the
            //      same clock as the candles, borrowing the collapse they
            //      already have. They carry no morph snapshot of their own, so
            //      without this they'd snap in at full height while the price
            //      series is still a thread lying on the line. A render-time
            //      override, not a state change: the host still owns the
            //      collapse for the volume toggle.
            const float vol_t = loading_line_revealing
                ? std::max(volume_collapse_t,
                           1.f - vroom::loading_wave::ramp(loading_reveal, 0.f,
                                                           1.f))
                : volume_collapse_t;
            if (vol_t < 1.f) {
                vroom::volume::draw(canvas, visible, n, lay, theme, volume,
                                    vol_t, volume_collapse_easing,
                                    window_ms, visible_start_ms,
                                    candle_duration_ms);
            }

            // 4.6. Liquidity bands (resting-order depth).
            vroom::liquidity::draw(canvas, *this, lay, bounds, candle_right,
                                   candle_area_h);

            // 4.7. Under-candles layers.
            draw_overlay_fills(canvas, lay, bounds, visible, n, range.start,
                               window_ms, candle_right, candle_area_h, reshape,
                               morph_t);

            // 5. Price series — candles, a close-price line, or a blend.
            if (fade < 1.f) {
                vroom::candles::draw(
                    canvas, visible, n, lay, theme, bounds, window_ms,
                    visible_start_ms, candle_duration_ms, 1.f - fade,
                    grow.empty() ? morph_src : grow.data(),
                    grow.empty() ? morph_n_draw : grow.size(),
                    grow.empty() ? morph_t : 0.f);
            }
            if (fade > 0.f) {
                vroom::ma_overlay::draw_close_line(
                    canvas, lay, bounds, visible, n, window_ms,
                    visible_start_ms, candle_duration_ms, series_right,
                    candle_area_h, theme.colors[VROOM_COLOR_LINE],
                    theme.floats[VROOM_FLOAT_LINE_WIDTH_PX], fade * series_line,
                    morph_src, morph_n_draw, morph_t,
                    theme.floats[VROOM_FLOAT_LINE_TENSION],
                    tip_hole_r(fade * series_line *
                                   (wrap ? axis_phase.opacity : 1.f),
                               range.end >= candles.size()));
            }

            // 5.5. Over-candles layers.
            draw_overlay_lines(canvas, lay, bounds, visible, n, range.start,
                               window_ms, candle_right, candle_area_h, reshape,
                               morph_t);

            // 5.7. Drawing annotations.
            vroom::drawings::draw(canvas, *this, lay, bounds, candle_right,
                                  candle_area_h);

            // 5.8. Line-mode tip marker. The saveLayer this branch may be
            //      wrapped in doesn't reach step 6.5, so fold its alpha in.
            if (fade > 0.f) {
                const auto anchor = vroom::tip_anchor::at(
                    range.start, range.end, candles.size(), reshape);
                tip_opacity =
                    fade * series_line * (wrap ? axis_phase.opacity : 1.f);
                tip_slots = anchor.slot_count;
                tip_from = anchor.use_morph ? morph_src : nullptr;
                tip_from_n = anchor.use_morph ? morph_n_draw : 0;
                tip_morph_t = morph_t;
            }

            // Incoming fade: indicator panes share the scene opacity (and
            // paint before axis masks so overflow still clips). Transforms
            // keep the settled z-order after the price indicator.
            if (fade_in && lay.indicator_area_h > 0.f) {
                draw_indicator_panes(canvas, lay, visible, n, range.start,
                                     window_ms, candle_right, candle_area_h,
                                     false, 1.f);
            }
        }

        if (wrap) canvas->restore();
    }

    // 6. Axis backgrounds (mask any candle overflow). The x-axis separator
    //    line is intentionally omitted for now. The bottom strip anchors at
    //    x_axis_top (below any indicator pane) so it never paints over it.
    SkPaint axis_bg;
    axis_bg.setColor(theme.colors[VROOM_COLOR_BACKGROUND]);
    canvas->drawRect(
        SkRect::MakeXYWH(0, vroom::x_axis_top(lay), series_right,
                         lay.x_axis_height_px),
        axis_bg);
    if (!right_fade) {
        canvas->drawRect(
            SkRect::MakeLTRB(plot_right, 0, width_px, height_px), axis_bg);
    }

    // 6.5. Line-mode tip marker, resolved at 5.8. After the masks because the
    //      dot sits on the newest close, which a view following the latest bar
    //      parks within a few pixels of candle_right — closer than the dot's own
    //      radius — so it paints into the gutter the layout widened for it, or
    //      on under the right fade. The labels draw after, so it can't cover them.
    float tip_left = std::numeric_limits<float>::infinity();
    if (tip_opacity > 0.f && theme.floats[VROOM_FLOAT_LINE_TIP_DOT] > 0.5f) {
        tip_left = vroom::ma_overlay::draw_close_tip(
            canvas, lay, bounds, visible, tip_slots, window_ms,
            visible_start_ms, candle_duration_ms, series_right, tip_clip_right,
            candle_area_h, theme.colors[VROOM_COLOR_LINE],
            theme.floats[VROOM_FLOAT_LINE_WIDTH_PX],
            theme.floats[VROOM_FLOAT_LINE_TIP_DOT_RADIUS_PX], tip_opacity,
            theme.floats[VROOM_FLOAT_LINE_TIP_PULSE] > 0.5f &&
                theme.floats[VROOM_FLOAT_REDUCE_MOTION] < 0.5f,
            tip_pulse_elapsed_s / vroom::tip_pulse::kPeriodSeconds,
            theme.floats[VROOM_FLOAT_LINE_TIP_PULSE_OPACITY], tip_from,
            tip_from_n, tip_morph_t);
    }

    // 6.6. Loading line, stage 3. After the masks because, in line mode, it
    //      carries the tip marker 6.5 would draw; before the right fade's, so
    //      it fades under the axis like the settled line.
    if (loading_line_revealing) {
        tip_left = vroom::loading_line::draw_reveal(canvas, *this, lay,
                                                    tip_clip_right);
    }

    // 6.7. Footprint badges, over the series, its tip and the loading line.
    //      Clipped where the series is (series_clip_right) and under the same
    //      right fade, so a badge goes wherever its bar does. Under the labels
    //      and price lines, which stay legible over them. No snapshot of the
    //      old buckets, so a fade's outgoing half has none to draw; the
    //      incoming half's layer closed with the series, so fold it in here.
    const float footprint_alpha = fade_in ? axis_phase.opacity : 1.f;
    if (!fade_out && footprint_alpha > 0.f && !footprints.empty()) {
        ensure_footprint_buckets();
        if (footprint_alpha < 1.f) canvas->saveLayerAlphaf(nullptr, footprint_alpha);
        vroom::footprints::draw(canvas, *this, lay, bounds, window_ms);
        if (footprint_alpha < 1.f) canvas->restore();
    }

    if (right_fade) {
        // Shrinks onto the plot edge with the axis, so hiding it doesn't pop.
        const float x0 = plot_right - kRightFadeOverhangPx * lay.y_axis_opacity;
        const SkPoint pts[2] = {
            {x0, 0.f}, {x0 + (width_px - x0) * lay.y_axis_opacity, 0.f}};
        SkPaint mask;
        mask.setBlendMode(SkBlendMode::kDstIn);
        mask.setShader(vroom::legible_fade(pts));
        canvas->drawRect(SkRect::MakeLTRB(x0, 0.f, width_px, height_px), mask);
        // The simple crosshair's dim stops at plot_right to spare the labels.
        const VroomCrosshairStyle& style = crosshair_style;
        if (crosshair_active && crosshair_simple() && style.dim_ahead &&
            style.dim_opacity < 1.f) {
            SkPaint dim;
            dim.setBlendMode(SkBlendMode::kDstIn);
            dim.setAlphaf(style.dim_opacity);
            canvas->drawRect(
                SkRect::MakeLTRB(plot_right, 0.f, width_px, height_px), dim);
        }
        canvas->restore();
    }

    // 7. Labels (read from y_fades / x_fades, no state mutation here)
    vroom::labels::draw_y_labels(canvas, *this, lay, axis_bounds);
    vroom::labels::draw_x_labels(canvas, *this, lay, axis_start_ms, axis_end_ms);

    // 7.5. Current-price line + box — above labels so the box covers any label
    //      it overlaps; tracks the latest close as the price scale moves.
    //      Hidden during a fade's outgoing half: the close is already the new
    //      series and there is no snapshot to fade.
    if (!fade_out) {
        // Eased off the same capture the candles reshape through, so the badge
        // rides the bar's close edge instead of landing on the new price a
        // whole animation early. The pairing rule is the tip marker's: the
        // capture only stands for the newest candle while that candle is the
        // one at the right edge. Not through a loading reveal: the bars grow
        // out of the loading line, but the badge has its own entrance below.
        const auto price_anchor = vroom::tip_anchor::at(
            range.start, range.end, candles.size(), reshape);
        const vroom::CandleSnapshot* price_from =
            (!loading_line_revealing && price_anchor.use_morph && morph_src &&
             morph_n_draw > 0)
                ? morph_src
                : nullptr;
        // Through a loading reveal it comes in on Liveline's timing.
        const float price_alpha =
            loading_line_revealing
                ? vroom::loading_wave::price_alpha(loading_reveal, morph_fade)
                : 1.f;
        const float price_slide =
            loading_line_revealing
                ? vroom::loading_wave::price_slide(loading_reveal, morph_fade)
                : 0.f;
        if (price_alpha < 1.f) canvas->saveLayerAlphaf(nullptr, price_alpha);
        if (price_slide > 0.f) {
            const float y = vroom::price_to_y(lay, bounds, candles.back().close);
            canvas->save();
            canvas->translate(0.f, (candle_area_h * 0.5f - y) * price_slide);
        }
        price_indicator_accent = vroom::price_indicator::draw(
            canvas, *this, lay, bounds, plot_right, candle_area_h, price_from,
            morph_t, tip_left);
        if (price_slide > 0.f) canvas->restore();
        if (price_alpha < 1.f) canvas->restore();

        // 7.54. Label layers — their text has to clear the bars it sits over.
        vroom::layer_render::draw_price(canvas, *this, lay, bounds,
                                        VROOM_LAYER_LABELS, visible, n, range.start,
                                        window_ms, candle_right, candle_area_h,
                                        false, 1.f);

        // 7.55. Consumer-supplied price status lines — same tier as the
        //       current-price indicator (their badges must cover the labels
        //       underneath), but after it so a resting order at the last close
        //       stays readable.
        vroom::price_lines::draw(canvas, *this, lay, bounds, candle_right,
                                   candle_area_h);
    }

    // 7.6. Indicator panes stacked below the candles, ordered by enable
    //      sequence (most recently enabled at the bottom). Each pane is
    //      INDICATOR_HEIGHT_FRAC of the height; the candle pane already shrank
    //      to fit them (see layout()). A fade already drew them with the scene.
    if (!fade_swap && lay.indicator_area_h > 0.f) {
        // candle_area_h == price_pane_bottom(lay), the top of the band.
        draw_indicator_panes(canvas, lay, visible, n, range.start, window_ms,
                             candle_right, candle_area_h, reshape, morph_t);
    }

    // 7.7. Crosshair — drawn last so it sits on top of everything, including the
    //      indicator panes. The vertical line runs down to x_axis_top so it
    //      stays visible across the candle area and all below-chart panes; the
    //      horizontal line + ring follow the pointer into an indicator pane
    //      (reading that pane's value) and otherwise stay in the price pane.
    if (crosshair_active) {
        const vroom::IndicatorReadout readout =
            crosshair_pinned || crosshair_simple()
                ? vroom::IndicatorReadout{}
                : indicator_readout(lay, range.start, n, crosshair_y_px);
        // Snap once: the slot gives both the vertical line's x (its center) and
        // the time shown in the date badge.
        const vroom::SnapResult snap = crosshair_snap(lay);
        const float snap_x = vroom::candle_center_x(
            lay, snap.time_ms, candle_duration_ms, visible_start_ms, window_ms);
        vroom::crosshair::draw(canvas, *this, lay, bounds, candle_right,
                               candle_area_h, vroom::x_axis_top(lay), snap_x,
                               snap.time_ms, readout);
    }

    // 8. GC fades that have fully faded out and aren't coming back.
    vroom::labels::gc_y_fades(*this);
    vroom::labels::gc_x_fades(*this);
}

void VroomChart::begin_frame() {
    // dt for the fade animations. A large gap (resume from background, or an idle
    // chart that a click just woke up) is clamped to a nominal frame rather than
    // zeroed: dt == 0 means "snap" to the fade updaters, which would finish every
    // fade in the first frame after any idle period.
    constexpr float kNominalFrameSeconds = 1.f / 60.f;
    const auto now = std::chrono::steady_clock::now();
    float dt = 0.f;
    if (anim_started) {
        dt = std::chrono::duration<float>(now - last_anim_tick).count();
        if (dt > 0.1f) dt = kNominalFrameSeconds;
    }
    last_anim_tick = now;
    anim_started = true;
    last_dt_seconds = dt;

    // Wrapped rather than accumulated: the phase is the only thing anyone reads,
    // and a chart left open for hours would otherwise lose float precision on it.
    tip_pulse_elapsed_s =
        std::fmod(tip_pulse_elapsed_s + dt, vroom::tip_pulse::kPeriodSeconds);

    // The eased y-range takes its step here, before anything in the frame
    // reads screen_price_bounds, so every layer and hit test sees one range.
    if (!autoscale_y_engaged() || loading) {
        // Re-engaging seeds from the fit rather than easing out of a stale range.
        autoscale_display_valid = false;
    } else {
        vroom::PriceBounds target{}, envelope{};
        if (autoscale_target(&target, &envelope)) {
            // A timeframe switch already animates the bars through its own
            // capture; easing the range under it too would move them twice.
            const bool interval_morphing =
                interval_morph_t < 1.f && !morph_is_stream;
            if (!autoscale_display_valid || interval_morphing ||
                autoscale_display.log != target.log) {
                autoscale_display = target;
            } else {
                autoscale_display = vroom::ease_price_bounds(
                    autoscale_display, target, envelope, dt,
                    autoscale_y_animate);
            }
            autoscale_display_valid = true;
        }
    }

    // The loading line's own dt (see loading_wave::frame_seconds). The wave
    // travels by the uncapped time instead, as Liveline's reads the clock, so a
    // host too busy to draw every frame still shows it moving at its speed.
    float loading_dt = 0.f;
    float loading_since = 0.f;
    if (loading || loading_line_revealing) {
        if (loading_ticking) {
            loading_since =
                std::chrono::duration<float>(now - loading_tick).count();
            loading_dt = vroom::loading_wave::frame_seconds(loading_since);
        }
        loading_tick = now;
        loading_ticking = true;
    } else {
        loading_ticking = false;
    }

    if (loading) {
        // Frozen once a capture exists: stage 2 morphs away from the phase the
        // sine held when the data landed, and advancing it underneath would
        // drag the morph's own start point around.
        if (loading_animate && loading_line.empty()) {
            loading_elapsed_s = std::fmod(loading_elapsed_s + loading_since,
                                          vroom::loading_wave::kPeriodSeconds);
        }
        // Ramps regardless of `loading_animate`: reduced motion suppresses the
        // wave's movement, not the appearance of the line itself, which would
        // otherwise pop in at full strength.
        loading_fade_in =
            vroom::loading_wave::fade_in_step(loading_fade_in, loading_dt);
    }

    if (loading_line_revealing) {
        // The wave keeps travelling under the reveal, so the line leaves the
        // curve the user was watching rather than a still of it.
        if (loading_animate) {
            loading_elapsed_s = std::fmod(loading_elapsed_s + loading_since,
                                          vroom::loading_wave::kPeriodSeconds);
        }
        loading_reveal =
            vroom::loading_wave::reveal_step(loading_reveal, loading_dt);
        if (loading_reveal_drives_morph) {
            // Just holds the morph open; each bar runs on its own slot clock,
            // re-aimed every frame at the line as it is drawn this frame.
            interval_morph_t =
                vroom::loading_wave::ramp(loading_reveal, 0.f, 1.f);
            if (loading_reveal < 1.f) {
                morph_from = reveal_slots(loading_reveal, loading_line_t);
            }
        }
        if (loading_reveal >= 1.f) {
            if (loading_reveal_drives_morph) {
                loading_reveal_drives_morph = false;
                vroom_chart_set_interval_morph(this, 1.f);
            }
            loading_line_revealing = false;
            loading_line.clear();
            loading_line.shrink_to_fit();
        }
    }
}

void VroomChart::set_loading(bool on, bool animate) {
    loading_animate = animate;
    if (on == loading) return;  // a re-push of the same state isn't a restart
    loading = on;

    // Either direction abandons any hand-off in flight. Going false without
    // passing through the two stages is the cancel path (fetch failed, asset
    // switched again mid-load), and it should leave nothing behind — including
    // bars the reveal's clock was still growing, which nothing else would land.
    if (loading_line_revealing && loading_reveal_drives_morph) {
        loading_reveal_drives_morph = false;
        vroom_chart_set_interval_morph(this, 1.f);
    }
    loading_line.clear();
    loading_line_t = 1.f;
    loading_line_revealing = false;
    loading_reveal = 1.f;
    loading_reveal_drives_morph = false;
    if (!on) {
        mark_dirty();
        return;
    }

    loading_elapsed_s = 0.f;
    // Liveline's: a chart that opens loading shows the line outright. The
    // fade is for a chart that was already showing something.
    loading_fade_in = anim_started ? 0.f : 1.f;
    loading_ticking = false;
    mark_dirty();
}

// Visible slice + price bounds the two hand-off stages both need. Mirrors what
// draw_chart computes in step 2; `n == 0` means there is nothing to hand off to.
VroomChart::LoadingTarget VroomChart::loading_target() const {
    LoadingTarget t{};
    if (candles.empty()) return t;
    const auto range = draw_range();
    const std::size_t n = range.end - range.start;
    if (n == 0) return t;
    t.visible = candles.data() + range.start;
    t.n = n;
    t.bounds = screen_price_bounds();
    return t;
}

float VroomChart::loading_line_end() const {
    const auto lay = layout();
    const float slot =
        default_candle_px / lay.candle_width_ratio / vroom::candle_area_width(lay);
    return slot > 0.f && slot < 1.f ? 1.f - 0.5f * slot : 1.f;
}

std::vector<vroom::LinePoint> VroomChart::aim_loading_line(float elapsed) const {
    std::vector<vroom::LinePoint> pts;
    const auto lay = layout();
    const float area_w = vroom::candle_area_width(lay);
    const auto target = loading_target();
    if (target.n == 0 || area_w <= 0.f) return pts;

    const int64_t window_ms = visible_end_ms - visible_start_ms;

    const auto push = [&](float xf, float to_x, float to_y) {
        vroom::LinePoint p{};
        p.x = xf;
        p.to_x = to_x;
        // Sampling the sine at this vertex's own x is what makes the freeze
        // invisible: the curve the user was watching passes through this point
        // already, so stage 2 starts on the pixels stage 1 ended on.
        p.from_y = vroom::loading_wave::y_frac(elapsed,
                                               std::clamp(xf, 0.f, 1.f));
        p.to_y = to_y;
        pts.push_back(p);
    };
    // The close, as Liveline does: the bars grow out of the close-price line.
    const auto center_frac = [&](const ::VroomCandle& c) {
        return static_cast<float>(vroom::price_fraction(target.bounds, c.close));
    };
    const auto center_x_frac = [&](const ::VroomCandle& c) {
        return vroom::candle_center_x(lay, c.time_ms, candle_duration_ms,
                                      visible_start_ms, window_ms) / area_w;
    };

    // Left to right, the order a polyline wants. (The reveal below indexes from
    // the right instead, because that's what the morph machinery expects.)
    pts.reserve(target.n + 2);

    // Spans the data doesn't reach — a short series in a wider window — are
    // sampled at the idle curve's own resolution and flattened to the nearest
    // candle's level. So the line still begins as the curve across the *whole*
    // plot and eases into a level run leading into the series; leaving those
    // spans out instead would snap the line's length on the first frame.
    const int across = vroom::loading_wave::sample_count(area_w);
    const float step = loading_line_end() / static_cast<float>(across);
    const float first_xf = center_x_frac(target.visible[0]);
    const float last_xf = center_x_frac(target.visible[target.n - 1]);

    for (int i = 0; static_cast<float>(i) * step < first_xf; ++i) {
        push(static_cast<float>(i) * step, first_xf,
             center_frac(target.visible[0]));
    }
    for (std::size_t i = 0; i < target.n; ++i) {
        const float xf = center_x_frac(target.visible[i]);
        push(xf, xf, center_frac(target.visible[i]));
    }
    for (int i = static_cast<int>(std::ceil(last_xf / step)); i <= across; ++i) {
        push(static_cast<float>(i) * step, last_xf,
             center_frac(target.visible[target.n - 1]));
    }
    return pts;
}

void VroomChart::begin_loading_morph() {
    if (!loading) return;
    loading_frozen_s = loading_animate ? loading_elapsed_s : 0.f;
    loading_line = aim_loading_line(loading_frozen_s);
    if (loading_line.empty()) return;

    loading_line_t = 0.f;
    // `loading` stays set: the axes, price badge and panes have no business
    // appearing until the candles themselves do, in stage 3.
    mark_dirty();
}

std::vector<vroom::CandleSnapshot> VroomChart::reveal_slots(float reveal,
                                                            float line_t) const {
    std::vector<vroom::CandleSnapshot> slots;
    const auto lay = layout();
    const float area_w = vroom::candle_area_width(lay);
    const float pane_h = vroom::price_pane_bottom(lay);
    const auto target = loading_target();
    if (target.n == 0 || area_w <= 0.f || pane_h <= 0.f) return slots;

    const int64_t window_ms = visible_end_ms - visible_start_ms;
    const float elapsed = loading_animate ? loading_elapsed_s : 0.f;

    // Right-to-left, matching how the morph machinery indexes slots (slot 0 =
    // newest bar at the right edge).
    slots.reserve(target.n);
    for (std::size_t slot = 0; slot < target.n; ++slot) {
        const ::VroomCandle& c = target.visible[target.n - 1 - slot];

        vroom::CandleSnapshot s{};
        s.x = vroom::candle_center_x(lay, c.time_ms, candle_duration_ms,
                                     visible_start_ms, window_ms) / area_w;
        // The line's own progress and source at this bar's vertex, so the bar
        // can't drift off the line as the wave travels or as the centre
        // resolves ahead of the edges.
        s.t = vroom::loading_wave::resolve(reveal, s.x);
        const auto y_of = [&](double price) {
            return vroom::y_at_fraction(
                lay, static_cast<float>(vroom::price_fraction(target.bounds, price)));
        };
        const float close_y = y_of(c.close);
        const float source_y =
            pane_h * vroom::loading_wave::reveal_source_y_frac(
                         elapsed, loading_frozen_s, s.x, close_y / pane_h,
                         line_t);
        const float mid_y = 0.5f * (close_y + y_of(c.open));
        const float origin = static_cast<float>(vroom::fraction_at_y(
            lay, vroom::loading_wave::reveal_bar_origin(source_y, close_y,
                                                        mid_y, s.t)));
        s.open = s.high = s.low = s.close = origin;
        s.bull = c.close >= c.open;
        // Starts the colour blend from fully transparent rather than from the
        // skeleton grey: the bar emerges from the line, so a grey body would
        // just smear the line thicker on the first frames.
        s.skeleton = true;
        s.skeleton_alpha = 0.f;
        slots.push_back(s);
    }
    return slots;
}

void VroomChart::begin_loading_reveal() {
    if (!loading) return;
    loading = false;

    const auto target = loading_target();
    loading_reveal = 0.f;
    morph_from = reveal_slots(loading_reveal, loading_line_t);
    if (morph_from.empty()) {
        loading_line.clear();
        mark_dirty();
        return;
    }

    morph_from_bounds = target.bounds;
    interval_morph_t = 0.f;
    // Slot-lerp, not crossfade: each bar has a counterpart to grow out of, so
    // pairing column to column is what makes the line *become* the data instead
    // of one scene dissolving into another.
    interval_morph_fade = false;
    // Not a timeframe switch: stages 1 and 2 draw no axis, so there are no
    // outgoing ticks to run out, and the y-range eases under the reveal as it
    // does under a live update. The axes come up on the reveal's own clock
    // instead (see labels::interval_phase).
    morph_is_stream = true;
    loading_line_revealing = true;
    loading_reveal_drives_morph = true;
    mark_dirty();
}

bool VroomChart::tip_pulse_active() const {
    return morph_fade > 0.f && !candles.empty() &&
           theme.floats[VROOM_FLOAT_LINE_TIP_DOT] > 0.5f &&
           theme.floats[VROOM_FLOAT_LINE_TIP_PULSE] > 0.5f &&
           theme.floats[VROOM_FLOAT_REDUCE_MOTION] < 0.5f;
}

void VroomChart::rebuild_chart_picture() {
    SkPictureRecorder recorder;
    SkCanvas* canvas = recorder.beginRecording(SkRect::MakeWH(width_px, height_px));
    draw_chart(canvas);
    chart_picture = recorder.finishRecordingAsPicture();
    chart_dirty = false;
}

bool VroomChart::is_animating_now() const {
    // The pulse never finishes on its own, so this is what keeps the host loops
    // requeueing frames for it.
    if (tip_pulse_active()) return true;
    // Same deal for the loading line's wave, except a still line (reduced
    // motion, once faded in) has nothing left to redraw and may go idle. The
    // hand-off's reveal runs on the core's clock too.
    if (loading && (loading_animate || loading_fade_in < 1.f)) return true;
    if (loading_line_revealing) return true;
    if (autoscale_animating()) return true;
    for (const auto& f : y_fades) {
        if (f.opacity != f.target) return true;
    }
    for (const auto& f : x_fades) {
        if (f.opacity != f.target) return true;
        if (f.label_opacity != f.label_target) return true;
    }
    return false;
}

// chart_internal.h exports — bridge layer (JSI HostObject) consumers.

namespace vroom {

sk_sp<SkPicture> render_chart_picture(VroomChart* chart) {
    if (!chart) return nullptr;
    if (chart->chart_dirty || !chart->chart_picture || chart->is_animating_now()) {
        chart->rebuild_chart_picture();
    }
    return chart->chart_picture;
}

bool is_animating(VroomChart* chart) {
    return chart ? chart->is_animating_now() : false;
}

}  // namespace vroom
