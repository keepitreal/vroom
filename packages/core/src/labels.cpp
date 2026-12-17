#include "labels.h"

#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdocumentation"
#include "include/core/SkCanvas.h"
#include "include/core/SkFont.h"
#include "include/core/SkFontMetrics.h"
#include "include/core/SkFontTypes.h"
#include "include/core/SkPaint.h"
#include "include/core/SkTypeface.h"
#pragma clang diagnostic pop

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <ctime>
#include <utility>
#include <vector>

#include "chart.h"
#include "fonts.h"
#include "loading_wave.h"
#include "percent_scale.h"
#include "price_format.h"
#include "price_line_layout.h"
#include "ticks.h"
#include "viewport.h"

namespace vroom::labels {

namespace {

// Fuzzy equality for price keys: a label like 65.000000001 should still match
// an existing fade entry at 65.0 after a few FP roundtrips.
bool price_matches(double a, double b) {
    const double tol = std::max(std::abs(a), std::abs(b)) * 1e-9 + 1e-9;
    return std::abs(a - b) < tol;
}

// Advance a label's opacity toward its target by `step`. On the first render
// of a chart `chart.last_dt_seconds == 0` (and we'd be stuck at opacity 0
// forever), so we snap to the target then; subsequent frames fade normally.
void advance(float& opacity, float target, float step, float dt) {
    if (dt == 0.f) {
        opacity = target;
    } else if (opacity < target) {
        opacity = std::min(target, opacity + step);
    } else if (opacity > target) {
        opacity = std::max(target, opacity - step);
    }
}

// The dt the fades advance by. Reduced motion reports 0, which `advance` reads
// as "snap to the target", so labels appear and disappear instead of fading.
float frame_dt(const VroomChart& chart) {
    return chart.theme.floats[VROOM_FLOAT_REDUCE_MOTION] > 0.5f
               ? 0.f
               : chart.last_dt_seconds;
}

template <typename Fade>
void advance(Fade& f, float step, float dt) {
    advance(f.opacity, f.target, step, dt);
}

SkFont axis_font(const VroomChart& chart, sk_sp<SkTypeface> tf) {
    SkFont font(std::move(tf), chart.theme.floats[VROOM_FLOAT_AXIS_FONT_SIZE_PX]);
    font.setSubpixel(true);
    font.setEdging(SkFont::Edging::kSubpixelAntiAlias);
    return font;
}

// The x-axis text for a tick at `time_ms` under cadence `tick`.
void format_x_label(char* buf, size_t size, int64_t time_ms,
                    const vroom::TimeTick& tick) {
    const time_t time_s = static_cast<time_t>(time_ms / 1000);
    struct tm tm_buf;
    localtime_r(&time_s, &tm_buf);
    if (tick.unit == vroom::TimeUnit::Year) {
        std::snprintf(buf, size, "%d", tm_buf.tm_year + 1900);
    } else if (tick.unit == vroom::TimeUnit::Month) {
        // Show the year at January so month ticks read across years.
        if (tm_buf.tm_mon == 0) {
            std::snprintf(buf, size, "%d", tm_buf.tm_year + 1900);
        } else {
            std::strftime(buf, size, "%b", &tm_buf);
        }
    } else if (tick.unit == vroom::TimeUnit::Fixed &&
               tick.step_ms >= 24LL * 60 * 60 * 1000) {
        std::snprintf(buf, size, "%02d/%02d",
                      tm_buf.tm_mon + 1, tm_buf.tm_mday);
    } else {
        std::snprintf(buf, size, "%02d:%02d",
                      tm_buf.tm_hour, tm_buf.tm_min);
    }
}

// What the asset is worth, which is what its price precision keys off. The
// newest close rather than the visible range, so panning and zooming don't
// shift the decimals around under the user.
//
// An asset that has crossed orders of magnitude within one series (a token at
// 0.00001 that later trades at 100) reads its recent scale here, so deep
// history would round flat — the tick guard at each label site is what rescues
// it, since the bounds down there are tiny enough to demand more decimals.
double reference_price(const VroomChart& chart) {
    if (!chart.candles.empty()) return chart.candles.back().close;
    return (chart.price_bounds.max + chart.price_bounds.min) * 0.5;
}

// Drives a whole axis off the morph envelope instead of the per-label fades:
// everything in the phase's tick set shares one opacity, and anything outside it
// is dropped outright. At the midpoint the axis is transparent, so swapping the
// set there costs nothing visually.
template <typename Fade>
void apply_envelope(std::vector<Fade>& fades, float opacity) {
    for (auto& f : fades) f.opacity = f.target > 0.f ? opacity : 0.f;
}

void apply_envelope(std::vector<XLabelFade>& fades, float opacity) {
    for (auto& f : fades) {
        f.opacity = f.target > 0.f ? opacity : 0.f;
        f.label_opacity = f.label_target > 0.f ? opacity : 0.f;
    }
}

}  // namespace

IntervalPhase interval_phase(const VroomChart& chart) {
    // A loading reveal brings the whole axis up together, Liveline's grid ramp,
    // rather than each label on a clock that a busy host thread can stretch.
    if (chart.loading_line_revealing) {
        return {true, false, loading_wave::axis_alpha(chart.loading_reveal)};
    }
    if (chart.morph_from.empty() || chart.interval_morph_t >= 1.f) return {};
    // A live update keeps the same interval, so its ticks are still the right
    // ones — they stay put and keep their own per-label fades.
    if (chart.morph_is_stream) return {};
    const float t = chart.interval_morph_t;
    constexpr float kMid = 0.5f;
    if (t < kMid) return {true, true, 1.f - t / kMid};
    return {true, false, (t - kMid) / (1.f - kMid)};
}

// ----- Y-axis ---------------------------------------------------------------

AxisPriceStyle axis_price_style(const VroomChart& chart,
                                const PriceBounds& bounds,
                                float pane_h) {
    AxisPriceStyle style;
    // No usable base (nothing in view, or a non-positive close) leaves base at
    // 0, so the labels fall back to plain prices rather than dividing by it.
    if (chart.percent_scale) style.base = chart.percent_base();
    if (style.base > 0.0) {
        style.interval = vroom::percent_label_interval(bounds, style.base, pane_h);
    } else {
        style.fmt = vroom::with_tick_guard(
            chart.price_fmt, vroom::price_label_interval(bounds, pane_h));
    }
    return style;
}

void format_axis_price(const AxisPriceStyle& style, double price, char* buf,
                       size_t buf_size) {
    if (style.base > 0.0) {
        vroom::format_percent(buf, buf_size,
                              vroom::to_percent(price, style.base),
                              style.interval);
    } else {
        vroom::format_price(buf, buf_size, price, style.fmt);
    }
}

namespace {

// The price a y-axis fade sits at. Under the percent scale the fade is keyed by
// its percent value, so map it back to the price the band is drawn in.
double fade_price(const AxisPriceStyle& style, const YLabelFade& f) {
    return style.base > 0.0 ? vroom::from_percent(f.price, style.base) : f.price;
}

}  // namespace

void update_y_fades(VroomChart& chart,
                    const Layout& lay,
                    const PriceBounds& bounds) {
    if (!(bounds.max > bounds.min)) return;

    const float candle_area_h = vroom::price_pane_bottom(lay);
    constexpr int kMaxLabels = 64;
    std::vector<double> ticks;
    const auto style = axis_price_style(chart, bounds, candle_area_h);
    if (style.base > 0.0) {
        vroom::percent_ticks(bounds, style.base, candle_area_h, kMaxLabels, ticks);
    } else {
        vroom::price_ticks(bounds, candle_area_h, kMaxLabels, ticks,
                           vroom::min_tick_interval(chart.price_fmt));
    }
    if (ticks.empty()) return;

    for (auto& f : chart.y_fades) f.target = 0.f;

    for (const double price : ticks) {
        bool found = false;
        for (auto& f : chart.y_fades) {
            if (price_matches(f.price, price)) {
                f.target = 1.f;
                found = true;
                break;
            }
        }
        if (!found) {
            chart.y_fades.push_back(YLabelFade{price, 0.f, 1.f});
        }
    }

    const auto phase = interval_phase(chart);
    if (phase.active) {
        apply_envelope(chart.y_fades, phase.opacity);
        return;
    }
    const float dt = frame_dt(chart);
    const float step = kFadeRate * dt;
    for (auto& f : chart.y_fades) advance(f, step, dt);
}

void draw_y_gridlines(SkCanvas* canvas,
                      const VroomChart& chart,
                      const Layout& lay,
                      const PriceBounds& bounds,
                      float candle_right,
                      float candle_area_h) {
    SkPaint grid;
    grid.setColor(chart.theme.colors[VROOM_COLOR_GRID]);
    grid.setStrokeWidth(1.f);
    grid.setAntiAlias(true);
    const auto style = axis_price_style(chart, bounds, candle_area_h);
    for (const auto& f : chart.y_fades) {
        if (f.opacity <= 1e-3f) continue;
        const float y = vroom::price_to_y(lay, bounds, fade_price(style, f));
        if (y < 0.f || y > candle_area_h) continue;
        grid.setAlphaf(f.opacity);
        canvas->drawLine(0.f, y, candle_right, y, grid);
    }
}

void draw_y_labels(SkCanvas* canvas,
                   const VroomChart& chart,
                   const Layout& lay,
                   const PriceBounds& bounds) {
    auto tf = vroom::typeface(chart);
    if (!tf) return;
    // The fade state still advances in update_y_fades, so a hidden axis picks up
    // wherever the ticks moved to once it is revealed again.
    if (lay.y_axis_opacity <= 0.f) return;

    const float candle_area_h = vroom::price_pane_bottom(lay);

    SkFont font(tf, chart.theme.floats[VROOM_FLOAT_AXIS_FONT_SIZE_PX]);
    font.setSubpixel(true);
    font.setEdging(SkFont::Edging::kSubpixelAntiAlias);

    SkFontMetrics metrics;
    font.getMetrics(&metrics);
    const float cap_h = metrics.fCapHeight > 0
        ? metrics.fCapHeight
        : -metrics.fAscent * 0.7f;

    SkPaint text_paint;
    text_paint.setColor(chart.theme.colors[VROOM_COLOR_AXIS_TEXT]);
    text_paint.setAntiAlias(true);
    const float text_alpha = text_paint.getAlphaf();

    // Horizontal center of the y-axis container ([width - y_axis_width, width]).
    // Labels (and the price box) center on this so their text shares a column.
    const float axis_center_x = lay.width_px - lay.y_axis_width_px * 0.5f;
    const auto style = axis_price_style(chart, bounds, candle_area_h);

    for (const auto& f : chart.y_fades) {
        if (f.opacity <= 1e-3f) continue;
        const float y = vroom::price_to_y(lay, bounds, fade_price(style, f));

        char buf[48];
        if (style.base > 0.0) {
            vroom::format_percent(buf, sizeof(buf), f.price, style.interval);
        } else {
            vroom::format_price(buf, sizeof(buf), f.price, style.fmt);
        }
        const size_t len = std::strlen(buf);
        const float text_w = font.measureText(
            buf, len, SkTextEncoding::kUTF8);

        const float text_x = axis_center_x - text_w * 0.5f;
        const float baseline_y = y + cap_h * 0.5f;
        if (baseline_y - cap_h < 0.f) continue;
        if (baseline_y > candle_area_h) continue;

        text_paint.setAlphaf(text_alpha * f.opacity * lay.y_axis_opacity);
        canvas->drawString(buf, text_x, baseline_y, font, text_paint);
    }
}

void gc_y_fades(VroomChart& chart) {
    chart.y_fades.erase(
        std::remove_if(chart.y_fades.begin(), chart.y_fades.end(),
                       [](const YLabelFade& f) {
                           return f.opacity <= 0.f && f.target <= 0.f;
                       }),
        chart.y_fades.end());
}

// ----- X-axis ---------------------------------------------------------------

void update_x_fades(VroomChart& chart,
                    const Layout& lay,
                    int64_t start_ms,
                    int64_t end_ms) {
    if (chart.candles.empty()) return;
    if (end_ms <= start_ms) return;

    const float candle_area_w =
        lay.width_px - lay.y_axis_width_px - lay.right_padding_px;
    if (candle_area_w <= 0.f) return;

    const int64_t window_ms = end_ms - start_ms;
    const vroom::TimeTick tick =
        vroom::pick_time_tick(window_ms, candle_area_w);

    for (auto& f : chart.x_fades) {
        f.target = 0.f;
        f.label_target = 0.f;
    }

    auto tf = vroom::typeface(chart);
    const SkFont font = axis_font(chart, tf);

    int64_t t = vroom::first_tick_at_or_after(start_ms, tick);
    constexpr int kMaxLabels = 64;
    int promoted = 0;
    for (; t <= end_ms && promoted < kMaxLabels;
         t = vroom::next_tick(t, tick), ++promoted) {
        // Same placement draw_x_labels uses: the label shows only while its
        // whole text is inside the plot.
        bool fits = true;
        if (tf) {
            char buf[16];
            format_x_label(buf, sizeof(buf), t, tick);
            const float text_w = font.measureText(
                buf, std::strlen(buf), SkTextEncoding::kUTF8);
            const float frac = static_cast<float>(t - start_ms) /
                               static_cast<float>(window_ms);
            const float text_x = frac * candle_area_w - text_w * 0.5f;
            fits = text_x >= 0.f && text_x + text_w <= candle_area_w;
        }
        const float label_target = fits ? 1.f : 0.f;

        bool found = false;
        for (auto& f : chart.x_fades) {
            if (f.time_ms == t) {
                f.target = 1.f;
                f.label_target = label_target;
                found = true;
                break;
            }
        }
        if (!found) {
            chart.x_fades.push_back(XLabelFade{t, 0.f, 1.f, 0.f, label_target});
        }
    }

    const auto phase = interval_phase(chart);
    if (phase.active) {
        apply_envelope(chart.x_fades, phase.opacity);
        return;
    }
    const float dt = frame_dt(chart);
    const float step = kFadeRate * dt;
    for (auto& f : chart.x_fades) {
        advance(f, step, dt);
        advance(f.label_opacity, f.label_target, step, dt);
    }
}

void draw_x_gridlines(SkCanvas* canvas,
                      const VroomChart& chart,
                      int64_t start_ms,
                      int64_t end_ms,
                      float candle_area_w,
                      float candle_area_h) {
    if (end_ms <= start_ms) return;
    const int64_t window_ms = end_ms - start_ms;
    if (window_ms <= 0 || candle_area_w <= 0.f) return;

    SkPaint grid;
    grid.setColor(chart.theme.colors[VROOM_COLOR_GRID]);
    grid.setStrokeWidth(1.f);
    grid.setAntiAlias(true);
    for (const auto& f : chart.x_fades) {
        if (f.opacity <= 1e-3f) continue;
        const float frac = static_cast<float>(f.time_ms - start_ms) /
                           static_cast<float>(window_ms);
        const float x = frac * candle_area_w;
        if (x < 0.f || x > candle_area_w) continue;
        grid.setAlphaf(f.opacity);
        canvas->drawLine(x, 0.f, x, candle_area_h, grid);
    }
}

void draw_x_labels(SkCanvas* canvas,
                   const VroomChart& chart,
                   const Layout& lay,
                   int64_t start_ms,
                   int64_t end_ms) {
    auto tf = vroom::typeface(chart);
    if (!tf || chart.candles.empty()) return;
    if (end_ms <= start_ms) return;
    // See draw_y_labels: update_x_fades keeps running while the strip is hidden.
    if (lay.x_axis_opacity <= 0.f) return;

    // X-axis labels live in the bottom strip, which stays anchored regardless
    // of any indicator pane above it.
    const float candle_area_h = vroom::x_axis_top(lay);
    const float candle_area_w =
        lay.width_px - lay.y_axis_width_px - lay.right_padding_px;
    if (candle_area_w <= 0.f) return;

    const int64_t window_ms = end_ms - start_ms;
    // Recompute the cadence here just to decide label formatting.
    const vroom::TimeTick tick =
        vroom::pick_time_tick(window_ms, candle_area_w);

    const SkFont font = axis_font(chart, tf);

    SkFontMetrics metrics;
    font.getMetrics(&metrics);
    const float cap_h = metrics.fCapHeight > 0
        ? metrics.fCapHeight
        : -metrics.fAscent * 0.7f;

    SkPaint text_paint;
    text_paint.setColor(chart.theme.colors[VROOM_COLOR_AXIS_TEXT]);
    text_paint.setAntiAlias(true);
    const float text_alpha = text_paint.getAlphaf();

    // A label fading out keeps sliding with the pan, so it can poke past the
    // plot edge before it is gone; the clip keeps it out of the y-axis column.
    canvas->save();
    canvas->clipRect(SkRect::MakeLTRB(0.f, candle_area_h, candle_area_w,
                                      candle_area_h + lay.x_axis_height_px));

    const float baseline_y =
        candle_area_h + (lay.x_axis_height_px + cap_h) * 0.5f;
    for (const auto& f : chart.x_fades) {
        if (f.label_opacity <= 1e-3f) continue;
        const float frac = static_cast<float>(f.time_ms - start_ms) /
                           static_cast<float>(window_ms);
        const float x_center = frac * candle_area_w;

        char buf[16];
        format_x_label(buf, sizeof(buf), f.time_ms, tick);
        const size_t len = std::strlen(buf);
        const float text_w = font.measureText(
            buf, len, SkTextEncoding::kUTF8);
        const float text_x = x_center - text_w * 0.5f;

        text_paint.setAlphaf(text_alpha * f.label_opacity * lay.x_axis_opacity);
        canvas->drawString(buf, text_x, baseline_y, font, text_paint);
    }
    canvas->restore();
}

void gc_x_fades(VroomChart& chart) {
    chart.x_fades.erase(
        std::remove_if(chart.x_fades.begin(), chart.x_fades.end(),
                       [](const XLabelFade& f) {
                           return f.opacity <= 0.f && f.target <= 0.f &&
                                  f.label_opacity <= 0.f;
                       }),
        chart.x_fades.end());
}

// ----- Axis-width sizing ----------------------------------------------------

namespace {

// The scale the y labels will actually draw against: the pre-switch scale while
// an interval morph is still showing the old ticks, otherwise the manual scale
// or the on-screen auto-fit (eased, under autoscaleY). False when there is
// nothing to lay out.
bool label_scale(const VroomChart& chart, vroom::PriceBounds* out) {
    if (interval_phase(chart).outgoing) {
        *out = chart.morph_from_bounds;
        return out->max > out->min;
    }
    if (chart.price_bounds_manual) {
        *out = chart.price_bounds;
        return out->max > out->min;
    }
    if (chart.candles.empty()) return false;
    const auto idx = chart.fit_range();
    if (idx.end <= idx.start) return false;
    *out = chart.screen_price_bounds();
    return out->max > out->min;
}

float measure_price(const SkFont& font, double price, const AxisPriceStyle& style) {
    char buf[48];
    format_axis_price(style, price, buf, sizeof(buf));
    return font.measureText(buf, std::strlen(buf), SkTextEncoding::kUTF8);
}

}  // namespace

BadgeTextMetrics badge_text_metrics(const SkFont& font) {
    SkRect digit;
    font.measureText("0", 1, SkTextEncoding::kUTF8, &digit);
    // Glyph bounds are rounded out to whole units at the font's own size, before
    // the canvas scale, and padded for antialiasing. At 11px that is top -9 and
    // bottom 2 for an outline spanning about -8 to 0.3, which centers the digits
    // a third of a point high. The pill keeps that height, but the digits center
    // on the outline measured at a size where the rounding is negligible.
    constexpr float kOutlineSize = 256.f;
    SkFont outline_font = font;
    outline_font.setSize(kOutlineSize);
    SkRect outline;
    outline_font.measureText("0", 1, SkTextEncoding::kUTF8, &outline);
    const float scale = font.getSize() / kOutlineSize;
    return {digit.height(), -(outline.fTop + outline.fBottom) * 0.5f * scale};
}

static_assert(kAxisBadgePadH == vroom::price_lines::kPadH,
              "the y-axis strip budgets the badge pad the pills actually draw");

void recompute_axis_width(VroomChart& chart) {
    // Precision first, and unconditionally: the label sites read it whether or
    // not a typeface has loaded, and it's what the measurement below sizes for.
    chart.price_fmt = vroom::price_format_for(
        reference_price(chart), chart.theme.floats[VROOM_FLOAT_PRICE_DECIMALS]);

    auto tf = vroom::typeface(chart);
    if (!tf) {
        chart.axis_width_px = 0.f;
        return;
    }

    vroom::PriceBounds bounds{};
    const bool have_scale = label_scale(chart, &bounds);
    if (!have_scale) {
        // Still size for a badge that draws without a scale (the latest close,
        // or a price line parked on an empty chart).
        if (!chart.candles.empty()) {
            const double p = chart.candles.back().close;
            bounds = {p, p};
        } else if (!chart.price_lines.empty()) {
            const double p = chart.price_lines.front().price;
            bounds = {p, p};
        } else {
            chart.axis_width_px = 0.f;
            return;
        }
    }

    const auto lay = chart.layout();
    // Same guard the label sites apply, against the bounds this is sizing for,
    // so a zoom deep enough to add decimals widens the strip to hold them.
    const auto fmt = axis_price_style(chart, bounds, vroom::price_pane_bottom(lay));

    const float axis_px = chart.theme.floats[VROOM_FLOAT_AXIS_FONT_SIZE_PX];
    const float badge_px = vroom::badge_font_px(chart.theme);
    const float requested = chart.price_line_style.font_size_px > 0.f
                                ? chart.price_line_style.font_size_px
                                : badge_px;
    SkFont axis_font(tf, axis_px);
    const auto badge_tf = chart.badge_typeface ? chart.badge_typeface : tf;
    SkFont badge_font(badge_tf, badge_px);
    SkFont line_font(badge_tf, vroom::price_lines::clamp_label_font_px(requested));

    // Tick text and the crosshair / current-price badges share the column, so
    // budget the wider of the two at the badge pad.
    float axis_w = 0.f;
    float line_w = 0.f;
    const auto consider = [&](double price) {
        if (!std::isfinite(price)) return;
        axis_w = std::max({axis_w, measure_price(axis_font, price, fmt),
                           measure_price(badge_font, price, fmt)});
        line_w = std::max(line_w, measure_price(line_font, price, fmt));
    };

    consider(bounds.min);
    consider(bounds.max);
    if (!chart.candles.empty()) consider(chart.candles.back().close);
    for (const auto& pl : chart.price_lines) consider(pl.price);
    if (chart.dragged_price_line >= 0) consider(chart.dragged_price_line_price);

    // A nice tick can be wider than either endpoint ("100,000.00" above a
    // 99,950 high). Same walk update_y_fades uses, capped the same way.
    constexpr int kMaxLabels = 64;
    std::vector<double> ticks;
    if (fmt.base > 0.0) {
        vroom::percent_ticks(bounds, fmt.base, vroom::price_pane_bottom(lay),
                             kMaxLabels, ticks);
        // consider() takes a price; these are percent values.
        for (const double pct : ticks) consider(vroom::from_percent(pct, fmt.base));
    } else {
        vroom::price_ticks(bounds, vroom::price_pane_bottom(lay), kMaxLabels, ticks,
                           vroom::min_tick_interval(chart.price_fmt));
        for (const double price : ticks) consider(price);
    }

    chart.axis_width_px = axis_strip_width(axis_content_width(axis_w, line_w));
}

}  // namespace vroom::labels
