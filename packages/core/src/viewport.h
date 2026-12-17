// Viewport math — pure functions, no Skia, no state.
// Translates between candle indices, time, price, and screen pixels.

#pragma once

#include <cstddef>
#include <cstdint>
#include <vector>

#include "vroom/vroom_chart.h"

namespace vroom {

struct Layout {
    float width_px;             // total chart width
    float height_px;            // total chart height
    float y_axis_width_px;      // reserved on the right for price labels
    float x_axis_height_px;     // reserved at the bottom for time labels
    float right_padding_px;     // small gutter between candles and y-axis
    float candle_width_ratio;   // 0..1 of slot stride taken by the body
    float top_padding_frac;     // fraction of candle area; keeps prices off edges
    float bottom_padding_frac;
    float indicator_area_h;     // height reserved for below-chart indicator panes
    // Opacity of everything drawn *inside* an axis strip, 1 = shown, 0 = hidden.
    // Separate from the strip's extent because the two ramp at different rates
    // while an axis is being hidden or revealed (see axis_opacity).
    float y_axis_opacity;
    float x_axis_opacity;
};

// --- Axis show/hide ---------------------------------------------------------
// An axis is hidden by collapsing its strip to nothing rather than by zeroing
// the underlying dimension: the y-axis width is *measured* from the widest price
// label (labels::recompute_axis_width) and gets recomputed constantly, so a zero
// written there would not survive. `t` is the collapse progress the host eases,
// 0 = fully shown, 1 = fully hidden.

inline float clamp_collapse(float t) {
    return t < 0.f ? 0.f : (t > 1.f ? 1.f : t);
}

// The strip's on-screen extent. Everything downstream (candle_area_width,
// price_pane_bottom) is derived from this, so the plot reclaims the space as
// the strip shrinks.
inline float axis_extent(float base, float t) {
    return base * (1.f - clamp_collapse(t));
}

// Opacity of the strip's contents. Deliberately front-loaded: the labels are
// fully gone by the time the strip is halfway collapsed, so text never sits in
// a strip too narrow to hold it.
inline float axis_opacity(float t) {
    constexpr float kFadeBy = 0.5f;  // fraction of the collapse spent fading
    const float p = clamp_collapse(t) / kFadeBy;
    return p >= 1.f ? 0.f : 1.f - p;
}

// Bottom of the price (candle) pane = top of the indicator band. Shrinks when
// an indicator pane is present so candles, volume, and price labels reflow.
inline float price_pane_bottom(const Layout& l) {
    return l.height_px - l.x_axis_height_px - l.indicator_area_h;
}

// Top of the bottom time-axis strip. Stays anchored regardless of any indicator
// band (the strip is always the bottom x_axis_height_px of the chart).
inline float x_axis_top(const Layout& l) {
    return l.height_px - l.x_axis_height_px;
}

// Width available to candles: the full width minus the y-axis strip and the
// right-hand gutter.
inline float candle_area_width(const Layout& l) {
    return l.width_px - l.y_axis_width_px - l.right_padding_px;
}

// Where the y-axis strip's mask starts. The gutter only keeps the series off
// the price labels, so as they fade out the series gets it back.
inline float plot_right(const Layout& l) {
    return candle_area_width(l) + l.right_padding_px * (1.f - l.y_axis_opacity);
}

// Always in price units, whatever the scale mode. `log` only changes how a
// price maps onto the band: linearly, or linearly in log10(price) (a
// logarithmic price scale). Anything that reshapes the bounds — pan, zoom,
// auto-fit — does its math in scale space (to_scale / from_scale) so it behaves
// the same in both modes. The percent scale is not a mode of the band: it is
// linear in price, so it never reaches this struct (see percent_scale.h).
struct PriceBounds {
    double min;
    double max;
    bool log = false;
};

// Smallest price a log scale will map; anything at or below it is clamped.
inline constexpr double kMinLogPrice = 1e-12;

// Price -> the space the band is linear in, and back.
double to_scale(bool log, double price);
double from_scale(bool log, double v);

// Half-open [start, end) range of candle indices.
struct IndexRange {
    size_t start;
    size_t end;
};

// One candle's geometry captured in normalized form for the interval morph:
// x as a fraction of the candle-area width, prices as fractions of the price
// band. Resolution-independent, so a resize mid-morph stays correct — and
// independent of the price bounds, so the captured geometry keeps its pixel
// position after a timeframe switch re-scales the y-axis.
struct CandleSnapshot {
    float x;
    float open, high, low, close;
    bool  bull;  // close >= open; selects the fill / wick / border color
    // Set when the capture came from the loading skeleton. Such a slot starts
    // out grey and semi-transparent rather than in its own bull/bear color, so
    // the draw path has to blend from `skeleton_alpha`-scaled grey instead —
    // that color blend is what makes the hand-off read as the placeholder
    // *becoming* the data (see candles::draw).
    bool  skeleton = false;
    // The wave's alpha for this bar at capture time. Carried so the morph's
    // first frame matches the skeleton frame it replaced; without it every bar
    // would jump to full opacity the instant data landed.
    float skeleton_alpha = 1.f;
    // This slot's own progress, used in place of the shared morph clock when
    // set (>= 0). The loading reveal resolves the line centre first, so each
    // bar has to land on the schedule of the line at its x, not on one clock.
    float t = -1.f;
};

// One vertex of the loading line's morph, holding both ends of the animation
// so a frame is a plain lerp between them.
//
// The two y's are in different spaces on purpose. The sine knows nothing about
// prices, so it's a fraction of the pane; the candle close is a fraction of
// the price band, the same space CandleSnapshot uses — which is what keeps the
// line sitting exactly where the bars emerge from, since both resolve through
// y_at_fraction.
struct LinePoint {
    float x;       // fraction of the candle-area width
    float from_y;  // fraction of the pane height — the sine, frozen at capture
    float to_y;    // fraction of the price band — the candle's close
    float to_x;    // where `x` ends up: the nearest candle, for padding
};

// How many captured slots still contribute to a frame — 0 once the morph is
// done, which releases the capture. Drawing routines take max(n, this) as their
// slot count, pairing the new candle at slot k (visible[n - 1 - k]) with the
// captured one (from[k]), both counting back from the right edge.
inline std::size_t morph_from_count(const CandleSnapshot* from,
                                    std::size_t from_n,
                                    float morph_t) {
    return (from && morph_t < 1.f) ? from_n : 0;
}

// C facade `vroom_chart_begin_interval_morph` mode: 0 = slot-lerp transform,
// anything else = fade the outgoing snapshot out then the new scene in.
inline bool interval_morph_is_fade(int32_t mode) { return mode != 0; }

// Rewrites a fresh capture so it starts from the shape currently on screen
// rather than from the data underneath it. Live ticks arrive faster than a
// morph lands, so every restart interrupts one; without this the bar would jump
// back to its un-morphed position on each tick, which is the snap the animation
// exists to remove.
//
// `interrupted` is the capture being replaced and `morph_t` the progress it had
// reached, so `dst` becomes exactly the frame that was being painted: the draw
// path interpolates in this same fraction space (see candles::draw), which is
// what makes a plain lerp here land pixel-exact.
//
// Slot 0 is the newest in both, so a differing visible count only drops the
// oldest slots — those keep the fresh capture, which is where they already are.
inline void blend_candle_snapshots(CandleSnapshot* dst, std::size_t dst_n,
                                   const CandleSnapshot* interrupted,
                                   std::size_t interrupted_n, float morph_t) {
    if (!dst || !interrupted) return;
    const std::size_t n = dst_n < interrupted_n ? dst_n : interrupted_n;
    for (std::size_t k = 0; k < n; ++k) {
        const CandleSnapshot& from = interrupted[k];
        CandleSnapshot& to = dst[k];
        const auto mix = [morph_t](float a, float b) {
            return a + (b - a) * morph_t;
        };
        to.open = mix(from.open, to.open);
        to.high = mix(from.high, to.high);
        to.low = mix(from.low, to.low);
        to.close = mix(from.close, to.close);
        to.x = mix(from.x, to.x);
        // `bull` stays the fresh one: the draw path colors a paired slot from
        // the live candle and only reads the capture's flag for a slot the next
        // update drops, where the newer direction is the better answer.
        //
        // The skeleton state, by contrast, carries over from the interrupted
        // capture: a tick landing mid-hand-off must not abandon the grey blend
        // partway, or the bar would snap to full color while its geometry is
        // still moving.
        if (from.skeleton) {
            to.skeleton = true;
            to.skeleton_alpha = from.skeleton_alpha;
        }
    }
}

// The candle period, as the median of the first (up to) 8 intervals, so a
// leading gap or a repeated first timestamp doesn't set it. Returns 0 when it
// can't be inferred (fewer than two candles, or a non-positive median). Must
// match inferStepMs in the TS dataTransitions, which frames the window from
// the same series.
int64_t infer_candle_duration(const ::VroomCandle* candles, size_t count);

// Returns the indices of candles whose time_ms falls in [start_ms, end_ms].
// When both are 0, returns the full range (Phase 1 default-everything behavior).
// Candles must be sorted ascending by time_ms (invariant of the public API).
IndexRange visible_indices(const ::VroomCandle* candles,
                           size_t count,
                           int64_t start_ms,
                           int64_t end_ms);

// Source indices whose *shifted* plot time lands in [start_ms, end_ms], for a
// series drawn at `candles[i].time_ms + shift_ms`.
//
// Shifting the query window back by the same amount is what lets a leading
// series run past the newest candle: the range is found among bars that exist,
// while the x each one draws at does not have to.
IndexRange shifted_source_range(const ::VroomCandle* candles, size_t count,
                                int64_t start_ms, int64_t end_ms,
                                int64_t shift_ms);

// The candles to draw for the window [start_ms, end_ms]: every candle whose
// center (time_ms + candle_duration_ms / 2) is inside it, plus one neighbour
// past each edge. That neighbour is the candle that can still be partly on
// screen and the vertex the line runs off the edge to; the plot clip trims
// both. Same sentinels and sort invariant as visible_indices.
IndexRange draw_indices(const ::VroomCandle* candles,
                        size_t count,
                        int64_t start_ms,
                        int64_t end_ms,
                        int64_t candle_duration_ms);

// The candles the price auto-fit and the crosshair read: those whose center is
// inside [start_ms, end_ms], i.e. whose wick is on screen, so a neighbour that
// draw_indices adds never stretches the scale or catches the crosshair. Falls
// back to draw_indices when no center is in view (zoomed inside one slot, or a
// window over a gap in the data) so there is still something to fit.
IndexRange fit_indices(const ::VroomCandle* candles,
                       size_t count,
                       int64_t start_ms,
                       int64_t end_ms,
                       int64_t candle_duration_ms);

// Width of one candle body in pixels, computed from the time slot a single
// candle occupies (candle_duration_ms / window_ms × candle area).
float candle_body_width(const Layout& layout,
                        int64_t window_ms,
                        int64_t candle_duration_ms);

// The wick of a candle whose body is see-through, as the runs above and below
// the body (y grows down), so it can't show through the body and the candle
// fades as one shape. `cap` is how far the stroke's cap reaches past an end.
// A run that wouldn't clear the body comes back empty (top >= bottom).
struct WickRuns {
    float above_top, above_bottom;
    float below_top, below_bottom;
};
inline WickRuns wick_runs_outside_body(float high, float low, float body_top,
                                       float body_bottom, float cap) {
    const float above_bottom = body_top - cap < low ? body_top - cap : low;
    const float below_top = body_bottom + cap > high ? body_bottom + cap : high;
    return {high, above_bottom, below_top, low};
}

// Inverse of candle_body_width: the time window that makes each candle body
// `body_px` wide. Returns 0 if any input is degenerate. Does not consult the
// data span — a short series leaves empty space on the left (width wins).
int64_t window_for_body_width(const Layout& layout,
                              int64_t candle_duration_ms,
                              double body_px);

// A [start, end] time window of fixed length, used by pan/zoom clamping.
struct TimeWindow {
    int64_t start_ms;
    int64_t end_ms;
};

// Clamp a same-length time window after a pan or pinch-zoom shift.
//
// The future cap (`max_future`, typically 3/4 of the window) is unchanged: the
// right edge cannot run past last_time + max_future.
//
// The past cap depends on whether the window fits in the data:
// - Window ≤ data extent: start cannot precede first_time (no empty past).
// - Window > data extent: empty past is intentional (width wins). start MAY
//   precede first_time. Instead, the last candle cannot leave the right edge
//   (end >= last_time). Pinning start to first_time in this case would shove
//   the extra length into the future and latch, because the future cap then
//   fights the past cap on every subsequent pan.
TimeWindow clamp_shifted_time_window(int64_t start_ms, int64_t end_ms,
                                     int64_t first_time, int64_t last_time,
                                     int64_t candle_duration_ms,
                                     int64_t max_future);

// Center-x of a candle whose period starts at time_ms and lasts
// candle_duration_ms, given the current visible time window.
float candle_center_x(const Layout& layout,
                      int64_t time_ms,
                      int64_t candle_duration_ms,
                      int64_t visible_start_ms,
                      int64_t window_ms);

// Index of the candle whose center is nearest pixel x_px, searching
// [candles, candles+count). Clamps to the first/last candle. This is the
// integer counterpart of snap_x_to_candle — both share the same nearest-candle
// math. Precondition: count > 0 and window_ms > 0 (callers guard).
size_t snap_index_to_candle(const Layout& layout,
                            const ::VroomCandle* candles,
                            size_t count,
                            int64_t candle_duration_ms,
                            int64_t visible_start_ms,
                            int64_t window_ms,
                            float x_px);

// Result of snapping a pixel x to the candle grid. The grid extends past the
// last candle into the empty "future" space: slots there sit at
// last_candle.time_ms + k × candle_duration_ms and carry no candle data.
struct SnapResult {
    int64_t time_ms;     // period-start time of the snapped slot (real or future)
    bool has_candle;     // true when a real candle sits at this slot
    size_t index;        // index into [candles, candles+count); valid iff has_candle
};

// Snaps pixel x_px to the nearest candle-grid slot. Over the populated region
// this returns the nearest real candle (has_candle = true). To the right of the
// last candle it snaps to future grid slots (has_candle = false). x_px is
// clamped to the usable candle width so snapping never runs past the visible
// right edge. Precondition: count > 0 and window_ms > 0 (callers guard).
SnapResult snap_to_slot(const Layout& layout,
                        const ::VroomCandle* candles,
                        size_t count,
                        int64_t candle_duration_ms,
                        int64_t visible_start_ms,
                        int64_t window_ms,
                        float x_px);

// snap_to_slot over the fit slice [fit.start, fit.end) of the full series,
// with the index into the full series. Past the last candle in the slice, the
// slot holding the next candle (centered just off the right edge) stays on the
// last one in view; any other slot past it, like one over a gap, is empty.
SnapResult snap_to_fit_slot(const Layout& layout,
                            const ::VroomCandle* candles,
                            size_t count,
                            IndexRange fit,
                            int64_t candle_duration_ms,
                            int64_t visible_start_ms,
                            int64_t window_ms,
                            float x_px);

// On-screen x of the slot whose center is nearest pixel x_px, searching
// [candles, candles+count) and the future grid past the last candle. Returns
// x_px unchanged when there are no candles or the window is degenerate. Used to
// snap the crosshair to candles (and to future candle-aligned slots).
float snap_x_to_candle(const Layout& layout,
                       const ::VroomCandle* candles,
                       size_t count,
                       int64_t candle_duration_ms,
                       int64_t visible_start_ms,
                       int64_t window_ms,
                       float x_px);

// Free (non-snapped, non-candle-centered) mapping between time and pixel x,
// used for drawing-tool endpoints that can sit anywhere — not just on a candle
// slot. `x_at_time` is the exact inverse of `time_at_x`:
//   frac = (time - start) / window;  x = usable * frac
// where `usable` is the candle area width (width - y-axis - right padding).
// Returns 0 / visible_start_ms respectively for a degenerate window/usable.
int64_t time_at_x(const Layout& layout,
                  int64_t visible_start_ms,
                  int64_t window_ms,
                  float x_px);
float x_at_time(const Layout& layout,
                int64_t visible_start_ms,
                int64_t window_ms,
                int64_t time_ms);

// Min/max of (low..high) across the given range.
PriceBounds price_bounds(const ::VroomCandle* candles, size_t count);

// Widening applied to auto-fit price bounds so candles keep some headroom
// instead of touching the pane edges. 1.0 = snug; larger = wider.
constexpr double kAutoYZoom = 1.5;

// price_bounds() widened about its midpoint by kAutoYZoom. This is the y-range
// used whenever the price scale is in auto (follow-the-data) mode. Returns the
// {0, 1} sentinel when count == 0 (callers keep their previous bounds). With
// `log` the widening is symmetric in log space, so the bounds stay positive.
// A positive `min_range_ratio` first widens the data's range about its midpoint
// to at least that fraction of the midpoint price.
PriceBounds auto_price_bounds(const ::VroomCandle* candles, size_t count,
                              bool log, double min_range_ratio = 0.0);

// --- Animated auto-fit (autoscaleY) -----------------------------------------
// Each edge of the on-screen range chases its target exponentially, so the
// result depends only on elapsed time, not on how it was split into frames —
// a pan retargets every frame, and a fixed-length tween would restart (and
// stutter) on each one. An edge opening up to make room moves faster than one
// closing in, so a new extreme gets space quickly without the range pumping.
inline constexpr double kAutoscaleExpandTau = 0.045;   // seconds
inline constexpr double kAutoscaleContractTau = 0.07;  // seconds
// An edge this close to its target (as a fraction of the target range, about
// half a pixel on a phone) lands on it exactly, which is what ends the ease.
inline constexpr double kAutoscaleSnapFrac = 1e-3;

// --- Price-axis drag under autoscaleY ---------------------------------------
// A drag on the price axis doesn't end the auto-fit: it scales how much room the
// fit leaves around the candles, and the fit goes on following them. `zoom` is
// that scale on the fit's range, 1 being the fit as auto_price_bounds gives it.
//
// The floor keeps the fit just outside the candles' low..high (auto_price_bounds
// widens them by kAutoYZoom, so 1 / kAutoYZoom would sit exactly on them), which
// is what lets autoscale go on promising they stay on screen. The ceiling
// leaves the candles a few pixels tall: room to bring a far-off price line
// into view, without the series flattening into a line.
inline constexpr double kAutoscaleZoomMin = 0.7;
inline constexpr double kAutoscaleZoomMax = 100.0;

// `zoom` after a drag step that scales the range by `step`, held to the limits.
double step_autoscale_zoom(double zoom, double step);

// The auto-fit `fit` at `zoom`, scaled about its middle so the candles stay
// centered. Returns `fit` itself at 1.
PriceBounds zoom_auto_fit(const PriceBounds& fit, double zoom);

// One frame of the ease from `display` toward `target`, `dt_s` seconds on. The
// result always contains `envelope` (the visible low..high), so a wick never
// clips while the range is still catching up. Returns `target` outright when
// `animate` is false, `dt_s` <= 0, or either range is degenerate — and returns
// it exactly (bit-for-bit) once settled, so callers can compare for equality.
PriceBounds ease_price_bounds(const PriceBounds& display,
                              const PriceBounds& target,
                              const PriceBounds& envelope,
                              float dt_s, bool animate);

// Rescales an axis range so a data envelope keeps the pixel height *and* the
// pixel position it had before a data swap — the "scale lock" applied on a
// timeframe switch, where the same price action re-buckets into a smaller or
// larger high-low span.
//
// `old_axis` is the axis range that was in effect; `old_env` / `new_env` are the
// visible high-low envelopes (as returned by price_bounds) before and after the
// swap. Resolution-independent: both envelopes share the same draw band, so the
// band height cancels out. Returns `old_axis` unchanged when any span is
// degenerate.
PriceBounds preserve_envelope_bounds(const PriceBounds& old_axis,
                                     const PriceBounds& old_env,
                                     const PriceBounds& new_env);

// Map a price to y in pixels. y=0 is top of the chart.
float price_to_y(const Layout& layout, const PriceBounds& bounds, double price);

// Fraction of the price band a price sits at: 0 = bounds.min, 1 = bounds.max.
// Returns 0.5 for a degenerate range, matching price_to_y's midpoint fallback.
double price_fraction(const PriceBounds& bounds, double price);

// The y of a band fraction. Splits price_to_y in two so geometry can be stored
// independently of the price bounds (see CandleSnapshot):
//   price_to_y(l, b, p) == y_at_fraction(l, price_fraction(b, p))
float y_at_fraction(const Layout& layout, double frac);

// Inverse of y_at_fraction. Returns 0.5 for a degenerate draw band.
double fraction_at_y(const Layout& layout, float y);

// Inverse of price_to_y: map a pixel y in the price pane back to a price.
// Returns bounds.min for a degenerate range or draw band.
double y_to_price(const Layout& layout, const PriceBounds& bounds, float y);

// Inverse of price_fraction.
double price_at_fraction(const PriceBounds& bounds, double frac);

// Bounds moved by `frac` of their own scale-space range (+ = up in price). The
// same pixel distance in either mode.
PriceBounds shift_scaled(const PriceBounds& b, double frac);

// Bounds re-spanned to `scale` × their scale-space range, keeping the scale
// value at band fraction `anchor` (0 = min, 1 = max) where it was.
PriceBounds rescale_scaled(const PriceBounds& b, double scale, double anchor);

// Minimum on-screen gap between adjacent log-scale ticks. A log band packs
// low prices tighter, so ticks closer than this are skipped.
inline constexpr float kLogTickMinGapPx = 30.f;

// The y-axis tick prices for `bounds` over a pane `pane_h` px tall, capped at
// `max_count`. Linear: evenly spaced nice multiples, ascending. Log: the
// Lightweight Charts walk — top down, re-picking the nice interval at each tick
// from the local price density and skipping ticks closer than
// kLogTickMinGapPx — so labels read 10k / 20k / 50k / 100k rather than one
// fixed step.
// No interval goes below `min_interval` (price_format.h's min_tick_interval).
void price_ticks(const PriceBounds& bounds, float pane_h, int max_count,
                 std::vector<double>& out, double min_interval = 0.0);

// The finest tick interval on screen, which sets how many decimals the labels
// need (price_format.h's with_tick_guard). For log that's the bottom of the band.
double price_label_interval(const PriceBounds& bounds, float pane_h);

}  // namespace vroom
