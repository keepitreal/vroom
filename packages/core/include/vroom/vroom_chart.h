// vroom_chart.h — public C facade for the vroom chart core.
//
// Threading: All calls must happen on a single thread (the render thread the
// host picked). The core does no internal locking.
//
// Rendering model: push. The core fires `on_redraw_requested` when something
// visual changed. The host marks dirty and calls `vroom_chart_draw` on the
// next vsync — never re-enter draw from the callback.
//
// Gestures: host-driven. The host wires its native gesture recognizers
// (UIPanGestureRecognizer / Android GestureDetector / RNGH) and calls
// `vroom_chart_pan`, `vroom_chart_zoom`, `vroom_chart_set_crosshair`,
// `vroom_chart_clear_crosshair`. The core has no gesture state machine.

#ifndef VROOM_CHART_H
#define VROOM_CHART_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

// Forward-declare Skia types as opaque so this header has no Skia dependency.
// The implementation casts back to SkCanvas* internally.
typedef struct SkCanvas SkCanvas;

typedef struct VroomChart VroomChart;

// ---- Data types -----------------------------------------------------------

typedef struct VroomCandle {
    int64_t time_ms;   // epoch milliseconds, ascending, non-overlapping
    double  open;
    double  high;
    double  low;
    double  close;
    double  volume;
} VroomCandle;

// Volume bars on the price pane, one per candle, drawn under the candles.
//
// `height_frac` is a ceiling, not a reservation: raising it lets the tallest bar
// reach further up over the candles rather than compressing them (matching the
// conventional volume overlay). Bar heights always auto-fit the loudest volume
// in view, so the tallest bar sits exactly at the ceiling.
//
// The style fields carry an inherit sentinel so the theme keeps supplying them
// when the consumer doesn't: a negative float or a fully transparent color falls
// back to the corresponding theme key.
typedef struct VroomVolume {
    int32_t  enabled;      // 0/1 — default 1: bars draw unless turned off
    float    height_frac;  // tallest bar as a fraction of the price pane; < 0 inherits 0.2
    float    opacity;      // 0..1 (1 = opaque); < 0 inherits VROOM_FLOAT_VOLUME_OPACITY
    float    radius_px;    // top-corner radius; < 0 inherits VROOM_FLOAT_VOLUME_RADIUS_PX
    uint32_t up_color;     // 0xAARRGGBB; 0 inherits VROOM_COLOR_ACCENT_BULL
    uint32_t down_color;   // 0xAARRGGBB; 0 inherits VROOM_COLOR_ACCENT_BEAR
} VroomVolume;

// A drawing anchor in data space (so a drawing tracks the candles on pan/zoom).
typedef struct VroomDrawPoint {
    int64_t time_ms;  // epoch milliseconds (not snapped to a candle slot)
    double  price;
} VroomDrawPoint;

// A committed drawing on the price pane. `kind` selects the geometry:
//   0 = line   — a two-point trendline from `a` to `b`.
//   1 = box    — an axis-aligned rectangle whose two opposite corners are `a`
//                and `b`; the other two corners (a.x,b.y) and (b.x,a.y) derive.
//   2 = pencil — a freehand path through `points` (in draw order). `a`/`b` mirror
//                the first/last point so bounds and handle code stay uniform.
//   3 = path   — straight segments through `points` (in draw order), ending in
//                an arrowhead on the last one. Same storage as a pencil, but
//                rendered unsmoothed and with every vertex a grab handle.
//   4 = position — a long/short risk/reward projection. `a` and `b` are the
//                left and right ends of the entry line; `a.price` is the entry.
//                `levels` holds `target_count` targets then `stop_count` stops,
//                each run ordered from the entry outward. The last of each run
//                is its zone's outer edge; the others draw dividers.
//
// `points`/`point_count` are only read for kinds 2 and 3; line and box leave
// them null/0. `levels` and its counts are only read for kind 4. Like the rest
// of this API the arrays are copied internally, so the caller may free them as
// soon as the call returns.
typedef struct VroomDrawing {
    VroomDrawPoint        a;
    VroomDrawPoint        b;
    uint32_t              color;        // 0xAARRGGBB
    float                 width;        // stroke width in px
    int32_t               kind;         // 0 = line, 1 = box, 2 = pencil, 3 = path, 4 = position
    const VroomDrawPoint* points;       // pencil/path points (kind 2/3), else null
    int32_t               point_count;  // number of `points`, else 0
    // Box (kind 1) interior fill, or a position's (kind 4) reward zone,
    // 0xAARRGGBB. Alpha 0 means unset: a box falls back to `color` at 10% alpha,
    // a position to a translucent green. Ignored by other kinds.
    uint32_t              fill;
    // Protects the drawing from editing: hit_test reports its body (so a host
    // can still select it and offer to unlock) but never its handles, and no
    // handles are drawn. Rendering is otherwise unaffected.
    bool                  locked;
    const double*         levels;        // position: targets then stops, else null
    int32_t               target_count;  // position: targets in `levels`
    int32_t               stop_count;    // position: stops in `levels`
    // Position risk zone, 0xAARRGGBB. Alpha 0 → a translucent red.
    uint32_t              loss_fill;
} VroomDrawing;

// A resting-liquidity band: a price interval carrying a total order size on one
// side of the book. Anchored in price space, so it scales with the y-axis.
typedef struct VroomBand {
    double  min_price;  // bottom of the interval
    double  max_price;  // top of the interval
    int32_t side;       // 0 = buy, 1 = sell (selects the color)
    double  volume;     // total resting size; drives the band's opacity
} VroomBand;

// Style shared by all liquidity bands. `buy_color`/`sell_color` are 0xAARRGGBB;
// the alpha is replaced per band by its volume mapped into
// [min_opacity, max_opacity]. `max_volume <= 0` auto-scales to the largest band.
// The leftward reach is min(width_px, width_frac * pane_width).
typedef struct VroomLiquidityStyle {
    uint32_t buy_color;
    uint32_t sell_color;
    double   max_volume;
    float    min_opacity;
    float    max_opacity;
    float    width_px;
    float    width_frac;
} VroomLiquidityStyle;

// ---- Price status lines ---------------------------------------------------

// Bit flags for VroomPriceLine::flags.
typedef enum {
    VROOM_PRICE_LINE_DRAGGABLE   = 1 << 0,  // the line can be dragged vertically
    VROOM_PRICE_LINE_CLOSABLE    = 1 << 1,  // render the trailing close ("x") button
    VROOM_PRICE_LINE_AXIS_LABEL  = 1 << 2,  // render the price badge in the y-axis strip
    VROOM_PRICE_LINE_EXTEND_LEFT = 1 << 3,  // extend the line to the pane's left edge
} VroomPriceLineFlags;

// A consumer-supplied horizontal status line at a fixed price — the primitive
// behind resting limit orders, take-profits, liquidation levels and the like.
//
// Visually: a line across the price pane ending in a label group made of a body
// pill (`text`), an optional solid-filled `quantity` pill, and an optional close
// button, plus an optional price badge in the y-axis strip.
//
// `text` / `quantity` are UTF-8 and copied internally, so the caller may free
// them as soon as the call returns. A null or empty string hides that segment.
typedef struct VroomPriceLine {
    double      price;
    uint32_t    color;       // 0xAARRGGBB — line, border, body text, close icon
    float       width;       // stroke width in px
    int32_t     line_style;  // 0 = solid, 1 = dotted, 2 = dashed
    const char* text;        // body label
    const char* quantity;    // trailing solid-fill segment
    int32_t     flags;       // bitwise-or of VroomPriceLineFlags
    uint32_t    badge_text;  // 0xAARRGGBB axis-badge + quantity text; 0 inherits VROOM_COLOR_BADGE_TEXT
} VroomPriceLine;

