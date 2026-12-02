#include "layer_render.h"

#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdocumentation"
#include "include/core/SkCanvas.h"
#include "include/core/SkColor.h"
#include "include/core/SkFont.h"
#include "include/core/SkFontTypes.h"
#include "include/core/SkPaint.h"
#include "include/core/SkPath.h"
#include "include/core/SkPoint.h"
#include "include/core/SkRect.h"
#include "include/core/SkShader.h"
#include "include/core/SkTypeface.h"
#include "include/effects/SkDashPathEffect.h"
#pragma clang diagnostic pop

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

#include "chart.h"
#include "fonts.h"
#include "gradient.h"
#include "layers.h"
#include "line_morph.h"
#include "ma_overlay.h"
#include "pane_series.h"
#include "price_format.h"
#include "theme.h"
#include "viewport.h"

namespace vroom::layer_render {

namespace {

using vroom::layers::Layer;
using vroom::layers::Pane;
using vroom::layers::Primitive;

constexpr SkColor kDivider = 0xff21262d;  // pane separator
constexpr SkScalar kDotted[2] = {2.f, 2.f};
constexpr SkScalar kRuleDash[2] = {3.f, 3.f};
constexpr SkScalar kBorderDash[2] = {6.f, 4.f};
constexpr float kLabelPadX = 4.f;  // clearance between a label and its span's edge

// The morph key for edge `edge` (0, or 1 for a two-edged fill's second) of
// primitive `index` in `layer`.
vroom::LineKey key_for(const Layer& layer, std::size_t index, int edge) {
    return vroom::LineKey{layer.key,
                          static_cast<int32_t>(index * 2 + edge)};
}

SkFont axis_font(const VroomChart& chart, sk_sp<SkTypeface> tf, float size = 0.f) {
    SkFont font(std::move(tf),
                size > 0.f ? size : chart.theme.floats[VROOM_FLOAT_AXIS_FONT_SIZE_PX]);
    font.setSubpixel(true);
    font.setEdging(SkFont::Edging::kSubpixelAntiAlias);
    return font;
}

// A rect border's dash pattern; null = solid.
sk_sp<SkPathEffect> border_dash(int32_t line_style) {
    if (line_style == 1) return SkDashPathEffect::Make(kDotted, 0.f);
    if (line_style == 2) return SkDashPathEffect::Make(kBorderDash, 0.f);
    return nullptr;
}

// A horizontal rule's dash pattern; null = solid.
sk_sp<SkPathEffect> rule_dash(int32_t line_style) {
    if (line_style == 1) return SkDashPathEffect::Make(kDotted, 0.f);
    if (line_style == 2) return SkDashPathEffect::Make(kRuleDash, 0.f);
    return nullptr;
}

void draw_rule(SkCanvas* canvas, const Primitive& p, float y, float right) {
    if (SkColorGetA(p.color) == 0) return;
    SkPaint rule;
    rule.setAntiAlias(true);
    rule.setColor(p.color);
    rule.setStrokeWidth(p.width > 0.f ? p.width : 1.f);
    rule.setPathEffect(rule_dash(p.line_style));
    canvas->drawLine(0.f, y, right, y, rule);
}

// A label centered in the y-axis strip at `y`. Hidden with that strip.
void draw_axis_label(SkCanvas* canvas, const VroomChart& chart,
                     const vroom::Layout& lay, const SkFont& font,
                     const char* text, float y) {
    SkPaint paint;
    paint.setAntiAlias(true);
    paint.setColor(chart.theme.colors[VROOM_COLOR_AXIS_TEXT]);
    paint.setAlphaf(paint.getAlphaf() * lay.y_axis_opacity);
    SkRect tb;
    const float tw =
        font.measureText(text, std::strlen(text), SkTextEncoding::kUTF8, &tb);
    const float axis_center_x = lay.width_px - lay.y_axis_width_px * 0.5f;
    canvas->drawString(text, axis_center_x - tw * 0.5f,
                       y - (tb.fTop + tb.fBottom) * 0.5f, font, paint);
}

}  // namespace

void draw_price(SkCanvas* canvas, const VroomChart& chart, const Layout& lay,
                const PriceBounds& bounds, int32_t slot,
                const ::VroomCandle* visible, std::size_t n, std::size_t first,
                int64_t window_ms, float candle_right, float candle_area_h,
                bool use_capture, float morph_t) {
    if (!canvas || chart.layers.empty() || candle_right <= 0.f ||
        candle_area_h <= 0.f) {
        return;
    }
    const std::size_t sz = chart.candles.size();
    const int64_t dur = chart.candle_duration_ms;

    for (const Layer& layer : chart.layers) {
        if (!layer.pane.empty() || layer.slot != slot) continue;
        for (std::size_t pi = 0; pi < layer.prims.size(); ++pi) {
            const Primitive& p = layer.prims[pi];
            const auto capture = [&](int edge) -> const vroom::LineMorph* {
                return use_capture ? vroom::find_line_morph(chart.morph_lines,
                                                            key_for(layer, pi, edge))
                                   : nullptr;
            };

            if (vroom::layers::is_series(p.kind)) {
                // Stale against the candles (between a set_candles and the
                // host restating this layer): only a capture can still draw.
                const bool fresh = vroom::layers::aligned(p, sz);
                const int64_t shift_ms = static_cast<int64_t>(p.shift_slots) * dur;
                // A shifted series plots each value away from its own bar, so
                // it reads from the slice whose *displaced* times are on show.
                const ::VroomCandle* src = visible;
                std::size_t src_n = fresh ? n : 0;
                std::size_t src_first = first;
                if (shift_ms != 0) {
                    const auto r = chart.shifted_source_range(shift_ms);
                    const bool has_new = fresh && n > 0 && r.end > r.start;
                    src = has_new ? chart.candles.data() + r.start
                                  : chart.candles.data();
                    src_n = has_new ? r.end - r.start : 0;
                    src_first = has_new ? r.start : 0;
                }
                const double* a = src_n > 0 ? p.values.data() + src_first : nullptr;
                const double* b = src_n > 0 && !p.values2.empty()
                                      ? p.values2.data() + src_first
                                      : nullptr;

                switch (p.kind) {
                    case VROOM_PRIM_LINE: {
                        const unsigned char* breaks =
                            src_n > 0 && !p.breaks.empty() ? p.breaks.data() + src_first
                                                           : nullptr;
                        if (!a && !capture(0)) break;
                        vroom::ma_overlay::draw(
                            canvas, lay, bounds, src, src_n, a, window_ms,
                            chart.visible_start_ms, dur, candle_right,
                            candle_area_h, p.color, p.width > 0.f ? p.width : 1.5f,
                            breaks, 1.f, shift_ms, capture(0), morph_t);
                        break;
                    }
                    case VROOM_PRIM_FILL_BETWEEN:
                        if (!a && !capture(0) && !capture(1)) break;
                        if (shift_ms == 0) {
                            vroom::ma_overlay::fill_between(
                                canvas, lay, bounds, src, src_n, a, b, window_ms,
                                chart.visible_start_ms, dur, candle_right,
                                candle_area_h, p.color, p.opacity, capture(0),
                                capture(1), morph_t);
                        } else {
                            vroom::ma_overlay::fill_cloud(
                                canvas, lay, bounds, src, src_n, a, b, window_ms,
                                chart.visible_start_ms, dur, candle_right,
                                candle_area_h, p.color, p.color, p.opacity,
                                shift_ms, capture(0), capture(1), morph_t);
                        }
                        break;
                    case VROOM_PRIM_CLOUD:
                        if (!a && !capture(0) && !capture(1)) break;
                        vroom::ma_overlay::fill_cloud(
                            canvas, lay, bounds, src, src_n, a, b, window_ms,
                            chart.visible_start_ms, dur, candle_right,
                            candle_area_h, p.color, p.color2, p.opacity, shift_ms,
                            capture(0), capture(1), morph_t);
                        break;
                    default:
                        // Histograms and threshold fills are sub-pane shapes.
                        break;
                }
                continue;
            }

            // Everything below has no capture, so a fade's outgoing half (the
            // new data isn't on screen yet) leaves it out.
            if (n == 0) continue;

            canvas->save();
            canvas->clipRect(SkRect::MakeLTRB(0.f, 0.f, candle_right, candle_area_h));
            switch (p.kind) {
                case VROOM_PRIM_HLINE:
                    draw_rule(canvas, p, vroom::price_to_y(lay, bounds, p.level),
                              candle_right);
                    break;
                case VROOM_PRIM_RECT: {
                    const float left = vroom::x_at_time(lay, chart.visible_start_ms,
                                                        window_ms, p.t0);
                    const float right = vroom::x_at_time(lay, chart.visible_start_ms,
                                                         window_ms, p.t1);
                    if (right < 0.f || left > candle_right) break;
                    const SkRect rect = SkRect::MakeLTRB(
                        left, vroom::price_to_y(lay, bounds, p.y0), right,
                        vroom::price_to_y(lay, bounds, p.y1));
                    SkPaint fill;
                    fill.setAntiAlias(true);
                    fill.setStyle(SkPaint::kFill_Style);
                    fill.setColor(p.color);
                    canvas->drawRect(rect, fill);
                    if (p.width > 0.f && SkColorGetA(p.color2) != 0) {
                        SkPaint border;
                        border.setAntiAlias(true);
                        border.setStyle(SkPaint::kStroke_Style);
                        border.setStrokeWidth(p.width);
                        border.setPathEffect(border_dash(p.line_style));
                        border.setColor(p.color2);
                        canvas->drawRect(rect, border);
                    }
                    break;
                }
                case VROOM_PRIM_TEXT: {
                    if (p.text.empty()) break;
                    auto tf = vroom::typeface(chart);
                    if (!tf) break;
                    const SkFont font = axis_font(chart, tf, p.font_size);
                    SkRect tb;
                    const float w = font.measureText(p.text.data(), p.text.size(),
                                                     SkTextEncoding::kUTF8, &tb);
                    const float left = vroom::x_at_time(lay, chart.visible_start_ms,
                                                        window_ms, p.t0);
                    const float right = vroom::x_at_time(lay, chart.visible_start_ms,
                                                         window_ms, p.t1);
                    if (right < 0.f || left > candle_right) break;
                    // Out past the span's end when asked and there's the room,
                    // else inside its right edge; never sliced by the plot clip.
                    float x = right - kLabelPadX - w;
                    if (p.t2 != 0) {
                        const float out_x = vroom::x_at_time(
                            lay, chart.visible_start_ms, window_ms, p.t2);
                        if (out_x + w <= candle_right) x = out_x;
                    }
                    x = std::min(x, candle_right - kLabelPadX - w);
                    if (x + w < 0.f) break;
                    const float y = vroom::price_to_y(lay, bounds, p.y0);
                    SkPaint paint;
                    paint.setAntiAlias(true);
                    paint.setColor(p.color);
                    canvas->drawString(p.text.c_str(), x,
                                       y - (tb.fTop + tb.fBottom) * 0.5f, font,
                                       paint);
                    break;
                }
                default:
                    break;
            }
            canvas->restore();
        }
    }
}

void draw_pane(SkCanvas* canvas, const VroomChart& chart, const Layout& lay,
               int pane_idx, const ::VroomCandle* visible, std::size_t n,
               std::size_t first, int64_t window_ms, float candle_right,
               float pane_top, float pane_bottom, bool use_capture,
               float morph_t) {
    if (!canvas || candle_right <= 0.f || pane_idx < 0 ||
        pane_idx >= static_cast<int>(chart.panes.size())) {
        return;
    }
    const float band_h = pane_bottom - pane_top;
    if (band_h <= 0.f) return;
    morph_t = std::clamp(morph_t, 0.f, 1.f);
    const Pane& pane = chart.panes[static_cast<std::size_t>(pane_idx)];
    const std::size_t sz = chart.candles.size();
    const int64_t dur = chart.candle_duration_ms;

    const auto capture_of = [&](const Layer& layer, std::size_t pi,
                                int edge) -> const vroom::LineMorph* {
        return use_capture ? vroom::find_line_morph(chart.morph_lines,
                                                    key_for(layer, pi, edge))
                           : nullptr;
    };

    // A fade's outgoing half has no new data at all, so the captures are the
    // whole frame. Nothing on either side means nothing to paint, shell
    // included. With candles in view the shell always paints, even when the
    // pane holds no series (only rules, or every series hidden): layout keeps
    // its height, and an unmasked band would let the price pane bleed in. The
    // first capture found also carries the fit it was taken against, which the
    // peak label eases out of.
    bool any = n > 0;
    const vroom::LineMorph* scale_from = nullptr;
    for (const Layer& layer : chart.layers) {
        if (layer.pane != pane.id) continue;
        for (std::size_t pi = 0; pi < layer.prims.size(); ++pi) {
            const Primitive& p = layer.prims[pi];
            if (!vroom::layers::is_series(p.kind)) continue;
            const vroom::LineMorph* from = capture_of(layer, pi, 0);
            if (vroom::morph_line_count(from, morph_t) > 0) {
                any = true;
                if (!scale_from) scale_from = from;
            }
        }
    }
    if (!any) return;

    const double peak = vroom::layers::autoscale(pane, chart.layers, sz, first, n);
    const auto y_for = [&](double v) -> float {
        return pane_bottom -
               static_cast<float>(vroom::layers::band_fraction(pane, v, peak)) *
                   band_h;
    };
    const double label_peak =
        scale_from ? scale_from->scale +
                         (peak - scale_from->scale) * static_cast<double>(morph_t)
                   : peak;

    // Mask the band (candles can overflow below the shortened price pane).
    SkPaint bg;
    bg.setColor(chart.theme.colors[VROOM_COLOR_BACKGROUND]);
    canvas->drawRect(SkRect::MakeLTRB(0.f, pane_top, candle_right, pane_bottom), bg);

    // Pane separator (top edge).
    SkPaint divider;
    divider.setColor(kDivider);
    divider.setStrokeWidth(1.f);
    canvas->drawLine(0.f, pane_top, candle_right, pane_top, divider);

    canvas->save();
    canvas->clipRect(SkRect::MakeLTRB(0.f, pane_top, candle_right, pane_bottom));

    struct AxisLabel {
        std::string text;
        float y;
    };
    std::vector<AxisLabel> axis_labels;

    for (const Layer& layer : chart.layers) {
        if (layer.pane != pane.id) continue;
        for (std::size_t pi = 0; pi < layer.prims.size(); ++pi) {
            const Primitive& p = layer.prims[pi];
            const vroom::LineMorph* from = capture_of(layer, pi, 0);
            const bool fresh = vroom::layers::is_series(p.kind) &&
                               vroom::layers::aligned(p, sz);
            const std::size_t vn = fresh ? n : 0;
            const double* values = vn > 0 ? p.values.data() + first : nullptr;

            switch (p.kind) {
                case VROOM_PRIM_LINE: {
                    if (!values && !from) break;
                    SkPaint line;
                    line.setAntiAlias(true);
                    line.setColor(p.color);
                    line.setStyle(SkPaint::kStroke_Style);
                    line.setStrokeWidth(p.width > 0.f ? p.width : 1.5f);
                    canvas->drawPath(
                        vroom::pane_series::build_path(
                            lay, visible, vn, values, window_ms,
                            chart.visible_start_ms, dur, pane_top, pane_bottom, from,
                            morph_t, y_for),
                        line);
                    break;
                }
                case VROOM_PRIM_HISTOGRAM: {
                    const std::size_t slots = vroom::pane_series::slots(vn, from, morph_t);
                    if (slots == 0) break;
                    // The new resolution's width from the first frame, matching
                    // how candles::draw widens its bodies while they still slide.
                    const float half_body =
                        vroom::candle_body_width(lay, window_ms, dur) * 0.5f;
                    const float zero_y = y_for(0.0);
                    const std::size_t from_count = vroom::morph_line_count(from, morph_t);
                    // Bars read their sign and direction off the drawn geometry:
                    // mid-morph a top is a blend of two resolutions' numbers.
                    // y grows downward, so above zero is the smaller y.
                    vroom::MorphVertex prev;
                    for (std::size_t j = 0; j < slots; ++j) {
                        const vroom::MorphVertex v = vroom::pane_series::vertex(
                            lay, visible, vn, values, window_ms,
                            chart.visible_start_ms, dur, pane_top, pane_bottom, from,
                            from_count, morph_t, slots - 1 - j, y_for);
                        if (!v.valid) {
                            prev = vroom::MorphVertex{};
                            continue;
                        }
                        const bool above = v.y <= zero_y;
                        // Building while the bar grows away from zero, easing
                        // while it falls back toward it.
                        const bool building =
                            !prev.valid || (above ? v.y <= prev.y : v.y >= prev.y);
                        SkPaint bar;
                        bar.setAntiAlias(true);
                        if (above) {
                            bar.setColor(building ? p.color : p.color3);
                        } else {
                            bar.setColor(building ? p.color2 : p.color4);
                        }
                        canvas->drawRect(
                            SkRect::MakeLTRB(v.x - half_body, std::min(zero_y, v.y),
                                             v.x + half_body, std::max(zero_y, v.y)),
                            bar);
                        prev = v;
                    }
                    break;
                }
                case VROOM_PRIM_THRESHOLD_FILL: {
                    // Pinned together there is nothing to ramp through, and Skia
                    // would clamp the zero-length gradient to its end color.
                    if (p.level == p.level2) break;
                    if (!values && !from) break;
                    const bool above = (p.flags & VROOM_PRIM_ABOVE) != 0;
                    const float y_band = y_for(p.level);
                    const SkPath area = vroom::pane_series::build_band_area(
                        lay, visible, vn, values, window_ms, chart.visible_start_ms,
                        dur, pane_top, pane_bottom, from, morph_t, y_band, y_for);
                    if (area.isEmpty()) break;
                    // Anchored to the value rather than the pane edge, so the
                    // shading means the same thing at any y-zoom.
                    const SkPoint pts[2] = {SkPoint::Make(0.f, y_band),
                                            SkPoint::Make(0.f, y_for(p.level2))};
                    SkPaint fill;
                    fill.setAntiAlias(true);
                    fill.setStyle(SkPaint::kFill_Style);
                    fill.setShader(vroom::linear_alpha_ramp(pts, p.color, 0.f, p.opacity));
                    canvas->save();
                    canvas->clipRect(
                        above ? SkRect::MakeLTRB(0.f, pane_top, candle_right, y_band)
                              : SkRect::MakeLTRB(0.f, y_band, candle_right, pane_bottom));
                    canvas->drawPath(area, fill);
                    canvas->restore();
                    break;
                }
                case VROOM_PRIM_HLINE: {
                    const float y = y_for(p.level);
                    draw_rule(canvas, p, y, candle_right);
                    if (p.flags & VROOM_PRIM_AXIS_LABEL) {
                        std::string text = p.text;
                        if (text.empty()) {
                            char buf[32];
                            std::snprintf(buf, sizeof(buf), "%g", p.level);
                            text = buf;
                        }
                        axis_labels.push_back({std::move(text), y});
                    }
                    break;
                }
                default:
                    // Fills, rects and text are price-pane shapes.
                    break;
            }
        }
    }

    // Caption, top-left of the pane.
    auto tf = vroom::typeface(chart);
    if (tf && !pane.caption.empty()) {
        const SkFont font = axis_font(chart, tf);
        SkRect cb;
        font.measureText(pane.caption.data(), pane.caption.size(),
                         SkTextEncoding::kUTF8, &cb);
        SkPaint cap_paint;
        cap_paint.setAntiAlias(true);
        cap_paint.setColor(chart.theme.colors[VROOM_COLOR_AXIS_TEXT]);
        canvas->drawString(pane.caption.c_str(), 6.f, pane_top + 4.f - cb.fTop, font,
                           cap_paint);
    }
    canvas->restore();

    // Labels in the y-axis strip (drawn after the clip; draw_chart already
    // masked the strip). Hidden with that strip.
    if (!tf || lay.y_axis_opacity <= 0.f) return;
    const SkFont font = axis_font(chart, tf);
    for (const AxisLabel& l : axis_labels) {
        draw_axis_label(canvas, chart, lay, font, l.text.c_str(), l.y);
    }
    if (pane.peak_label && pane.scale_mode == VROOM_PANE_SCALE_BASELINE &&
        label_peak > 0.0) {
        char label[48];
        vroom::format_price(label, sizeof(label), label_peak, chart.price_fmt);
        SkRect tb;
        font.measureText(label, std::strlen(label), SkTextEncoding::kUTF8, &tb);
        // A series' own peak lands at the top of the padded band whatever the
        // fit is, so the label holds its height through a morph — only the
        // number moves. Clamped into the band so a zoomed-in peak doesn't
        // label another pane.
        const float half_text = (tb.fBottom - tb.fTop) * 0.5f;
        const float peak_y = std::clamp(
            pane_bottom -
                static_cast<float>(vroom::layers::band_fraction(pane, label_peak,
                                                                label_peak)) *
                    band_h,
            pane_top + half_text, pane_bottom - half_text);
        draw_axis_label(canvas, chart, lay, font, label, peak_y);
    }
}

}  // namespace vroom::layer_render
