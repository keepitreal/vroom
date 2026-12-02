#include "crosshair.h"

#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdocumentation"
#include "include/core/SkCanvas.h"
#include "include/core/SkColor.h"
#include "include/core/SkFont.h"
#include "include/core/SkFontTypes.h"
#include "include/core/SkPaint.h"
#include "include/core/SkRRect.h"
#include "include/core/SkRect.h"
#include "include/core/SkTypeface.h"
#include "include/effects/SkDashPathEffect.h"
#pragma clang diagnostic pop

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <ctime>

#include "chart.h"
#include "fonts.h"
#include "labels.h"
#include "price_format.h"
#include "theme.h"
#include "viewport.h"

namespace vroom::crosshair {

namespace {
constexpr float kRingRadius = 3.5f;  // hollow dot at the intersection
constexpr float kPadV = 4.f;     // badge padding above/below the text
constexpr float kPadH = 8.f;     // badge padding left/right of the text
constexpr float kCorner = 6.f;   // rounded-badge corner radius
static_assert(kPadH == vroom::labels::kAxisBadgePadH,
              "the stroke ends on the pad this badge actually draws");
// The simple crosshair's time badge: a capsule around its text on a line 4/3
// the text size (20px for the default 15px).
constexpr float kSimplePadH = 10.f;

// Draws a filled rounded-rect badge with `text` centered on (`cx`, `cy`).
// Matches the current-price indicator's geometry (glyph-bounds centering so the
// digits sit on the center regardless of the font's cap-height metric). A
// `box_h` of 0 fits the box to the glyphs.
void draw_badge(SkCanvas* canvas,
                const SkFont& font,
                const char* text,
                float cx,
                float cy,
                SkColor fill,
                SkColor text_color,
                float opacity,
                float pad_h = kPadH,
                float box_h = 0.f,
                float radius = kCorner) {
    if (opacity <= 0.f) return;
    const size_t len = std::strlen(text);
    SkRect tb;
    const float text_w = font.measureText(text, len, SkTextEncoding::kUTF8, &tb);
    const float box_w = text_w + 2.f * pad_h;
    if (box_h <= 0.f) box_h = tb.height() + 2.f * kPadV;
    const SkRect rect = SkRect::MakeXYWH(cx - box_w * 0.5f, cy - box_h * 0.5f,
                                         box_w, box_h);

    SkPaint box;
    box.setAntiAlias(true);
    box.setColor(fill);
    box.setAlphaf(box.getAlphaf() * opacity);
    canvas->drawRRect(SkRRect::MakeRectXY(rect, radius, radius), box);

    SkPaint text_paint;
    text_paint.setAntiAlias(true);
    text_paint.setColor(text_color);
    text_paint.setAlphaf(text_paint.getAlphaf() * opacity);
    canvas->drawString(text, cx - text_w * 0.5f,
                       cy - (tb.fTop + tb.fBottom) * 0.5f, font, text_paint);
}

SkColor badge_fill(const VroomChart& chart) {
    const uint32_t c = chart.crosshair_style.badge_color;
    return c != 0 ? static_cast<SkColor>(c)
                  : chart.theme.colors[VROOM_COLOR_CROSSHAIR_TARGET];
}

SkColor badge_text(const VroomChart& chart) {
    return static_cast<SkColor>(vroom::badge_text_color(
        chart.theme, chart.crosshair_style.badge_text));
}

// Stroke for every crosshair line. Dash and dot spacing scale with the width.
SkPaint line_paint(const VroomCrosshairStyle& style, SkColor color) {
    const float w = style.line_width_px;
    SkPaint p;
    p.setAntiAlias(true);
    p.setColor(color);
    p.setStyle(SkPaint::kStroke_Style);
    p.setStrokeWidth(w);
    if (style.line_style == VROOM_CROSSHAIR_LINE_DASHED) {
        const SkScalar dash[2] = {2.f * w, 2.f * w};
        p.setPathEffect(SkDashPathEffect::Make(dash, 0.f));
    } else if (style.line_style == VROOM_CROSSHAIR_LINE_DOTTED) {
        const SkScalar dot[2] = {0.f, 2.5f * w};
        p.setStrokeCap(SkPaint::kRound_Cap);
        p.setPathEffect(SkDashPathEffect::Make(dot, 0.f));
    }
    return p;
}

bool axis_font(const VroomChart& chart, SkFont* out) {
    auto tf = chart.badge_typeface ? chart.badge_typeface : vroom::typeface(chart);
    if (!tf) return false;
    *out = SkFont(tf, vroom::badge_font_px(chart.theme));
    out->setSubpixel(true);
    out->setEdging(SkFont::Edging::kSubpixelAntiAlias);
    return true;
}

// Without the axis font the plus-only pill still needs a size.
constexpr float kFallbackGlyph = 10.f;

// The crosshair's price badge at the horizontal line — the plain badge, or the
// merged plus-and-price pill when the plus button is on. One measurement feeds
// both the draw and the hit test, so the two can't drift apart.
struct PriceBadge {
    bool shown = false;      // false: no badge and no button
    char text[48] = {};      // empty when only the plus draws (hidden y-axis)
    float text_x = 0.f;      // baseline origin
    float text_y = 0.f;
    float glyph = 0.f;       // plus side; 0 when the button is off
    float opacity = 1.f;
    crosshair_button::Rect rect{};
};

// `text` replaces the price (an indicator pane's value); it also drops the
// plus, which only belongs to the price pane. An empty `text` draws nothing.
PriceBadge measure_price_badge(const VroomChart& chart,
                               const Layout& lay,
                               const PriceBounds& bounds,
                               float cy,
                               float candle_right,
                               const SkFont* font,
                               const char* text = nullptr) {
    PriceBadge b;
    if (text && text[0] == '\0') return b;
    const bool button = !text && chart.crosshair_button_style.enabled != 0 &&
                        chart.crosshair_style.mode == VROOM_CROSSHAIR_ADVANCED;
    const bool axis =
        font && lay.y_axis_width_px > 0.f && lay.y_axis_opacity > 0.f;
    if (!axis && !button) return b;

    // The plus matches the digits' height, so it reads at the price's size.
    float glyph = kFallbackGlyph;
    if (font) {
        SkRect digit;
        font->measureText("0", 1, SkTextEncoding::kUTF8, &digit);
        glyph = digit.height();
    }

    float text_left = candle_right - kPadH;
    float text_right = text_left;
    float box_h = glyph + 2.f * kPadV;
    if (axis) {
        if (text) {
            std::snprintf(b.text, sizeof(b.text), "%s", text);
        } else {
            const double price = vroom::y_to_price(lay, bounds, cy);
            const vroom::PriceFormat fmt = vroom::with_tick_guard(
                chart.price_fmt,
                vroom::price_label_interval(bounds, vroom::price_pane_bottom(lay)));
            vroom::format_price(b.text, sizeof(b.text), price, fmt);
        }
        const float text_w = font->measureText(b.text, std::strlen(b.text),
                                               SkTextEncoding::kUTF8);
        const auto metrics = vroom::labels::badge_text_metrics(*font);
        text_left = vroom::labels::axis_badge_left(
                        lay.width_px, lay.y_axis_width_px, text_w) +
                    kPadH;
        text_right = text_left + text_w;
        box_h = metrics.height + 2.f * kPadV;
        b.text_x = text_left;
        b.text_y = cy + metrics.baseline_dy;
        b.opacity = lay.y_axis_opacity;
    }

    b.shown = true;
    b.glyph = button ? glyph : 0.f;
    const float gap = button && axis ? crosshair_button::kPlusGap : 0.f;
    b.rect = crosshair_button::pill_rect(text_left, text_right, cy, box_h,
                                         b.glyph, kPadH, gap);
    return b;
}

SkColor brighten(SkColor c, float k) {
    auto ch = [k](U8CPU v) {
        return static_cast<U8CPU>(std::clamp(v * k, 0.f, 255.f));
    };
    return SkColorSetARGB(SkColorGetA(c), ch(SkColorGetR(c)),
                          ch(SkColorGetG(c)), ch(SkColorGetB(c)));
}

void draw_price_badge(SkCanvas* canvas,
                      const VroomChart& chart,
                      const SkFont* font,
                      const PriceBadge& b) {
    if (!b.shown || b.opacity <= 0.f) return;
    const VroomCrosshairButtonStyle& s = chart.crosshair_button_style;
    const SkColor text_color = badge_text(chart);
    SkColor fill = badge_fill(chart);
    const SkRect rect =
        SkRect::MakeLTRB(b.rect.left, b.rect.top, b.rect.right, b.rect.bottom);
    float radius = kCorner;
    if (b.glyph > 0.f) {
        if (chart.crosshair_button_hovered || chart.crosshair_pinned) {
            fill = brighten(fill, s.hover_boost);
        }
        radius = crosshair_button::corner_radius(s, rect.height());
    }

    SkPaint box;
    box.setAntiAlias(true);
    box.setColor(fill);
    box.setAlphaf(box.getAlphaf() * b.opacity);
    canvas->drawRRect(SkRRect::MakeRectXY(rect, radius, radius), box);

    if (b.glyph > 0.f) {
        const float px = crosshair_button::plus_center_x(b.rect, b.glyph, kPadH);
        const float py = rect.centerY();
        const float arm = b.glyph * 0.5f;
        SkPaint plus;
        plus.setAntiAlias(true);
        plus.setStyle(SkPaint::kStroke_Style);
        plus.setStrokeWidth(std::clamp(b.glyph * 0.18f, 1.5f, 3.f));
        plus.setStrokeCap(SkPaint::kRound_Cap);
        plus.setColor(text_color);
        plus.setAlphaf(plus.getAlphaf() * b.opacity);
        canvas->drawLine(px - arm, py, px + arm, py, plus);
        canvas->drawLine(px, py - arm, px, py + arm, plus);
    }

    if (font && b.text[0] != '\0') {
        SkPaint text_paint;
        text_paint.setAntiAlias(true);
        text_paint.setColor(text_color);
        text_paint.setAlphaf(text_paint.getAlphaf() * b.opacity);
        canvas->drawString(b.text, b.text_x, b.text_y, *font, text_paint);
    }
}

// A pane uses its own decimals when it sets them, else the price axis's
// precision. Empty when there's no value.
void format_readout(const VroomChart& chart, const IndicatorReadout& r,
                    char* buf, size_t len) {
    buf[0] = '\0';
    if (!std::isfinite(r.value)) return;
    const int decimals = chart.panes[static_cast<size_t>(r.index)].decimals;
    if (decimals >= 0) {
        std::snprintf(buf, len, "%.*f", decimals, r.value);
    } else {
        vroom::format_price(buf, len, r.value, chart.price_fmt);
    }
}

void format_badge_time(const VroomChart& chart, int64_t time_ms, char* buf,
                       size_t len) {
    vroom::crosshair_style::format_time(time_ms, chart.crosshair_style.time_format,
                                        chart.crosshair_style.hour12 != 0, buf, len);
}

// Simple mode: an optional dim over everything right of the line, then the line
// from under a time badge down to `vline_bottom`, the badge's top placed at
// `simple_height` of the chart's height.
void draw_simple(SkCanvas* canvas, const VroomChart& chart, const Layout& lay,
                 float candle_right, float vline_bottom, float snap_x,
                 int64_t snap_time_ms) {
    const VroomCrosshairStyle& style = chart.crosshair_style;
    const auto& colors = chart.theme.colors;
    const float cx = std::clamp(snap_x, 0.f, candle_right);

    if (style.dim_ahead && style.dim_opacity < 1.f && cx < candle_right) {
        SkPaint dim;
        dim.setColor(colors[VROOM_COLOR_BACKGROUND]);
        dim.setAlphaf(1.f - style.dim_opacity);
        canvas->drawRect(
            SkRect::MakeLTRB(cx, 0.f, vroom::plot_right(lay), vline_bottom), dim);
    }

    SkFont font;
    const bool tf = axis_font(chart, &font);
    char buf[32] = {};
    float badge_h = 0.f;
    if (tf) {
        const float px =
            chart.theme.floats[VROOM_FLOAT_SIMPLE_CROSSHAIR_BADGE_FONT_SIZE_PX];
        if (px > 0.f) font.setSize(px);
        format_badge_time(chart, snap_time_ms, buf, sizeof(buf));
        badge_h = font.getSize() * 4.f / 3.f + 2.f * kPadV;
    }
    const auto g = vroom::crosshair_style::simple_geometry(
        lay.height_px, vline_bottom, badge_h, style.simple_height);

    if (vline_bottom > g.line_top) {
        canvas->drawLine(cx, g.line_top, cx, vline_bottom,
                         line_paint(style, colors[VROOM_COLOR_CROSSHAIR]));
    }
    if (!tf) return;

    const float text_w = font.measureText(buf, std::strlen(buf), SkTextEncoding::kUTF8);
    const float half_w = (text_w + 2.f * kSimplePadH) * 0.5f;
    // Flush with either edge of the plot. plot_right, not candle_right: a hidden
    // y-axis hands its gutter back, and the badge can follow the line into it.
    const float right = vroom::plot_right(lay);
    const float badge_cx = std::clamp(cx, half_w, std::max(half_w, right - half_w));
    draw_badge(canvas, font, buf, badge_cx, g.badge_top + badge_h * 0.5f,
               badge_fill(chart), badge_text(chart), 1.f, kSimplePadH, badge_h,
               badge_h * 0.5f);
}
}  // namespace

float line_y(const VroomChart& chart,
             const Layout& lay,
             const PriceBounds& bounds,
             float candle_area_h) {
    const float y = chart.crosshair_pinned
                        ? vroom::price_to_y(lay, bounds, chart.crosshair_pin_price)
                        : chart.crosshair_y_px;
    return std::clamp(y, 0.f, std::max(0.f, candle_area_h));
}

bool button_rect(const VroomChart& chart,
                 const Layout& lay,
                 const PriceBounds& bounds,
                 float candle_right,
                 float candle_area_h,
                 crosshair_button::Rect* out,
                 double* price) {
    if (!chart.crosshair_active || !chart.crosshair_button_style.enabled ||
        chart.crosshair_style.mode != VROOM_CROSSHAIR_ADVANCED ||
        candle_right <= 0.f || candle_area_h <= 0.f) {
        return false;
    }
    // Over an indicator pane the badge reads that pane, and there's no button.
    if (!chart.crosshair_pinned &&
        chart.pane_rect_at(lay, chart.crosshair_y_px, nullptr, nullptr)) {
        return false;
    }
    const float cy = line_y(chart, lay, bounds, candle_area_h);
    SkFont font;
    const bool has_font = axis_font(chart, &font);
    const PriceBadge b = measure_price_badge(chart, lay, bounds, cy, candle_right,
                                             has_font ? &font : nullptr);
    if (out) *out = b.rect;
    if (price) *price = vroom::y_to_price(lay, bounds, cy);
    return true;
}

void draw(SkCanvas* canvas,
          const VroomChart& chart,
          const Layout& lay,
          const PriceBounds& bounds,
          float candle_right,
          float candle_area_h,
          float vline_bottom,
          float snap_x,
          int64_t snap_time_ms,
          const IndicatorReadout& readout) {
    if (!canvas || candle_right <= 0.f || candle_area_h <= 0.f) return;
    if (chart.crosshair_simple()) {
        draw_simple(canvas, chart, lay, candle_right, vline_bottom, snap_x,
                    snap_time_ms);
        return;
    }

    // Vertical line + ring snap to the nearest candle's center x; the horizontal
    // line and the ring's y follow the (lifted) touch y — into an indicator
    // pane when the pointer is over one, otherwise clamped to the price pane so
    // nothing bleeds into the axis strips.
    const float cx = std::clamp(snap_x, 0.f, candle_right);
    const float cy = readout.active ? chart.crosshair_y_px
                                    : line_y(chart, lay, bounds, candle_area_h);
    char readout_buf[48];
    if (readout.active) format_readout(chart, readout, readout_buf, sizeof(readout_buf));

    const SkColor color = chart.theme.colors[VROOM_COLOR_CROSSHAIR];

    // The horizontal dash meets the price badge (merged with the plus button
    // when it's on). Measure that badge first so the stroke and the pill share
    // one left edge; the vertical line still stops at the plot edge.
    SkFont font;
    const bool tf = axis_font(chart, &font);
    const PriceBadge price_badge =
        measure_price_badge(chart, lay, bounds, cy, candle_right,
                            tf ? &font : nullptr,
                            readout.active ? readout_buf : nullptr);
    const float h_right = price_badge.shown ? price_badge.rect.left : candle_right;

    // Perpendicular lines. The vertical line runs the full height of the
    // candle + indicator region (down to vline_bottom) so it stays visible over
    // any below-chart panes.
    const SkPaint line = line_paint(chart.crosshair_style, color);
    canvas->drawLine(cx, 0.f, cx, vline_bottom, line);
    canvas->drawLine(0.f, cy, h_right, cy, line);

    // Punch the dashes out from under the ring so its center reads as hollow.
    SkPaint hole;
    hole.setAntiAlias(true);
    hole.setColor(chart.theme.colors[VROOM_COLOR_BACKGROUND]);
    canvas->drawCircle(cx, cy, kRingRadius, hole);

    SkPaint ring;
    ring.setAntiAlias(true);
    ring.setColor(chart.theme.colors[VROOM_COLOR_CROSSHAIR_TARGET]);
    ring.setStyle(SkPaint::kStroke_Style);
    ring.setStrokeWidth(2.f);  // thicker border so the dot reads clearly
    canvas->drawCircle(cx, cy, kRingRadius, ring);

    // Axis badges sit on top of the axis labels and the current-price indicator
    // since the crosshair is the last draw step. Text needs the axis typeface;
    // without it only a plus-only pill (when the button is on) draws.
    if (!tf) {
        draw_price_badge(canvas, chart, nullptr, price_badge);
        return;
    }

    const SkColor fill = badge_fill(chart);
    const SkColor text_color = badge_text(chart);

    // Date/time badge over the x-axis strip, centered on the vertical line and
    // vertically aligned with the time labels (centered in the strip).
    if (lay.x_axis_height_px > 0.f) {
        char buf[32];
        format_badge_time(chart, snap_time_ms, buf, sizeof(buf));

        const float strip_center_y = vline_bottom + lay.x_axis_height_px * 0.5f;
        // Keep the badge within plot_right, the y-axis strip's mask edge, so it
        // never slides under the price column but has the full width once the
        // axis is hidden.
        const size_t len = std::strlen(buf);
        const float text_w = font.measureText(buf, len, SkTextEncoding::kUTF8);
        const float half_w = (text_w + 2.f * kPadH) * 0.5f;
        const float right = vroom::plot_right(lay);
        const float badge_cx =
            std::clamp(cx, half_w, std::max(half_w, right - half_w));
        draw_badge(canvas, font, buf, badge_cx, strip_center_y, fill,
                   text_color, lay.x_axis_opacity);
    }

    // Price badge over the y-axis strip, centered on the horizontal line with
    // its text in the y-axis labels' column. It was measured against the same
    // string the stroke was.
    draw_price_badge(canvas, chart, &font, price_badge);
}

}  // namespace vroom::crosshair