// Layout/style shared by every price line, so the per-line struct stays small.
typedef struct VroomPriceLineStyle {
    uint32_t body_bg;           // translucent body/close-button pill fill (0xAARRGGBB)
    float    font_size_px;      // 0 = inherit the axis size; otherwise rounded and clamped to 10–14 px
    float    line_length_frac;  // 0..1 of pane width: the label group's right-edge inset
    int32_t  align;             // 0 = left, 1 = center, 2 = right
    float    hover_boost;       // brightness multiplier for the hovered segment (1 = flat)
    float    corner_radius_px;  // < 0 = default 6px; otherwise clamped to 0–6
} VroomPriceLineStyle;

// ---- Crosshair style --------------------------------------------------------

typedef enum {
    VROOM_CROSSHAIR_ADVANCED = 0,  // both lines, ring, time + price badges (default)
    VROOM_CROSSHAIR_SIMPLE   = 1,  // one vertical line with a time badge on top
    VROOM_CROSSHAIR_NONE     = 2,  // gestures raise nothing; an override draws advanced
} VroomCrosshairMode;

typedef enum {
    VROOM_CROSSHAIR_LINE_DASHED = 0,
    VROOM_CROSSHAIR_LINE_DOTTED = 1,
    VROOM_CROSSHAIR_LINE_SOLID  = 2,
} VroomCrosshairLineStyle;

typedef enum {
    VROOM_CROSSHAIR_TIME_DATETIME = 0,  // 10/14 11:30
    VROOM_CROSSHAIR_TIME_TIME     = 1,  // 11:30
    VROOM_CROSSHAIR_TIME_DATE     = 2,  // Oct 14
} VroomCrosshairTimeFormat;

// Colors come from the theme (crosshair lines, crosshair target fill, badge text)
// unless badge_color / badge_text override the badge fill / text.
// A zero-initialized struct is the advanced crosshair as it has always looked.
typedef struct VroomCrosshairStyle {
    int32_t mode;           // VroomCrosshairMode
    int32_t line_style;     // VroomCrosshairLineStyle; < 0 => solid in simple, dashed otherwise
    float   line_width_px;  // <= 0 => 1
    int32_t time_format;    // VroomCrosshairTimeFormat; < 0 => time in simple, datetime otherwise
    int32_t hour12;         // 1 = 11:30 AM
    float   simple_height;  // simple: badge top as a fraction of chart height (1 = top); < 0 => 1
    int32_t dim_ahead;      // simple: dim the plot right of the line
    float   dim_opacity;    // simple: opacity of the dimmed region; < 0 => 0.35
    uint32_t badge_color;   // 0xAARRGGBB badge fill; 0 inherits VROOM_COLOR_CROSSHAIR_TARGET
    uint32_t badge_text;    // 0xAARRGGBB badge text; 0 inherits VROOM_COLOR_BADGE_TEXT
} VroomCrosshairStyle;

// Replaces the crosshair style. A null style restores the zero-initialized
// default.
void vroom_chart_set_crosshair_style(VroomChart* chart, const VroomCrosshairStyle* style);

// ---- Crosshair plus button (order entry) ----------------------------------

// A "+" drawn inside the crosshair's price badge, left of the price; the whole
// badge becomes the button. Off unless `enabled`. Colors come from the theme
// (crosshair target fill, badge text).
typedef struct VroomCrosshairButtonStyle {
    int32_t enabled;           // 0 = hidden (default), 1 = shown with the crosshair
    float   corner_radius_px;  // < 0 => 6; clamped to 0..height/2 (fully rounded)
    float   hover_boost;       // brightness multiplier when hovered/open; <= 0 => 1.25
} VroomCrosshairButtonStyle;

// The button's on-screen geometry, as reported by
// vroom_chart_get_crosshair_button / vroom_chart_hit_test_crosshair_button.
// Same px space as the hit test.
typedef struct VroomCrosshairButtonHit {
    float   left;
    float   top;
    float   right;
    float   bottom;
    double  price;    // price at the crosshair's horizontal line
    int64_t time_ms;  // snapped slot under the vertical line (real or future)
    // The price pane's plot rect, axis strips excluded (see VroomFootprintHit).
    float   pane_left;
    float   pane_top;
    float   pane_right;
    float   pane_bottom;
} VroomCrosshairButtonHit;

// ---- Footprints (executed-trade badges) -----------------------------------

typedef enum {
    VROOM_FOOTPRINT_BUY = 0,   // position entry — "+" badge in the bull color
    VROOM_FOOTPRINT_SELL = 1,  // position exit  — "-" badge in the bear color
    // A candle holding both sides draws one combined badge: a bull and a bear dot
    // on a VROOM_COLOR_BACKGROUND disc edged in VROOM_COLOR_GRID. Output only — reported by hit tests and
    // accepted by vroom_chart_set_footprint_hover, never valid on a VroomFootprint.
    VROOM_FOOTPRINT_BOTH = 2,
} VroomFootprintSide;

// A single executed trade, drawn as a circular badge above the candle it fell in
// (centered on the close in line mode).
//
// `time_ms` is the raw execution time, *not* a bar-open time: the core buckets
// each footprint into whichever candle's window contains it, so one array renders
// correctly at every interval and re-groups by itself when the candles change.
// Order is irrelevant — the core sorts within each bucket.
//
// Only the fields the renderer needs live here; a host's per-trade payload (id,
// price, size) stays on the host side and is rejoined via the indices reported by
// vroom_chart_footprints_at.
typedef struct VroomFootprint {
    int64_t time_ms;
    int32_t side;  // VroomFootprintSide
} VroomFootprint;

// Layout/style shared by every footprint badge.
typedef struct VroomFootprintStyle {
    float radius_px;   // badge radius; <= 0 falls back to 9
    float gap_px;      // unused: a candle draws one badge since sides combine
    float margin_px;   // gap between the candle's high and the badge; < 0 => 8
    float hover_boost; // brightness multiplier for the hovered badge (1 = flat)
} VroomFootprintStyle;

// The badge under a pixel, as reported by vroom_chart_hit_test_footprint.
typedef struct VroomFootprintHit {
    int64_t candle_time_ms;  // bar-open time of the candle the badge sits on
    int32_t side;            // VroomFootprintSide — BOTH for a combined badge
    float   center_x;        // badge center, in the same px space as the hit test
    float   center_y;
    float   radius;
    // The plot rect the badge was clipped to — same px space, axis strips
    // excluded. Reported because a host placing its own tooltip has no other way
    // to know it: the surface it measures includes the price and time axes, so
    // sizing against that overstates the room next to a badge near the edge.
    float   pane_left;
    float   pane_top;
    float   pane_right;
    float   pane_bottom;
} VroomFootprintHit;

// A continuous data coordinate at a pixel position (no candle snapping). Used to
// translate a drawing-tool click into a data-space anchor.
typedef struct VroomCoord {
    int64_t time_ms;
    double  price;
} VroomCoord;

