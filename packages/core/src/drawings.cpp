#include "drawings.h"

#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdocumentation"
#include "include/core/SkCanvas.h"
#include "include/core/SkColor.h"
#include "include/core/SkPaint.h"
#include "include/core/SkPath.h"
#include "include/core/SkPathBuilder.h"
#include "include/core/SkPoint.h"
#include "include/core/SkRect.h"
#pragma clang diagnostic pop

#include <algorithm>
#include <array>
#include <cmath>

#include "chart.h"

namespace vroom::drawings {

namespace {
// Node-dot styling (fixed for v1, not themed): a 4px black dot with a 2px blue
// ring around it. kNodeFillRadius is the black core; the blue stroke is centered
// at kNodeRingRadius so it sits just outside the core.
constexpr SkColor kNodeFill = 0xff000000;       // black core
constexpr SkColor kNodeBorder = 0xff2962ff;     // blue ring
constexpr float   kNodeFillRadius = 2.f;        // 4px diameter
constexpr float   kNodeBorderWidth = 2.f;
constexpr float   kNodeRingRadius = 3.f;        // ring centered outside the core

// Maps a data-space point to pixels in the price pane.
SkPoint to_px(const VroomChart& chart, const Layout& lay, const PriceBounds& bounds,
              int64_t window_ms, const VroomDrawPoint& p) {
    const float x = vroom::x_at_time(lay, chart.visible_start_ms, window_ms, p.time_ms);
    const float y = vroom::price_to_y(lay, bounds, p.price);
    return SkPoint{x, y};
}

// The four corners of the box with opposite corners `a` and `b`, in the fixed
// order used by hit-test `part` indices: a, (b.x,a.y), b, (a.x,b.y). Corner k's
// diagonal is corner (k+2)%4.
std::array<SkPoint, 4> box_corners(SkPoint a, SkPoint b) {
    return {SkPoint{a.fX, a.fY}, SkPoint{b.fX, a.fY}, SkPoint{b.fX, b.fY},
            SkPoint{a.fX, b.fY}};
}

// The normalized (L,T,R,B) rectangle spanning opposite corners `a` and `b`.
SkRect box_rect(SkPoint a, SkPoint b) {
    return SkRect::MakeLTRB(std::min(a.fX, b.fX), std::min(a.fY, b.fY),
                            std::max(a.fX, b.fX), std::max(a.fY, b.fY));
}

// Strokes the box outline and paints its interior, spanning opposite corners
// `a` and `b`. `fill_color` is used as given; alpha 0 means the caller didn't
// set one, and the interior falls back to a faint tint of the border (~10% of
// its alpha) — a solid default would hide the candles the box was drawn around.
void draw_box(SkCanvas* canvas, SkPoint a, SkPoint b, SkColor color, float width,
              SkColor fill_color) {
    const SkRect r = box_rect(a, b);

    SkPaint fill;
    fill.setAntiAlias(true);
    fill.setStyle(SkPaint::kFill_Style);
    if (SkColorGetA(fill_color) != 0) {
        fill.setColor(fill_color);
    } else {
        const U8CPU fill_alpha = static_cast<U8CPU>(SkColorGetA(color) * 0.1f);
        fill.setColor(SkColorSetA(color, fill_alpha));
    }
    canvas->drawRect(r, fill);

    SkPaint border;
    border.setAntiAlias(true);
    border.setColor(color);
    border.setStyle(SkPaint::kStroke_Style);
    border.setStrokeWidth(width > 0.f ? width : 2.f);
    canvas->drawRect(r, border);
}

// Strokes a freehand path through `pts` (data space). The polyline is smoothed
// with quadratic curves through segment midpoints — each captured point becomes
// a control point, so the stroke reads as one organic curve instead of a chain
// of visible corners. Round caps/joins give it a pen-like feel.
void draw_path(SkCanvas* canvas, const VroomChart& chart, const Layout& lay,
               const PriceBounds& bounds, int64_t window_ms,
               const std::vector<VroomDrawPoint>& pts, SkColor color,
               float width) {
    if (pts.empty()) return;
    const float w = width > 0.f ? width : 2.f;

    SkPaint paint;
    paint.setAntiAlias(true);
    paint.setColor(color);

    // A stroke that's still a single sample renders as a dot, so pressing down
    // gives immediate feedback before the pointer moves.
    if (pts.size() == 1) {
        const SkPoint p = to_px(chart, lay, bounds, window_ms, pts[0]);
        paint.setStyle(SkPaint::kFill_Style);
        canvas->drawCircle(p.fX, p.fY, w * 0.5f, paint);
        return;
    }

    SkPathBuilder builder;
    builder.moveTo(to_px(chart, lay, bounds, window_ms, pts[0]));
    // Curve through every interior point, ending each quad at the midpoint of
    // the next segment; finish with a straight run to the final sample.
    for (size_t i = 1; i + 1 < pts.size(); ++i) {
        const SkPoint cur = to_px(chart, lay, bounds, window_ms, pts[i]);
        const SkPoint next = to_px(chart, lay, bounds, window_ms, pts[i + 1]);
        builder.quadTo(cur, SkPoint{(cur.fX + next.fX) * 0.5f,
                                    (cur.fY + next.fY) * 0.5f});
    }
    builder.lineTo(to_px(chart, lay, bounds, window_ms, pts.back()));

    paint.setStyle(SkPaint::kStroke_Style);
    paint.setStrokeWidth(w);
    paint.setStrokeCap(SkPaint::kRound_Cap);
    paint.setStrokeJoin(SkPaint::kRound_Join);
    canvas->drawPath(builder.detach(), paint);
}

// Strokes straight segments through `pts` (already in pixels). Unlike a pencil
// stroke a path's vertices were each placed deliberately, so the corners are the
// point — no smoothing. Round joins/caps keep the corners from spiking at the
// sharp angles a wave count tends to produce.
void draw_polyline(SkCanvas* canvas, const std::vector<SkPoint>& pts,
                   SkColor color, float width) {
    if (pts.size() < 2) return;
    SkPathBuilder builder;
    builder.moveTo(pts[0]);
    for (size_t i = 1; i < pts.size(); ++i) builder.lineTo(pts[i]);

    SkPaint paint;
    paint.setAntiAlias(true);
    paint.setColor(color);
    paint.setStyle(SkPaint::kStroke_Style);
    paint.setStrokeWidth(width > 0.f ? width : 2.f);
    paint.setStrokeCap(SkPaint::kRound_Cap);
    paint.setStrokeJoin(SkPaint::kRound_Join);
    canvas->drawPath(builder.detach(), paint);
}

// Apex-to-base length of the arrowhead. Scales with the stroke so a thicker
// path gets a proportionally bigger head.
float arrow_head_len(float width) {
    return 5.f + 2.5f * (width > 0.f ? width : 2.f);
}

// Fills a small triangular arrowhead with its apex at `tip`, pointing away from
// `from`. Skipped when the segment is too short to seat one (otherwise the head
// would swallow the whole segment and flip direction on tiny jitters).
void draw_arrow_head(SkCanvas* canvas, SkPoint tip, SkPoint from, SkColor color,
                     float width) {
    const float len = arrow_head_len(width);
    const float half = len * 0.45f;  // base half-width
    const float dx = tip.fX - from.fX;
    const float dy = tip.fY - from.fY;
    const float dist = std::sqrt(dx * dx + dy * dy);
    if (dist < len) return;

    const float ux = dx / dist;  // unit vector pointing at the tip
    const float uy = dy / dist;
    const SkPoint base{tip.fX - ux * len, tip.fY - uy * len};

    SkPathBuilder head;
    head.moveTo(tip);
    head.lineTo(base.fX - uy * half, base.fY + ux * half);  // base, one side
    head.lineTo(base.fX + uy * half, base.fY - ux * half);  // base, the other
    head.close();

    SkPaint paint;
    paint.setAntiAlias(true);
    paint.setColor(color);
    paint.setStyle(SkPaint::kFill_Style);
    canvas->drawPath(head.detach(), paint);
}

// Projects every point of a path/stroke to pixels in one pass, so the render and
// arrowhead code can index them without re-projecting.
std::vector<SkPoint> project_all(const VroomChart& chart, const Layout& lay,
                                 const PriceBounds& bounds, int64_t window_ms,
                                 const std::vector<VroomDrawPoint>& pts) {
    std::vector<SkPoint> out;
    out.reserve(pts.size());
    for (const auto& p : pts) out.push_back(to_px(chart, lay, bounds, window_ms, p));
    return out;
}

// Draws a whole arrow-tipped path from its already-projected points: the
// segments, then the head on the last one.
void draw_arrow_path(SkCanvas* canvas, const std::vector<SkPoint>& pts,
                     SkColor color, float width) {
    if (pts.size() < 2) return;
    const SkPoint tip = pts.back();
    const SkPoint prev = pts[pts.size() - 2];
    const float len = arrow_head_len(width);
    const float dx = tip.fX - prev.fX;
    const float dy = tip.fY - prev.fY;
    const float dist = std::sqrt(dx * dx + dy * dy);
    if (dist < len) {  // no room for a head — just the bare segments
        draw_polyline(canvas, pts, color, width);
        return;
    }

    // Stop the stroke at the head's base rather than running it to the apex:
    // its round cap is a half-disc of radius width/2 centred on the endpoint, so
    // at the apex it bulges past the point and blunts it. The base is wider than
    // the stroke, so the cap ends up hidden inside the triangle.
    std::vector<SkPoint> body(pts);
    body.back() = SkPoint{tip.fX - dx / dist * len, tip.fY - dy / dist * len};
    draw_polyline(canvas, body, color, width);
    draw_arrow_head(canvas, tip, prev, color, width);
}

void draw_node(SkCanvas* canvas, SkPoint pt, float scale = 1.f) {
    SkPaint fill;
    fill.setAntiAlias(true);
    fill.setColor(kNodeFill);
    canvas->drawCircle(pt.fX, pt.fY, kNodeFillRadius * scale, fill);

    SkPaint border;
    border.setAntiAlias(true);
    border.setColor(kNodeBorder);
    border.setStyle(SkPaint::kStroke_Style);
    border.setStrokeWidth(kNodeBorderWidth);
    canvas->drawCircle(pt.fX, pt.fY, kNodeRingRadius * scale, border);
}

// Clamped projection parameter (0..1) of point (px,py) onto segment
// (ax,ay)-(bx,by): 0 at A, 1 at B.
float segment_t(float px, float py, float ax, float ay, float bx, float by) {
    const float dx = bx - ax;
    const float dy = by - ay;
    const float len2 = dx * dx + dy * dy;
    const float t = len2 > 0.f ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0.f;
    return std::clamp(t, 0.f, 1.f);
}

// Shortest distance from point (px,py) to segment (ax,ay)-(bx,by), in px.
float dist_to_segment(float px, float py, float ax, float ay, float bx, float by) {
    const float t = segment_t(px, py, ax, ay, bx, by);
    const float cx = ax + t * (bx - ax);
    const float cy = ay + t * (by - ay);
    const float ex = px - cx;
    const float ey = py - cy;
    return std::sqrt(ex * ex + ey * ey);
}

// True when (px,py) is inside the box (the grabbable fill area).
bool point_in_rect(float px, float py, SkPoint a, SkPoint b) {
    const SkRect r = box_rect(a, b);
    return px >= r.fLeft && px <= r.fRight && py >= r.fTop && py <= r.fBottom;
}

// Shortest distance from (px,py) to the freehand polyline through `pts`, in px.
// Cheap bounding-box reject first (a stroke can hold many points and most
// hit-tests miss), then distance-to-segment across consecutive samples — the
// same two-stage approach Excalidraw uses for its freedraw elements. Returns a
// value greater than `tol` on a clear miss.
float dist_to_path(float px, float py, const VroomChart& chart, const Layout& lay,
                   const PriceBounds& bounds, int64_t window_ms,
                   const std::vector<VroomDrawPoint>& pts, float tol) {
    const float kMiss = tol + 1.f;
    if (pts.size() < 2) return kMiss;

    float min_x = 0.f, max_x = 0.f, min_y = 0.f, max_y = 0.f;
    for (size_t i = 0; i < pts.size(); ++i) {
        const SkPoint p = to_px(chart, lay, bounds, window_ms, pts[i]);
        if (i == 0) {
            min_x = max_x = p.fX;
            min_y = max_y = p.fY;
        } else {
            min_x = std::min(min_x, p.fX);
            max_x = std::max(max_x, p.fX);
            min_y = std::min(min_y, p.fY);
            max_y = std::max(max_y, p.fY);
        }
    }
    if (px < min_x - tol || px > max_x + tol || py < min_y - tol ||
        py > max_y + tol) {
        return kMiss;
    }

    float best = kMiss;
    SkPoint prev = to_px(chart, lay, bounds, window_ms, pts[0]);
    for (size_t i = 1; i < pts.size(); ++i) {
        const SkPoint cur = to_px(chart, lay, bounds, window_ms, pts[i]);
        best = std::min(best,
                        dist_to_segment(px, py, prev.fX, prev.fY, cur.fX, cur.fY));
        prev = cur;
    }
    return best;
}

// Shortest distance from (px,py) to the box's four edges, in px (0 when on an
// edge). Used so the border is grabbable even outside the fill's tolerance.
float dist_to_rect_edges(float px, float py, SkPoint a, SkPoint b) {
    const auto c = box_corners(a, b);
    float best = dist_to_segment(px, py, c[0].fX, c[0].fY, c[1].fX, c[1].fY);
    for (int i = 1; i < 4; ++i) {
        const SkPoint& p0 = c[i];
        const SkPoint& p1 = c[(i + 1) % 4];
        best = std::min(best,
                        dist_to_segment(px, py, p0.fX, p0.fY, p1.fX, p1.fY));
    }
    return best;
}

// Default position zone fills: the candle palette's green and red, translucent
// so the candles under the projection stay readable.
constexpr SkColor kProfitFill = 0x4026a69a;
constexpr SkColor kLossFill = 0x40ef5350;

// A position's (kind 4) screen geometry: the entry line's horizontal extent
// and the y of the entry and of every level, each run from the entry outward.
struct PositionPx {
    float left = 0.f;
    float right = 0.f;
    float entry_y = 0.f;
    std::vector<float> targets;
    std::vector<float> stops;