// An axis-aligned rectangle in CSS pixels, relative to the chart's top-left.
typedef struct VroomRect {
    float x;
    float y;
    float width;
    float height;
} VroomRect;

// ---- Styling keys ---------------------------------------------------------

typedef enum {
    VROOM_COLOR_BACKGROUND = 0,
    VROOM_COLOR_BULL,
    VROOM_COLOR_BEAR,
    VROOM_COLOR_WICK,
    VROOM_COLOR_GRID,
    VROOM_COLOR_AXIS_TEXT,
    VROOM_COLOR_CROSSHAIR,
    // Retired (was VROOM_COLOR_TOOLTIP_BG, never rendered). Held open because
    // the TypeScript theme maps hardcode the indices below it.
    VROOM_COLOR_RESERVED_7_,
    // Text drawn on a filled badge: the current-price indicator, the crosshair's
    // axis badges, and price-line pills. Defaults to white. Each of those can
    // override it (VROOM_COLOR_PRICE_INDICATOR_BADGE_TEXT, the crosshair style's
    // badge_text, VroomPriceLine::badge_text).
    VROOM_COLOR_BADGE_TEXT,
    VROOM_COLOR_CROSSHAIR_TARGET,  // the hollow ring/dot at the intersection
    VROOM_COLOR_BORDER_BULL,       // bull body 1px outline; 0 alpha => inherit BULL fill
    VROOM_COLOR_BORDER_BEAR,       // bear body 1px outline; 0 alpha => inherit BEAR fill
    VROOM_COLOR_WICK_BULL,         // bull wick; 0 alpha => inherit BULL fill
    VROOM_COLOR_WICK_BEAR,         // bear wick; 0 alpha => inherit BEAR fill
    VROOM_COLOR_ACCENT_BULL,       // generic up color: price indicator, volume, MACD
    VROOM_COLOR_ACCENT_BEAR,       // generic down color
    VROOM_COLOR_LINE,              // line-chart-mode close-price polyline
    // The loading line. Its own alpha is honored, then scaled by the fade-in
    // and the stage-3 fade-out, so an opaque color here is the usual choice.
    VROOM_COLOR_SKELETON,
    VROOM_COLOR_PRICE_INDICATOR_BADGE_TEXT,  // current-price badge text; 0 alpha => inherit BADGE_TEXT
    VROOM_COLOR_COUNT_
} VroomColorKey;

typedef enum {
    VROOM_FLOAT_CANDLE_WIDTH_RATIO = 0,  // 0..1 of slot width
    VROOM_FLOAT_WICK_WIDTH_PX,
    VROOM_FLOAT_RIGHT_PADDING_PX,        // small gutter between candles and y-axis
    VROOM_FLOAT_AXIS_FONT_SIZE_PX,
    VROOM_FLOAT_Y_AXIS_WIDTH_RATIO,      // fallback y-axis width when no typeface
    VROOM_FLOAT_X_AXIS_HEIGHT_PX,        // bottom strip reserved for time labels
    VROOM_FLOAT_VOLUME_OPACITY,          // volume bar opacity (1=opaque)
    VROOM_FLOAT_INDICATOR_HEIGHT_FRAC,   // below-chart indicator pane, fraction of height
    VROOM_FLOAT_CANDLE_RADIUS_PX,        // candle body corner radius px (0 = square)
    VROOM_FLOAT_WICK_ROUND_CAP,          // 0/1: round the wick end caps
    VROOM_FLOAT_VOLUME_RADIUS_PX,        // volume bar top-corner radius px (0 = square)
    VROOM_FLOAT_LINE_WIDTH_PX,           // line-chart-mode polyline stroke width px
    VROOM_FLOAT_LINE_GRADIENT_OPACITY,   // fill under the line at its strongest (0 disables)
    VROOM_FLOAT_LINE_TENSION,            // 0..1 line-chart corner smoothing (0 = straight)
    VROOM_FLOAT_LINE_TIP_DOT,            // 0/1: dot at the line's newest end (default on)
    VROOM_FLOAT_LINE_TIP_PULSE,          // 0/1: expanding ring around that dot
    VROOM_FLOAT_BADGE_FONT_SIZE_PX,      // filled-badge text; <= 0 follows AXIS_FONT_SIZE_PX
    VROOM_FLOAT_LINE_TIP_PULSE_OPACITY,  // 0..1: the pulse ring's alpha as it leaves the dot
    VROOM_FLOAT_LINE_TIP_DOT_RADIUS_PX,  // tip dot radius px; <= 0 follows LINE_WIDTH_PX
    // The current-price indicator's dashed line. Dash and gap are the visible
    // lengths, round caps included (see price_indicator.h).
    VROOM_FLOAT_PRICE_INDICATOR_DASH_PX,    // dash length px
    VROOM_FLOAT_PRICE_INDICATOR_GAP_PX,     // gap px; 0 draws a solid line
    VROOM_FLOAT_PRICE_INDICATOR_WIDTH_PX,   // stroke width px
    VROOM_FLOAT_PRICE_INDICATOR_OPACITY,    // 0..1, multiplies the accent's alpha
    VROOM_FLOAT_PRICE_INDICATOR_ROUND_CAP,  // 0/1: round the dash ends
    VROOM_FLOAT_Y_AXIS_FADE,  // 0/1: fade the series out under the y-axis strip
    VROOM_FLOAT_SIMPLE_CROSSHAIR_BADGE_FONT_SIZE_PX,  // simple crosshair's time badge; <= 0 follows BADGE_FONT_SIZE_PX
    VROOM_FLOAT_PRICE_DECIMALS,          // fixed price-label decimals, rounded; < 0 = automatic
    VROOM_FLOAT_MIN_PRICE_RANGE_RATIO,   // auto-fit span floor as a fraction of mid price; <= 0 = off
    VROOM_FLOAT_REDUCE_MOTION,           // 0/1: snap the animations the core paces itself (axis-label fades) and drop the tip pulse
    VROOM_FLOAT_COUNT_
} VroomFloatKey;

// ---- Animation ------------------------------------------------------------

// Easing curves for the animations the core paces itself. Mirrors the
// TransitionEasing union in @vroomchart/types, index for index.
//
// Most animations are eased by the host before it hands the core a progress
// value; this enum exists for the ones the core has to ease internally because
// each element runs on its own slice of the timeline.
typedef enum {
    VROOM_EASING_LINEAR = 0,
    VROOM_EASING_IN,
    VROOM_EASING_OUT,
    VROOM_EASING_IN_OUT,  // smoothstep; the default for unknown values
} VroomEasing;

// ---- Callbacks ------------------------------------------------------------

typedef struct {
    void (*on_redraw_requested)(void* ctx);
    void (*on_viewport_changed)(void* ctx, int64_t start_ms, int64_t end_ms);
    void (*on_crosshair_changed)(void* ctx, bool active, int64_t ms, double price);
} VroomCallbacks;

// ---- Lifecycle ------------------------------------------------------------

VroomChart* vroom_chart_create(const VroomCallbacks* cb, void* user_ctx);
void        vroom_chart_destroy(VroomChart* chart);

// ---- Data (copied internally; caller may free immediately) ----------------

void vroom_chart_set_candles(VroomChart* chart, const VroomCandle* data, size_t count);
void vroom_chart_append_candle(VroomChart* chart, const VroomCandle* c);
void vroom_chart_update_last(VroomChart* chart, const VroomCandle* c);

// ---- Sizing ---------------------------------------------------------------

void vroom_chart_set_size(VroomChart* chart, float width_px, float height_px, float px_ratio);

// ---- Viewport -------------------------------------------------------------

void vroom_chart_set_visible_range(VroomChart* chart, int64_t start_ms, int64_t end_ms);

// Target candle *body* width in px for the default/reset framing. Larger = more
// zoomed in (fewer candles), smaller = more zoomed out. 0 restores the legacy
// "most recent ~80 candles" default. Affects initial framing only; an explicit
// set_visible_range still overrides it. A series shorter than the implied window
// is left-padded with empty slots so bars stay this wide instead of stretching.
void vroom_chart_set_default_candle_width(VroomChart* chart, float px);

// Chart render mode: 0 = candlesticks (default), 1 = line chart (a polyline
// through each candle's close). Other layers (volume, indicators, overlays,
// crosshair, drawings) are unaffected.
void vroom_chart_set_chart_type(VroomChart* chart, int32_t mode);

// Price-axis scale: 0 = linear (default), 1 = logarithmic (equal price ratios
// take equal vertical distance). Snaps. A manual price range is kept as-is,
// unless it reaches zero or below on entering log, in which case the chart
// returns to auto-fit. Prices at or below zero are clamped in log mode.
// 2 = percent: the axis ticks and the crosshair, price-line and last-price
// badges read as the change from the close of the first candle in view (0%),
// e.g. "+12.5%". The band is still linear in price, so the candles don't move
// when toggling between linear and percent, and callbacks keep reporting real
// prices. Exclusive with log; falls back to plain prices when there is no
// positive base close.
void vroom_chart_set_price_scale_mode(VroomChart* chart, int32_t mode);

// Candle↔line morph blend for animated transitions. `collapse` folds candles
// into the line, the loading reveal run backwards; `fade` crossfades
// candles→line. Both 0 = candles, both 1 = line. Driven per-frame by the host
// animation loop; set_chart_type snaps both to the target.
void vroom_chart_set_morph(VroomChart* chart, float collapse, float fade);

// Blends the current-price line's style (the PRICE_INDICATOR_* keys) and the
// line and badge's accent color into whatever the theme sets next, over a
// candle↔line morph heading to `mode` (0 = candles, 1 = line). Call it before
// pushing the new theme. The blend rides set_morph's `fade` from where it
// stands now, and set_chart_type ends it. Without this call a price-line theme
// change snaps.
void vroom_chart_begin_price_indicator_morph(VroomChart* chart, int32_t mode);

// Reads the current visible time window. Either out pointer may be null.
// Both are 0 when the window is still uninitialized.
void vroom_chart_get_visible_range(VroomChart* chart,
                                   int64_t* out_start_ms, int64_t* out_end_ms);

// Reset to the fresh-mount view: frame the most recent ~80 candles and
// re-enable continuous y auto-fit (the price range follows the visible candles
// until the next manual y gesture). Use when the data series is wholesale
// replaced — e.g. switching assets. With no candles loaded, clears the window
// to 0/0 so the next set_candles applies the default framing.
void vroom_chart_reset_view(VroomChart* chart);

// Re-enable continuous y auto-fit only; the time window is untouched. Use
// after repositioning the window for a same-asset data swap (e.g. a timeframe
// switch) so the price scale re-fits the newly visible candles. Under
// autoscaleY it puts the fit back to its default size after a price-axis drag,
// easing there.
void vroom_chart_reset_price_scale(VroomChart* chart);

// Opt-in animated y auto-fit. While on, the price range eases (quickly) toward
// the visible candles as the view pans, always keeping their low..high on
// screen, and no gesture takes it over: a translate's vertical part and a
// zoom's y factor are ignored, so a pinch in any direction scales time only. A
// price-axis drag (scale_price_axis) scales how much room the fit leaves
// around the candles and the fit goes on following them at that size, until
// reset_price_scale, reset_view, a hidden y-axis strip or a change of this
// setting puts it back. `animate` 0 snaps instead of easing (reduced motion).
// Off by default, which keeps the instant auto-fit.
void vroom_chart_set_autoscale_y(VroomChart* chart, int32_t enabled,
                                 int32_t animate);

// Reads the visible price *envelope* — the min low / max high across the
// currently visible candles. This is the extent the candles actually occupy, not
// the axis range (which is wider: see vroom_chart_preserve_price_envelope).
// Returns false (out params untouched) when no candles are visible. Either out
// pointer may be null.
bool vroom_chart_get_visible_price_envelope(VroomChart* chart,
                                            double* out_low, double* out_high);

// "Scale lock" for a same-asset data swap that re-buckets the same price action
// into a different high-low span (a timeframe switch). Rescales a *manual* price
// range so the visible envelope keeps the exact pixel height and position that
// the [prev_low, prev_high] envelope had before the swap — so candles don't
// suddenly shrink or grow when the interval changes.
//
// Call after set_candles + set_visible_range, passing the envelope read by
// vroom_chart_get_visible_price_envelope *before* the swap.
//
// No-op in auto mode: auto-fit already widens the envelope by a fixed factor, so
// its pixel height is invariant. Falls back to reset_price_scale semantics when
// either envelope is degenerate.
void vroom_chart_preserve_price_envelope(VroomChart* chart,
                                         double prev_low, double prev_high);

// Captures the currently visible candle geometry so the next data swap can be
// animated. `mode` 0 (transform) lerps each visible column into its counterpart,
// paired by slot counting back from the right edge. `mode` 1 (fade) fades the
// capture out then the new scene in on the same envelope the axes already use.
//
// Call before set_candles, then drive vroom_chart_set_interval_morph from 0
// to 1. No-op when nothing is visible.
void vroom_chart_begin_interval_morph(VroomChart* chart, int32_t mode);

// Captures the same geometry for a live update to the series already shown —
// a tick to the in-progress bar. Always a transform, and unlike the interval
// morph it leaves the axes alone: the interval hasn't changed, so the ticks
// between the labels are still the right ones and must not be faded.
//
// Restarting one that is still running continues from the shape on screen
// rather than from the data under it, so ticks arriving faster than the
// animation lands stay smooth instead of snapping back each time.
//
// Call before set_candles, then drive vroom_chart_set_interval_morph from 0 to
// 1. No-op when nothing is visible. Not for an update that appends a bar: slots
// pair from the right edge, so a new bar would shift every candle onto its
// neighbour's geometry — advance the visible range instead and let the series
// translate.
void vroom_chart_begin_stream_morph(VroomChart* chart);

// Shows or hides the loading line: a single stroke drawn across the plot in a
// slow travelling sine, for a chart that has been laid out but has no data yet.
// Suppresses the axis text, price badge, crosshair and indicator panes for as
// long as it's up.
//
// `on` must mean "loading *and* holding no data for the series being shown";
// the core takes it at face value rather than checking the candle buffer,
// because a host mid-asset-switch can still be holding the previous asset's
// bars. Pass `animate` 0 for reduced motion: the line draws still, and the
// chart is allowed to go idle instead of pinning a redraw loop.
//
// Passing 0 abandons any hand-off in flight, which is what a failed or
// superseded fetch wants. To hand off to data instead, use the hand-off calls
// below.
void vroom_chart_set_loading(VroomChart* chart, int32_t on, int32_t animate);