    float top() const {
        float t = entry_y;
        for (float y : targets) t = std::min(t, y);
        for (float y : stops) t = std::min(t, y);
        return t;
    }
    float bottom() const {
        float b = entry_y;
        for (float y : targets) b = std::max(b, y);
        for (float y : stops) b = std::max(b, y);
        return b;
    }
};

PositionPx position_px(const VroomChart& chart, const Layout& lay,
                       const PriceBounds& bounds, int64_t window_ms,
                       const VroomChart::StoredDrawing& d) {
    PositionPx p;
    const SkPoint a = to_px(chart, lay, bounds, window_ms, d.a);
    const SkPoint b = to_px(chart, lay, bounds, window_ms, d.b);
    p.left = std::min(a.fX, b.fX);
    p.right = std::max(a.fX, b.fX);
    p.entry_y = a.fY;
    const size_t nt = static_cast<size_t>(
        std::clamp<int32_t>(d.target_count, 0, static_cast<int32_t>(d.levels.size())));
    for (size_t i = 0; i < d.levels.size(); ++i) {
        const float y = vroom::price_to_y(lay, bounds, d.levels[i]);
        (i < nt ? p.targets : p.stops).push_back(y);
    }
    return p;
}

// Paints one zone (entry to its outermost level) and a divider at each inner
// level, in a stronger alpha of the zone's color.
void draw_position_zone(SkCanvas* canvas, const PositionPx& p,
                        const std::vector<float>& levels, SkColor color) {
    if (levels.empty()) return;
    SkPaint fill;
    fill.setAntiAlias(true);
    fill.setStyle(SkPaint::kFill_Style);
    fill.setColor(color);
    const float edge = levels.back();
    canvas->drawRect(SkRect::MakeLTRB(p.left, std::min(p.entry_y, edge), p.right,
                                      std::max(p.entry_y, edge)),
                     fill);
    if (levels.size() < 2) return;
    SkPaint divider;
    divider.setAntiAlias(true);
    divider.setStyle(SkPaint::kStroke_Style);
    divider.setStrokeWidth(1.f);
    divider.setColor(SkColorSetA(
        color, static_cast<U8CPU>(std::min(255u, SkColorGetA(color) * 3u))));
    for (size_t i = 0; i + 1 < levels.size(); ++i) {
        canvas->drawLine(p.left, levels[i], p.right, levels[i], divider);
    }
}

void draw_position(SkCanvas* canvas, const PositionPx& p, SkColor profit,
                   SkColor loss) {
    draw_position_zone(canvas, p, p.targets,
                       SkColorGetA(profit) != 0 ? profit : kProfitFill);
    draw_position_zone(canvas, p, p.stops,
                       SkColorGetA(loss) != 0 ? loss : kLossFill);
}
}  // namespace

void draw(SkCanvas* canvas,
          const VroomChart& chart,
          const Layout& lay,
          const PriceBounds& bounds,
          float candle_right,
          float candle_area_h) {
    if (!canvas || candle_right <= 0.f || candle_area_h <= 0.f) return;
    const int64_t window_ms = chart.visible_end_ms - chart.visible_start_ms;
    if (window_ms <= 0) return;

    const SkRect clip = SkRect::MakeLTRB(0.f, 0.f, candle_right, candle_area_h);

    // 1. Committed line segments, clipped to the candle area.
    if (!chart.drawings.empty()) {
        canvas->save();
        canvas->clipRect(clip);
        for (const auto& d : chart.drawings) {
            if (d.kind == 2) {
                draw_path(canvas, chart, lay, bounds, window_ms, d.points,
                          static_cast<SkColor>(d.color), d.width);
                continue;
            }
            if (d.kind == 3) {
                draw_arrow_path(
                    canvas, project_all(chart, lay, bounds, window_ms, d.points),
                    static_cast<SkColor>(d.color), d.width);
                continue;
            }
            if (d.kind == 4) {
                draw_position(canvas, position_px(chart, lay, bounds, window_ms, d),
                              static_cast<SkColor>(d.fill),
                              static_cast<SkColor>(d.loss_fill));
                continue;
            }
            const SkPoint a = to_px(chart, lay, bounds, window_ms, d.a);
            const SkPoint b = to_px(chart, lay, bounds, window_ms, d.b);
            if (d.kind == 1) {
                draw_box(canvas, a, b, static_cast<SkColor>(d.color), d.width,
                         static_cast<SkColor>(d.fill));
                continue;
            }
            SkPaint line;
            line.setAntiAlias(true);
            line.setColor(static_cast<SkColor>(d.color));
            line.setStyle(SkPaint::kStroke_Style);
            line.setStrokeWidth(d.width > 0.f ? d.width : 2.f);
            canvas->drawLine(a, b, line);
        }
        canvas->restore();
    }

    // 1b. Handles on the selected committed drawing (unclipped, like the draft's
    //     dots). The grabbed endpoint renders 50% larger. A locked drawing shows
    //     none: nothing about it can be dragged, so an affordance saying
    //     otherwise would be a lie.
    if (chart.selected_drawing >= 0 &&
        static_cast<size_t>(chart.selected_drawing) < chart.drawings.size() &&
        !chart.drawings[chart.selected_drawing].locked) {
        const auto& d = chart.drawings[chart.selected_drawing];
        const SkPoint sa = to_px(chart, lay, bounds, window_ms, d.a);
        const SkPoint sb = to_px(chart, lay, bounds, window_ms, d.b);
        if (d.kind == 4) {
            // Position: both ends of the entry line, plus one handle centered
            // on each level. grabbed_endpoint holds the grabbed hit-test part.
            const auto p = position_px(chart, lay, bounds, window_ms, d);
            const auto scale = [&](int32_t part) {
                return chart.grabbed_endpoint == part ? 1.5f : 1.f;
            };
            const float mid = (p.left + p.right) * 0.5f;
            draw_node(canvas, SkPoint{p.left, p.entry_y}, scale(0));
            draw_node(canvas, SkPoint{p.right, p.entry_y}, scale(1));
            for (size_t i = 0; i < p.targets.size(); ++i) {
                draw_node(canvas, SkPoint{mid, p.targets[i]},
                          scale(VROOM_DRAW_PART_TARGET + static_cast<int32_t>(i)));
            }
            for (size_t i = 0; i < p.stops.size(); ++i) {
                draw_node(canvas, SkPoint{mid, p.stops[i]},
                          scale(VROOM_DRAW_PART_STOP + static_cast<int32_t>(i)));
            }
        } else if (d.kind == 3) {
            // Path: every vertex was placed by hand, so every one is a grab
            // handle. The one being dragged renders 50% larger, like a line's.
            const auto pts = project_all(chart, lay, bounds, window_ms, d.points);
            for (size_t i = 0; i < pts.size(); ++i) {
                draw_node(canvas, pts[i],
                          chart.grabbed_endpoint == static_cast<int32_t>(i) ? 1.5f
                                                                            : 1.f);
            }
        } else if (d.kind == 2) {
            // Pencil: anchors on the first/last point are a visual cue that the
            // stroke is movable — they aren't grab handles, so never enlarged.
            draw_node(canvas, sa);
            draw_node(canvas, sb);
        } else if (d.kind == 1) {
            // Four corner handles. The gesture layer stores the grabbed corner
            // as endpoint `a` (its diagonal as `b`), so corner 0 is the active
            // one while dragging.
            const auto corners = box_corners(sa, sb);
            for (int i = 0; i < 4; ++i) {
                draw_node(canvas, corners[i],
                          (chart.grabbed_endpoint == 0 && i == 0) ? 1.5f : 1.f);
            }
        } else {
            draw_node(canvas, sa, chart.grabbed_endpoint == 0 ? 1.5f : 1.f);
            draw_node(canvas, sb, chart.grabbed_endpoint == 1 ? 1.5f : 1.f);
        }
    }

    if (!chart.draft_active) return;

    // 1c. Freehand stroke in progress: draw the live path, clipped like the
    //     committed shapes. It grows a point at a time via append_draft_point.
    if (chart.draft_kind == 2) {
        if (chart.draft_points.empty()) return;
        canvas->save();
        canvas->clipRect(clip);
        draw_path(canvas, chart, lay, bounds, window_ms, chart.draft_points,
                  static_cast<SkColor>(chart.draft_color), chart.draft_width);
        canvas->restore();
        return;
    }

    // 1d. Path in progress: the vertices placed so far, plus a rubber-band
    //     segment to the cursor. The arrow rides the leading edge — on the
    //     cursor while drawing, and (once committed) on the final vertex — so
    //     the preview reads as the arrow it's about to become.
    if (chart.draft_kind == 3) {
        if (chart.draft_points.empty()) return;
        auto pts = project_all(chart, lay, bounds, window_ms, chart.draft_points);
        if (chart.draft_has_b) {
            pts.push_back(to_px(chart, lay, bounds, window_ms, chart.draft_b));
        }
        canvas->save();
        canvas->clipRect(clip);
        draw_arrow_path(canvas, pts, static_cast<SkColor>(chart.draft_color),
                        chart.draft_width);
        canvas->restore();
        // Node dots on the placed vertices only (not the cursor) — unclipped, so
        // a vertex on the very edge still renders whole.
        const size_t placed = chart.draft_points.size();
        for (size_t i = 0; i < placed; ++i) draw_node(canvas, pts[i]);
        return;
    }

    const SkPoint a = to_px(chart, lay, bounds, window_ms, chart.draft_a);
    const bool has_b = chart.draft_has_b;
    const SkPoint b =
        has_b ? to_px(chart, lay, bounds, window_ms, chart.draft_b) : a;

    // 2. Live preview (A->B), clipped to the candle area. Only while the second
    //    point is still being placed (draft_guide); once committed, the solid
    //    shape comes from chart.drawings instead. A box previews as a rectangle;
    //    a line as a guideline.
    if (chart.draft_guide && has_b) {
        canvas->save();
        canvas->clipRect(clip);
        if (chart.draft_kind == 1) {
            // The draft has no fill of its own — the preview shows the default
            // tint until the box is committed with one.
            draw_box(canvas, a, b, static_cast<SkColor>(chart.draft_color),
                     chart.draft_width, SK_ColorTRANSPARENT);
        } else {
            SkPaint guide;
            guide.setAntiAlias(true);
            guide.setColor(static_cast<SkColor>(chart.draft_color));
            guide.setStyle(SkPaint::kStroke_Style);
            guide.setStrokeWidth(chart.draft_width > 0.f ? chart.draft_width : 2.f);
            canvas->drawLine(a, b, guide);
        }
        canvas->restore();
    }

    // 3. Node dots on top (not clipped, so an edge dot still renders fully).
    //    While guiding (placing the second point) only the anchor dot shows; the
    //    moving end is conveyed by the preview shape. Once selected (committed)
    //    both endpoints show dots.
    draw_node(canvas, a);
    if (has_b && !chart.draft_guide) draw_node(canvas, b);
}

HitResult hit_test(const VroomChart& chart,
                   const Layout& lay,
                   const PriceBounds& bounds,
                   int64_t window_ms,
                   float x,
                   float y) {
    HitResult miss{-1, -1, 0.f};
    if (window_ms <= 0 || chart.drawings.empty()) return miss;

    // Grab-priority: if a drawing is selected, its (visible) handles win first.
    // A locked drawing draws no handles, so there is nothing here to grab — it
    // falls through to the body pass and stays selectable, which is how a host
    // toolbar can still reach it to unlock it.
    constexpr float kHandleHit = kNodeRingRadius + 6.f;
    if (chart.selected_drawing >= 0 &&
        static_cast<size_t>(chart.selected_drawing) < chart.drawings.size() &&
        !chart.drawings[chart.selected_drawing].locked) {
        const auto& d = chart.drawings[chart.selected_drawing];
        const SkPoint a = to_px(chart, lay, bounds, window_ms, d.a);
        const SkPoint b = to_px(chart, lay, bounds, window_ms, d.b);
        if (d.kind == 4) {
            // Position: level handles first (they sit mid-box, away from the
            // entry ends), outermost first so a stacked inner level can still
            // be peeled off, then the entry ends.
            const auto p = position_px(chart, lay, bounds, window_ms, d);
            const float mid = (p.left + p.right) * 0.5f;
            const auto near = [&](float hx, float hy) {
                return std::hypot(x - hx, y - hy) <= kHandleHit;
            };
            for (size_t i = p.targets.size(); i-- > 0;) {
                if (near(mid, p.targets[i]))
                    return HitResult{chart.selected_drawing,
                                     VROOM_DRAW_PART_TARGET + static_cast<int32_t>(i),
                                     0.f};
            }
            for (size_t i = p.stops.size(); i-- > 0;) {
                if (near(mid, p.stops[i]))
                    return HitResult{chart.selected_drawing,
                                     VROOM_DRAW_PART_STOP + static_cast<int32_t>(i),
                                     0.f};
            }
            if (near(p.left, p.entry_y)) return HitResult{chart.selected_drawing, 0, 0.f};
            if (near(p.right, p.entry_y)) return HitResult{chart.selected_drawing, 1, 1.f};
        } else if (d.kind == 3) {
            // Path: every vertex is a handle. Later vertices win an overlap, so
            // stacked points stay individually reachable by peeling them off.
            for (size_t i = d.points.size(); i-- > 0;) {
                const SkPoint p = to_px(chart, lay, bounds, window_ms, d.points[i]);
                if (std::hypot(x - p.fX, y - p.fY) <= kHandleHit) {
                    return HitResult{chart.selected_drawing,
                                     VROOM_DRAW_PART_VERTEX + static_cast<int32_t>(i),
                                     0.f};
                }
            }
        } else if (d.kind == 2) {
            // Pencil has no grab handles — its anchors translate like any other
            // part of the stroke, so fall through to the body pass.
        } else if (d.kind == 1) {
            // Box: four corner handles (part 0..3).
            const auto corners = box_corners(a, b);
            for (int c = 0; c < 4; ++c) {
                if (std::hypot(x - corners[c].fX, y - corners[c].fY) <= kHandleHit)
                    return HitResult{chart.selected_drawing, c, 0.f};
            }
        } else {
            if (std::hypot(x - a.fX, y - a.fY) <= kHandleHit)
                return HitResult{chart.selected_drawing, 0, 0.f};
            if (std::hypot(x - b.fX, y - b.fY) <= kHandleHit)
                return HitResult{chart.selected_drawing, 1, 1.f};
        }
    }

    // Otherwise the nearest drawing body within tolerance (topmost = last drawn).
    // Line body is distance-to-segment (part 2); box body is the interior (dist
    // 0) or a nearby edge (part 4).
    constexpr float kBodyHit = 6.f;
    float best = kBodyHit;
    int32_t best_i = -1;
    int32_t best_part = 2;
    float best_t = 0.f;
    for (size_t i = 0; i < chart.drawings.size(); ++i) {
        const auto& d = chart.drawings[i];
        // Pencil and path share the polyline distance — a path's straight
        // segments are exactly what dist_to_path already measures against.
        if (d.kind == 2 || d.kind == 3) {
            const float dist = dist_to_path(x, y, chart, lay, bounds, window_ms,
                                            d.points, kBodyHit);
            if (dist <= best) {  // <= so later (topmost) drawings win ties
                best = dist;
                best_i = static_cast<int32_t>(i);
                best_part = d.kind == 3 ? 6 : 5;
                best_t = 0.f;
            }
            continue;
        }
        if (d.kind == 4) {
            const auto p = position_px(chart, lay, bounds, window_ms, d);
            const SkPoint tl{p.left, p.top()};
            const SkPoint br{p.right, p.bottom()};
            const float dist = point_in_rect(x, y, tl, br)
                                   ? 0.f
                                   : dist_to_rect_edges(x, y, tl, br);
            if (dist <= best) {
                best = dist;
                best_i = static_cast<int32_t>(i);
                best_part = 7;
                best_t = 0.f;
            }
            continue;
        }
        const SkPoint a = to_px(chart, lay, bounds, window_ms, d.a);
        const SkPoint b = to_px(chart, lay, bounds, window_ms, d.b);
        if (d.kind == 1) {
            const float dist = point_in_rect(x, y, a, b)
                                   ? 0.f
                                   : dist_to_rect_edges(x, y, a, b);
            if (dist <= best) {  // <= so later (topmost) drawings win ties
                best = dist;
                best_i = static_cast<int32_t>(i);
                best_part = 4;
                best_t = 0.f;
            }
        } else {
            const float dist = dist_to_segment(x, y, a.fX, a.fY, b.fX, b.fY);
            if (dist <= best) {  // <= so later (topmost) drawings win ties
                best = dist;
                best_i = static_cast<int32_t>(i);
                best_part = 2;
                best_t = segment_t(x, y, a.fX, a.fY, b.fX, b.fY);
            }
        }
    }
    return best_i >= 0 ? HitResult{best_i, best_part, best_t} : miss;
}

bool bounds_of(const VroomChart& chart,
               const Layout& lay,
               const PriceBounds& bounds,
               int64_t window_ms,
               int32_t index,
               vroom::drawing_bounds::RectPx* out) {
    if (!out || window_ms <= 0) return false;
    if (index < 0 || static_cast<size_t>(index) >= chart.drawings.size())
        return false;
    const auto& d = chart.drawings[static_cast<size_t>(index)];

    vroom::drawing_bounds::Accumulator acc;
    if ((d.kind == 2 || d.kind == 3) && !d.points.empty()) {
        // Pencil/path: every sample counts. `a`/`b` only mirror the first and
        // last, so they would miss however far the stroke wandered between them.
        for (const auto& p : d.points) {
            const SkPoint q = to_px(chart, lay, bounds, window_ms, p);
            acc.add(q.fX, q.fY);
        }
    } else if (d.kind == 4) {
        const auto p = position_px(chart, lay, bounds, window_ms, d);
        acc.add(p.left, p.top());
        acc.add(p.right, p.bottom());
    } else {
        // Line/box: the two stored corners already span the shape — a box's
        // derived corners are exactly their extent.
        const SkPoint a = to_px(chart, lay, bounds, window_ms, d.a);
        const SkPoint b = to_px(chart, lay, bounds, window_ms, d.b);
        acc.add(a.fX, a.fY);
        acc.add(b.fX, b.fY);
    }
    if (!acc.has) return false;

    *out = acc.to_rect(d.width > 0.f ? d.width : 2.f);
    return true;
}

}  // namespace vroom::drawings