// Starts the hand-off: aims each vertex of the line at the close of the candle
// that will occupy its column.
//
// Call *after* set_candles — it reads them to know where to aim — then
// vroom_chart_begin_loading_reveal. Optionally drive
// vroom_chart_set_loading_morph from 0 to 1 in between to reshape the line onto
// the closes first, under a frozen sine; the axes and candles stay suppressed
// while you do. No-op if the line isn't up.
void vroom_chart_begin_loading_morph(VroomChart* chart);

// Optional reshape before the reveal. `t` (clamped to 0..1) is the eased
// progress: 0 renders the frozen sine, 1 the polyline through the candle closes.
void vroom_chart_set_loading_morph(VroomChart* chart, float t);

// The candles take over. Leaves the loading state and runs the reveal on the
// core's own clock (about 0.9s): the line resolves onto the closes, centre
// first, while the bars grow out of it and their color fades up. Over candles
// the line gives way to them; in line mode it becomes the series line.
//
// Keep rendering while vroom_chart_is_animating is true. The reveal owns the
// bars until it lands: begin_stream_morph and set_interval_morph are ignored
// meanwhile. No-op if the line isn't up.
void vroom_chart_begin_loading_reveal(VroomChart* chart);

// Advances the morph started by either begin_*_morph above. `t` (clamped to
// 0..1) is the eased progress: 0 renders the captured geometry pixel-identically
// to the pre-swap frame, 1 renders the new candles and releases the capture.
// Driven per-frame by the host animation loop.
void vroom_chart_set_interval_morph(VroomChart* chart, float t);

void vroom_chart_pan(VroomChart* chart, float dx_px, float dy_px);
// Directional zoom. scale_x scales the time window around focus_x_px (>1 =
// narrower window, wider candles); scale_y scales the price range around
// focus_y_px (>1 = taller candles). Pass 1.0 for an axis to leave it untouched.
void vroom_chart_zoom(VroomChart* chart, float scale_x, float scale_y,
                      float focus_x_px, float focus_y_px);

// Two-finger translation. Shifts the time window like pan (dx) and shifts
// the price bounds vertically (dy) without changing their range — so the
// chart slides without rescaling. dy > 0 (drag down) moves content down
// (price labels move down to higher numbers).
void vroom_chart_translate(VroomChart* chart, float dx_px, float dy_px);

// Axis-drag controls — used by JS gesture handlers that detect a drag
// started on the y-axis or x-axis strip. Scaling pivots around the natural
// anchor (price center for y, right edge for x).
//
// Sign conventions:
//   scale_price_axis: dy > 0 (drag down) widens the price range → candles shrink
//   scale_time_axis:  dx > 0 (drag right) widens the time range → candles thin
//
// Under autoscaleY, scale_price_axis scales the auto-fit instead of freezing
// the range (see vroom_chart_set_autoscale_y).
void vroom_chart_scale_price_axis(VroomChart* chart, float dy_px);
void vroom_chart_scale_time_axis(VroomChart* chart, float dx_px);

// Scale the y-axis of the below-chart indicator pane that contains y_px.
// dy_px > 0 (drag down) zooms out (widens the visible value range); dy_px < 0
// zooms in. RSI scales about 50, MACD about its zero line. No-op when y_px is
// not over an indicator pane.
void vroom_chart_scale_indicator_axis(VroomChart* chart, float y_px, float dy_px);

// Drag the separator between the price pane and the below-chart indicator band.
// dy_px > 0 (drag down) grows the price pane and shrinks the indicator band.
// Candle pixel scale is preserved: the price range is widened/narrowed in step
// (anchored at the top price), so the viewport reveals/hides price rather than
// rescaling candles. No-op when no indicator pane is shown.
void vroom_chart_resize_indicator_pane(VroomChart* chart, float dy_px);

// Reads the current y-axis width, x-axis height, and below-chart indicator pane
// height in pixels so callers can hit-test gestures against each region on the
// JS side. out_indicator_height_px is 0 when no indicator pane is shown.
void vroom_chart_get_axis_metrics(VroomChart* chart,
                                   float* out_y_axis_width_px,
                                   float* out_x_axis_height_px,
                                   float* out_indicator_height_px);

// ---- Crosshair ------------------------------------------------------------

void vroom_chart_set_crosshair(VroomChart* chart, float x_px, float y_px);

// Show the crosshair at a data-space position (epoch ms + price) rather than
// pixels — used to drive one chart's crosshair from another's (cross-chart
// sync). Converts to pixels via the current visible window and price scale;
// the vertical line then snaps to the nearest candle center at draw time, so
// the crosshair lands on the candle for `time_ms`. The horizontal line sits at
// `price` (clamped to the pane when off-scale).
void vroom_chart_set_crosshair_data(VroomChart* chart, int64_t time_ms, double price);

void vroom_chart_clear_crosshair(VroomChart* chart);

// Replaces the crosshair plus button's style (see VroomCrosshairButtonStyle).
// A null style hides it.
void vroom_chart_set_crosshair_button(VroomChart* chart,
                                      const VroomCrosshairButtonStyle* style);

// Hover highlight and pinned (open) state, both driven by the host's gesture
// layer. Pinning locks the crosshair to the price under it at that moment: the
// horizontal line and button then follow that price through re-fits of the
// price axis until unpinned. Unpinning, set_crosshair and clear_crosshair all
// release the lock.
void vroom_chart_set_crosshair_button_state(VroomChart* chart, int32_t hovered,
                                            int32_t pinned);

// Fills *out with the button's current geometry and returns true. False (out
// untouched) when the button is disabled, the crosshair is down, or there are no
// candles to place it against.
bool vroom_chart_get_crosshair_button(VroomChart* chart,
                                      VroomCrosshairButtonHit* out);

// Like vroom_chart_get_crosshair_button, but only returns true when pixel
// (x_px, y_px) falls on the button.
bool vroom_chart_hit_test_crosshair_button(VroomChart* chart, float x_px,
                                           float y_px,
                                           VroomCrosshairButtonHit* out);

// Fills *out with the OHLCV of the candle the crosshair currently snaps to and
// returns true. Returns false (leaving *out untouched) when the crosshair is
// inactive, there are no visible candles, or it sits on an empty slot (a future
// slot or one over a gap; see vroom_chart_get_crosshair_info). Stateless —
// recomputes the snap from the current crosshair x and visible window,
// matching what's rendered.
bool vroom_chart_get_crosshair_candle(VroomChart* chart, VroomCandle* out);

// What the crosshair currently snaps to, including future candle-aligned slots
// to the right of the last candle (empty space the chart leaves ahead of the
// most recent bar). `time_ms` is the snapped slot's period-start time — always
// valid. `has_candle` is true when a real candle sits at that slot, in which
// case `candle` holds its OHLCV; in the future region `has_candle` is false and
// `candle` is left untouched.
//
// Over a below-chart pane, `pane_index` names the pane and
// `indicator_value` is its value at the horizontal line (the value drawn on
// that badge; NaN while the pane has nothing to scale against).
typedef struct VroomCrosshairInfo {
    int64_t     time_ms;
    // Free price under the crosshair's horizontal line — the value drawn on the
    // price badge (not snapped to any candle). Valid whenever the call returns
    // true, including in the future region where `has_candle` is false. Over an
    // indicator pane there is no price level at the line, so this is the close
    // of the candle under the vertical line instead — NaN on a future slot.
    double      price;
    bool        has_candle;
    VroomCandle candle;
    double      indicator_value;
    int32_t     pane_index;       // pane under the line (index into set_panes), else -1
} VroomCrosshairInfo;

// Fills *out with the snapped slot the crosshair currently sits on and returns
// true. Returns false (leaving *out untouched) when the crosshair is inactive
// or there are no visible candles. Stateless — recomputes the snap from the
// current crosshair x and visible window, matching what's rendered.
bool vroom_chart_get_crosshair_info(VroomChart* chart, VroomCrosshairInfo* out);

// ---- Volume ---------------------------------------------------------------

// Configures the volume bars. Render-only — the bars come straight off each
// candle's volume, so nothing is recomputed. Bars are enabled by default; pass
// a config with `enabled` 0 to hide them.
void vroom_chart_set_volume(VroomChart* chart, const VroomVolume* cfg);

// Advances the staggered volume-bar collapse: 0 leaves every bar at full height,
// 1 has them all flat. Driven per-frame by the host animation loop.
//
// `t` is *linear* progress, unlike the other morph setters. Each bar falls over
// its own slice of the timeline — the tallest starting first and every bar
// landing at 1 — so `easing` (a VroomEasing) is applied per bar inside the core;
// pre-easing here would compound the two curves.
//
// Symmetric, so driving 1 -> 0 reveals the bars: the shortest rises first and
// the tallest arrives last. vroom_chart_set_volume snaps this to match its
// `enabled`, so the host only needs it while animating.
void vroom_chart_set_volume_collapse(VroomChart* chart, float t, int32_t easing);

// Collapses the axis strips: 0 leaves a strip at full size, 1 hides it. Driven
// per-frame by the host animation loop, which owns the eased clock — unlike the
// volume collapse there is no per-element stagger, so these take *eased*
// progress directly.
//
// Hiding is a collapse rather than a zeroed dimension because the y-axis width
// is measured from the widest price label and recomputed on most data changes,
// which would overwrite a zero. The price pane grows into whatever the strips
// give up, and each strip's contents (labels, price badge, crosshair and
// price-line badges) fade out over the first half of the collapse so text is
// never squeezed into a strip too narrow to hold it.
void vroom_chart_set_axis_collapse(VroomChart* chart, float y_t, float x_t);

// ---- Drawings (line annotations) ------------------------------------------

// Replaces the full set of committed line drawings (data-anchored, so they track
// the candles on pan/zoom). Pass count 0 to clear. Drawings render on the price
// pane above the candles/overlays and below the axis labels & crosshair.
void vroom_chart_set_drawings(VroomChart* chart, const VroomDrawing* drawings,
                              size_t count);

// Hit-tests pixel (x_px, y_px) against the committed drawings. On a hit, fills
// *out_index with the drawing index, *out_part with the sub-part that was hit,
// *out_t with the 0..1 grab position along the segment (A→B; 0/1 for handle
// hits, 0 for the shapes that have no meaningful t), and returns true. Handle
// hits are only reported for the currently selected drawing (whose handles are
// visible). Returns false on a miss (out params untouched). Any out pointer may
// be null.
//
// `out_part` is per-kind (see VroomDrawing.kind):
//   line   — 0 (endpoint A), 1 (endpoint B), 2 (body).
//   box    — 0..3 (corners, in the order a, (b.x,a.y), b, (a.x,b.y)), 4 (body).
//   pencil — 5 (body; a stroke has no handles).
//   path   — 6 (body), or VROOM_DRAW_PART_VERTEX + i for vertex i. The offset
//            keeps a vertex index from colliding with the small part numbers
//            above, and is why a path is capped at VROOM_PATH_MAX_POINTS.
//   position — 0 (entry, left end), 1 (entry, right end), 7 (body),
//            VROOM_DRAW_PART_TARGET + i for target i, VROOM_DRAW_PART_STOP + i
//            for stop i (at most VROOM_POSITION_MAX_LEVELS per side).
#define VROOM_DRAW_PART_VERTEX 100
#define VROOM_PATH_MAX_POINTS  64
#define VROOM_DRAW_PART_TARGET 200
#define VROOM_DRAW_PART_STOP   300
#define VROOM_POSITION_MAX_LEVELS 64
bool vroom_chart_hit_test_drawing(VroomChart* chart, float x_px, float y_px,
                                  int32_t* out_index, int32_t* out_part,
                                  float* out_t);

// Fills *out with the pixel bounding box of committed drawing `index` and
// returns true; false (out untouched) for an out-of-range index, an empty
// series, or a degenerate viewport.
//
// The rectangle spans the shape's painted extent — every anchor of a pencil or
// path, both corners of a line or box — grown by half the stroke width, so it
// covers the pixels the stroke actually paints. It is the anchor a host uses to
// position UI against the selection, and because it is computed from live core
// state it stays correct mid-reshape, before the edit reaches the host's array.
bool vroom_chart_drawing_bounds(VroomChart* chart, int32_t index,
                                VroomRect* out);

// Selects a committed drawing (renders its handles). `index` -1 clears the
// selection. `grabbed_endpoint` renders that handle 50% larger while it's being
// dragged (0/1 for a line, 0 for the box corner the host normalized to, the
// vertex index for a path, the hit-test part for a position); -1 for none. An
// out-of-range index clears the
// selection.
void vroom_chart_set_selected_drawing(VroomChart* chart, int32_t index,
                                      int32_t grabbed_endpoint);

// Moves one endpoint of a committed drawing to a new data-space anchor (for live
// handle dragging). `endpoint` is 0 (A) or 1 (B). No-op for an out-of-range index.
void vroom_chart_move_drawing_endpoint(VroomChart* chart, int32_t index,
                                       int32_t endpoint, int64_t time_ms,
                                       double price);

// Moves one vertex of a committed path (kind 3) to a new data-space anchor, for
// live handle dragging. `vertex` indexes `points`; a/b are re-mirrored onto the
// first/last point afterwards. No-op for an out-of-range drawing/vertex index or
// a drawing that isn't a path.
void vroom_chart_move_drawing_vertex(VroomChart* chart, int32_t index,
                                     int32_t vertex, int64_t time_ms,
                                     double price);

// Shifts a whole committed drawing by a *relative* data-space delta — `a`, `b`,
// and (for a pencil or path) every point. Used for live body dragging of shapes
// whose points can't be restated cheaply. No-op for an out-of-range index.
void vroom_chart_translate_drawing(VroomChart* chart, int32_t index,
                                   int64_t d_time_ms, double d_price);

// Restates a committed position's (kind 4) whole geometry, for live handle and
// body dragging: the entry line spans start_ms..end_ms at `entry`, and `levels`
// holds `target_count` targets then `stop_count` stops (same layout as
// VroomDrawing). No-op for an out-of-range index or a drawing that isn't a
// position.
void vroom_chart_set_position_geometry(VroomChart* chart, int32_t index,
                                       int64_t start_ms, int64_t end_ms,
                                       double entry, const double* levels,
                                       int32_t target_count, int32_t stop_count);

// ---- Liquidity bands (order-book depth overlay) ---------------------------

// Replaces the full set of resting-liquidity bands and their shared style.
// Bands render behind the candles, anchored at the inner edge of the price axis
// and fading left. Pass count 0 to clear; `style` may be null when count is 0.
void vroom_chart_set_liquidity(VroomChart* chart, const VroomBand* bands,
                               size_t count, const VroomLiquidityStyle* style);

// ---- Price status lines ---------------------------------------------------

// Replaces the full set of price status lines and their shared style. Lines
// render on the price pane above the axis labels (so their badges cover any
// label they overlap) and below the crosshair. A line whose price maps outside
// the price pane is skipped rather than clamped. Pass count 0 to clear;
// `style` may be null when count is 0.
void vroom_chart_set_price_lines(VroomChart* chart, const VroomPriceLine* lines,
                                 size_t count,
                                 const VroomPriceLineStyle* style);

// Hit-tests pixel (x_px, y_px) against the price lines. On a hit, fills
// *out_index with the line index and *out_part with 0 (the line or its label
// body — the drag target) or 1 (the close button), and returns true. When
// several lines are within tolerance the nearest in y wins. Only draggable
// lines report part 0 and only closable lines report part 1. Returns false on a
// miss (out params untouched). Either out pointer may be null.
bool vroom_chart_hit_test_price_line(VroomChart* chart, float x_px, float y_px,
                                     int32_t* out_index, int32_t* out_part);

// Marks a price line's segment as hovered so it renders highlighted. `index` -1
// clears the hover. `part` matches vroom_chart_hit_test_price_line.
void vroom_chart_set_price_line_hover(VroomChart* chart, int32_t index,
                                      int32_t part);

// Drives the live drag preview: the line, its label and its badge render at
// `price` instead of the committed one, and a faint ghost marks where it
// started. `index` -1 ends the preview. The committed price is never mutated —
// the host applies (or rejects) the new price by restating its lines.
void vroom_chart_set_price_line_drag(VroomChart* chart, int32_t index,
                                     double price);

// Replaces the full set of footprints and their shared style. Pass count 0 to
// clear; `style` may be null when count is 0.
//
// Footprints are grouped onto candles by timestamp, so one badge renders per
// candle however many trades went into it: a buy or sell badge when the bar holds
// one side, or a combined VROOM_FOOTPRINT_BOTH badge when it holds both, its dot
// for the side whose latest trade came first sitting upper-left. Badges sit
// above the candle's high in candle mode and centered on the close in line mode,
// gliding between the two on the candle↔line morph. They are clipped to the
// price pane, and re-group on their own
// whenever the candles change (a new interval, more history) — the host never
// re-buckets anything.
void vroom_chart_set_footprints(VroomChart* chart, const VroomFootprint* prints,
                                size_t count,
                                const VroomFootprintStyle* style);

// Hit-tests pixel (x_px, y_px) against the footprint badges. On a hit fills *out
// with the badge's candle, side and pixel geometry and returns true; returns false
// on a miss (out untouched). `out` may be null to test without reading the hit.
// When two badges overlap the nearest center wins.
bool vroom_chart_hit_test_footprint(VroomChart* chart, float x_px, float y_px,
                                    VroomFootprintHit* out);

// Fills `out_indices` with the indices — into the array last passed to
// vroom_chart_set_footprints — of every footprint bucketed into the candle opening
// at `candle_time_ms`, *both* sides, ascending by time. Returns the total count,
// which may exceed `max` (only the first `max` are written), or 0 when that candle
// has no footprints. Pass a null `out_indices` with max 0 to size the buffer first.
//
// This is how a host rejoins a hit badge to its own trade objects: hit-test to get
// the candle, then map these indices back through the array it supplied.
int32_t vroom_chart_footprints_at(VroomChart* chart, int64_t candle_time_ms,
                                  int32_t* out_indices, int32_t max);

// Marks one footprint badge as hovered so it renders highlighted. `side` -1
// clears the hover; `candle_time_ms` and `side` (BOTH included) match
// vroom_chart_hit_test_footprint.
void vroom_chart_set_footprint_hover(VroomChart* chart, int64_t candle_time_ms,
                                     int32_t side);

// Sets the transient in-progress "draft" the drawing tool shows while the user
// places points. Node A is always shown; when `has_b`, node B is shown too.
// `guide != 0` also draws the live preview (a guideline for a line, or a preview
// rectangle for a box); `guide == 0` draws node dots only (the committed shape
// already renders via set_drawings). `kind` matches VroomDrawing (0 = line,
// 1 = box) so the preview geometry matches the eventual shape. `color`/`width`
// style the preview to match the eventual drawing.
void vroom_chart_set_draft(VroomChart* chart, int64_t a_time, double a_price,
                           bool has_b, int64_t b_time, double b_price,
                           bool guide, uint32_t color, float width,
                           int32_t kind);

// Begins a freehand (pencil) draft stroke, clearing any previous draft points.
// Follow with vroom_chart_append_draft_point per captured sample; the growing
// path renders live. `color`/`width` style it to match the eventual stroke.
void vroom_chart_start_draft_stroke(VroomChart* chart, uint32_t color,
                                    float width);

// Appends one point to the in-progress freehand draft. Cheap (O(1) amortized) so
// it can be called on every pointer move without restating the whole path.
// No-op unless a draft stroke was started.
void vroom_chart_append_draft_point(VroomChart* chart, int64_t time_ms,
                                    double price);

// Restates the whole in-progress path (kind 3) draft: `count` vertices placed so
// far, plus — when `has_cursor` — a rubber-band segment from the last vertex to
// (cursor_time, cursor_price) carrying the arrow tip. Each placed vertex renders
// a node dot. A path is placed one deliberate click at a time (so `count` stays
// small, see VROOM_PATH_MAX_POINTS), which is why this restates rather than
// appending: the host stays the sole owner of the vertex list, and undoing a
// point is just a shorter array. Pass count 0 with has_cursor false to show
// nothing; the points are copied, so the caller may free them on return.
void vroom_chart_set_draft_path(VroomChart* chart, const VroomDrawPoint* points,
                                int32_t count, bool has_cursor,
                                int64_t cursor_time, double cursor_price,
                                uint32_t color, float width);

// Clears the draft (hides the in-progress node dots / guideline / stroke).
void vroom_chart_clear_draft(VroomChart* chart);

// Fills *out with the continuous data coordinate (time_ms, price) at pixel
// (x_px, y_px) using the free (non-snapped) mapping, and returns true. Returns
// false (leaving *out untouched) when there are no candles or the viewport is
// degenerate.
bool vroom_chart_coord_at(VroomChart* chart, float x_px, float y_px,
                          VroomCoord* out);

// Projects a data coordinate (time_ms, price) to its pixel position, filling
// *out_x / *out_y (either may be null) with the free (non-snapped) mapping — the
// inverse of vroom_chart_coord_at, matching the rendered drawing geometry.
// Returns false (out params untouched) when there are no candles / degenerate.
bool vroom_chart_project(VroomChart* chart, int64_t time_ms, double price,
                         float* out_x, float* out_y);

// ---- Layers (host-computed indicators) ------------------------------------
//
// A generic drawing surface for indicators computed by the host. The host owns
// the math and restates a layer whenever its data changes; the core owns every
// per-frame concern — projection, pan/zoom, pane auto-fit, clipping, the
// interval morph and the crosshair readout — so nothing runs on the host per
// frame.
//
// Series primitives (LINE, HISTOGRAM, FILL_BETWEEN, CLOUD, THRESHOLD_FILL)
// carry one value per candle, aligned to the series last passed to
// set_candles (NaN where undefined). A series whose length doesn't match the
// candles is skipped, which is what a layer looks like between a set_candles
// and the host restating it. RECT and TEXT are anchored in absolute time and
// price instead, and HLINE at a value.

// How a sub-pane maps its values onto its band. `y_scale` below is the user's
// y-axis drag zoom on that pane (1 = the default fit).
typedef enum {
    // [min, max] about its midpoint: f = 0.5 + (v - mid) / (max - min) * y_scale.
    VROOM_PANE_SCALE_FIXED = 0,
    // Symmetric about zero, fitted to the largest |v| on show:
    // f = 0.5 + v / peak * 0.5 * pad * y_scale.
    VROOM_PANE_SCALE_SYMMETRIC = 1,
    // From zero at the bottom edge, fitted to the largest v on show:
    // f = v / peak * pad * y_scale.
    VROOM_PANE_SCALE_BASELINE = 2,
} VroomPaneScaleMode;

// A sub-pane stacked below the price pane. Panes share one height
// (VROOM_FLOAT_INDICATOR_HEIGHT_FRAC each) and stack top to bottom in the order
// passed to set_panes.
typedef struct VroomPane {
    const char* id;          // UTF-8, copied; layers target a pane by this id
    int32_t     scale_mode;  // VroomPaneScaleMode
    double      min;         // FIXED only
    double      max;         // FIXED only
    float       pad;         // auto-fit modes: share of the band a peak fills; <= 0 => 0.85
    int32_t     decimals;    // crosshair badge decimals; < 0 uses the price format
    const char* caption;     // top-left caption, UTF-8, copied; NULL/empty = none
    int32_t     peak_label;  // BASELINE: label the fitted peak in the y-axis strip
} VroomPane;

typedef enum {
    VROOM_PRIM_LINE = 0,            // polyline through `values`
    VROOM_PRIM_HISTOGRAM = 1,       // bars from zero to `values` (sub-panes only)
    VROOM_PRIM_FILL_BETWEEN = 2,    // `color` between `values` and `values2` (price pane)
    VROOM_PRIM_CLOUD = 3,           // `color` where values > values2, `color2` below (price pane)
    VROOM_PRIM_THRESHOLD_FILL = 4,  // ramp between `values` and `level` (sub-panes only)
    VROOM_PRIM_HLINE = 5,           // horizontal rule at `level`
    VROOM_PRIM_RECT = 6,            // box over [t0, t1] x [y1, y0] (price pane)
    VROOM_PRIM_TEXT = 7,            // label (price pane), see below
} VroomPrimitiveKind;

// VroomPrimitive::flags.
typedef enum {
    // HLINE: label the rule in the y-axis strip with `text` (or its level).
    VROOM_PRIM_AXIS_LABEL = 1 << 0,
    // THRESHOLD_FILL: shade where the series is above `level` (else below).
    VROOM_PRIM_ABOVE = 1 << 1,
} VroomPrimitiveFlags;

// One drawable. A single struct for every kind, so a layer is one flat array;
// each kind reads only the fields listed here.
//
//   LINE            values, breaks, shift_slots, color, width
//   HISTOGRAM       values; color / color2 above / below zero while a bar grows
//                   away from zero, color3 / color4 while it eases back
//   FILL_BETWEEN    values (upper), values2 (lower), color, opacity
//   CLOUD           values (a), values2 (b), shift_slots, color, color2, opacity
//   THRESHOLD_FILL  values, level (where the ramp starts at alpha 0), level2
//                   (where it reaches `opacity`), color, flags ABOVE
//   HLINE           level, color, width, line_style, flags AXIS_LABEL, text
//   RECT            t0, t1, y0 (top price), y1 (bottom price), color (fill),
//                   color2 (border), width (border px, 0 = none), line_style
//   TEXT            text, color, font_size, y0 (center price), and a span
//                   [t0, t1] it belongs to: drawn ending at t1 inside the span,
//                   or starting at t2 when t2 != 0 and the label fits there.
//                   Skipped when the span is entirely off screen.
//
// `shift_slots` draws a series that many candle slots right of the bar it was
// computed on (negative = left), running past the newest candle into empty
// time as needed. `line_style` is 0 solid, 1 dotted, 2 dashed. Every pointer
// is copied by the setter.
typedef struct VroomPrimitive {
    int32_t        kind;
    const double*  values;
    const double*  values2;
    size_t         count;   // length of values (and values2)
    const uint8_t* breaks;  // LINE: non-zero lifts the pen before that index; may be NULL
    int32_t        shift_slots;
    uint32_t       color;
    uint32_t       color2;
    uint32_t       color3;
    uint32_t       color4;
    float          width;
    float          opacity;
    int32_t        line_style;
    double         level;
    double         level2;
    int32_t        flags;  // VroomPrimitiveFlags
    int64_t        t0;
    int64_t        t1;
    int64_t        t2;
    double         y0;
    double         y1;
    float          font_size;  // TEXT px; <= 0 follows VROOM_FLOAT_AXIS_FONT_SIZE_PX
    const char*    text;       // UTF-8; may be NULL
} VroomPrimitive;

// Where a price-pane layer sits in the z-order. Sub-pane layers ignore it and
// draw in the order they were set.
typedef enum {
    VROOM_LAYER_UNDER_CANDLES = 0,  // behind the candles, over the volume bars
    VROOM_LAYER_OVER_CANDLES = 1,   // over the candles, under the drawings
    VROOM_LAYER_LABELS = 2,         // over the axis labels and price badge
} VroomLayerSlot;

typedef struct VroomLayer {
    const char*           id;    // UTF-8, copied; set_layer replaces a layer by id
    const char*           pane;  // target VroomPane id; NULL/empty = the price pane
    int32_t               slot;  // VroomLayerSlot
    // Empty candle slots this layer needs past the newest bar (a forward-shifted
    // series). The default framing reserves the largest across all layers, and
    // a layer that raises it pulls the view forward to show them.
    int32_t               future_slots;
    const VroomPrimitive* primitives;
    size_t                count;
} VroomLayer;

// Replaces the sub-pane stack. A pane keeps its user y-zoom across calls as
// long as its id survives. Pass count 0 to remove every pane.
void vroom_chart_set_panes(VroomChart* chart, const VroomPane* panes, size_t count);

// Adds the layer, or replaces the one with the same id in place (so it keeps
// its position in the z-order).
void vroom_chart_set_layer(VroomChart* chart, const VroomLayer* layer);

// Removes the layer with this id. No-op when there is none.
void vroom_chart_remove_layer(VroomChart* chart, const char* id);

// Removes every layer.
void vroom_chart_clear_layers(VroomChart* chart);

// ---- Rendering ------------------------------------------------------------

void vroom_chart_draw(VroomChart* chart, SkCanvas* canvas);

// True while any axis-label fade is still animating. Hosts that drive their own
// redraw loop (e.g. the web WASM build) poll this to know when to keep ticking.
bool vroom_chart_is_animating(VroomChart* chart);

// ---- Styling --------------------------------------------------------------

void vroom_chart_set_color(VroomChart* chart, VroomColorKey key, uint32_t argb);
void vroom_chart_set_float(VroomChart* chart, VroomFloatKey key, float value);

#ifdef __cplusplus
}  // extern "C"
#endif

#endif  // VROOM_CHART_H
