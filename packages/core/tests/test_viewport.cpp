#include "doctest.h"

#include "viewport.h"
#include <cmath>
#include <initializer_list>
#include <vector>

using vroom::Layout;
using vroom::PriceBounds;
using vroom::IndexRange;

namespace {

// A simple layout with no axis/padding reservations: usable width == width,
// candle area height == height. Individual tests override fields as needed.
Layout make_layout() {
    Layout l{};
    l.width_px = 1000.f;
    l.height_px = 1000.f;
    l.y_axis_width_px = 0.f;
    l.x_axis_height_px = 0.f;
    l.right_padding_px = 0.f;
    l.candle_width_ratio = 1.f;
    l.top_padding_frac = 0.f;
    l.bottom_padding_frac = 0.f;
    return l;
}

// Candle with explicit time + low/high; OHLC/volume default to something sane.
VroomCandle ohlc(int64_t t, double low, double high) {
    return VroomCandle{t, low, high, low, high, 0.0};
}

}  // namespace

// A fading candle draws its wick around its body, never through it.
TEST_CASE("wick_runs_outside_body") {
    SUBCASE("a wick out both ends splits at the body") {
        const auto r = vroom::wick_runs_outside_body(10.f, 90.f, 40.f, 60.f, 0.f);
        CHECK(r.above_top == 10.f);
        CHECK(r.above_bottom == 40.f);
        CHECK(r.below_top == 60.f);
        CHECK(r.below_bottom == 90.f);
    }
    SUBCASE("round caps stop short of the body by their reach") {
        const auto r = vroom::wick_runs_outside_body(10.f, 90.f, 40.f, 60.f, 1.f);
        CHECK(r.above_bottom == 39.f);
        CHECK(r.below_top == 61.f);
    }
    SUBCASE("a wick inside the body leaves nothing to draw") {
        const auto r = vroom::wick_runs_outside_body(45.f, 55.f, 40.f, 60.f, 0.f);
        CHECK(r.above_top >= r.above_bottom);
        CHECK(r.below_top >= r.below_bottom);
    }
    SUBCASE("a wick on one side only keeps that side") {
        const auto r = vroom::wick_runs_outside_body(10.f, 50.f, 40.f, 60.f, 0.f);
        CHECK(r.above_top < r.above_bottom);
        CHECK(r.below_top >= r.below_bottom);
    }
}

TEST_CASE("plot_right gives the gutter back as the y-axis fades out") {
    Layout l = make_layout();
    l.y_axis_width_px = 60.f;
    l.right_padding_px = 10.f;
    l.y_axis_opacity = 1.f;
    CHECK(vroom::plot_right(l) == doctest::Approx(930.f));
    l.y_axis_opacity = 0.f;
    l.y_axis_width_px = 0.f;
    CHECK(vroom::plot_right(l) == doctest::Approx(l.width_px));
}

TEST_CASE("candle_body_width") {
    Layout l = make_layout();

    SUBCASE("degenerate args return 0") {
        CHECK(vroom::candle_body_width(l, 0, 100) == 0.f);
        CHECK(vroom::candle_body_width(l, -1, 100) == 0.f);
        CHECK(vroom::candle_body_width(l, 1000, 0) == 0.f);
        CHECK(vroom::candle_body_width(l, 1000, -5) == 0.f);
    }

    SUBCASE("known geometry") {
        // usable = 1000, slot = 1000 * 100/1000 = 100, body = 100 * ratio(1)
        CHECK(vroom::candle_body_width(l, 1000, 100) == doctest::Approx(100.f));
    }

    SUBCASE("subtracts y-axis and right padding from usable width") {
        l.y_axis_width_px = 80.f;
        l.right_padding_px = 20.f;  // usable = 900
        // slot = 900 * 100/1000 = 90
        CHECK(vroom::candle_body_width(l, 1000, 100) == doctest::Approx(90.f));
    }

    SUBCASE("respects candle_width_ratio") {
        l.candle_width_ratio = 0.5f;
        CHECK(vroom::candle_body_width(l, 1000, 100) == doctest::Approx(50.f));
    }
}

TEST_CASE("window_for_body_width") {
    Layout l = make_layout();
    l.candle_width_ratio = 0.68f;

    SUBCASE("degenerate args return 0") {
        CHECK(vroom::window_for_body_width(l, 0, 6) == 0);
        CHECK(vroom::window_for_body_width(l, 86'400'000, 0) == 0);
        CHECK(vroom::window_for_body_width(l, 86'400'000, -1) == 0);
        l.width_px = 0.f;
        CHECK(vroom::window_for_body_width(l, 86'400'000, 6) == 0);
    }

    SUBCASE("inverts candle_body_width") {
        l = make_layout();
        l.candle_width_ratio = 0.68f;
        const int64_t dur = 86'400'000;
        const int64_t window = vroom::window_for_body_width(l, dur, 6.0);
        CHECK(vroom::candle_body_width(l, window, dur) ==
              doctest::Approx(6.f).epsilon(0.01));
    }

    SUBCASE("does not consult a data span — short series keep target body width") {
        // 1100px chart, 6px body, daily candles: window is ~125 days, far
        // longer than a 9-candle / 8-day series. Width wins; empty left.
        l = make_layout();
        l.width_px = 1100.f;
        l.candle_width_ratio = 0.68f;
        const int64_t dur = 86'400'000;
        const int64_t window = vroom::window_for_body_width(l, dur, 6.0);
        CHECK(window > 8 * dur);
    }
}

TEST_CASE("clamp_shifted_time_window") {
    constexpr int64_t kDay = 86'400'000;
    const int64_t first = 0;
    const int64_t last = 8 * kDay;       // 9 daily candles
    const int64_t dur = kDay;
    const int64_t data_extent = last + dur - first;  // 9 days
    const int64_t window = 140 * kDay;
    const int64_t max_future = (window * 3) / 4;     // 105 days

    SUBCASE("dense series: start cannot precede the first candle") {
        const int64_t dense_window = 5 * kDay;
        const auto w = vroom::clamp_shifted_time_window(
            -kDay, 4 * kDay, first, last, dur, (dense_window * 3) / 4);
        CHECK(w.start_ms == first);
        CHECK(w.end_ms - w.start_ms == dense_window);
    }

    SUBCASE("dense series: future cap still pins the right edge") {
        const int64_t dense_window = 5 * kDay;
        const int64_t cap = (dense_window * 3) / 4;
        const auto w = vroom::clamp_shifted_time_window(
            10 * kDay, 15 * kDay, first, last, dur, cap);
        CHECK(w.end_ms == last + cap);
        CHECK(w.end_ms - w.start_ms == dense_window);
    }

    SUBCASE("wide window: a small pan does not pin start to the first candle") {
        // The reported latch: start is ~132 days before first, end on last.
        const int64_t start = last - window;
        const int64_t end = last;
        const auto w = vroom::clamp_shifted_time_window(
            start + kDay, end + kDay, first, last, dur, max_future);
        CHECK(w.start_ms == start + kDay);
        CHECK(w.end_ms == end + kDay);
        CHECK(w.start_ms < first);
        CHECK(w.end_ms - w.start_ms == window);
    }

    SUBCASE("wide window: pan into the past is a no-op at the right edge") {
        const int64_t start = last - window;
        const int64_t end = last;
        const auto w = vroom::clamp_shifted_time_window(
            start - kDay, end - kDay, first, last, dur, max_future);
        CHECK(w.end_ms == last);
        CHECK(w.start_ms == last - window);
    }

    SUBCASE("wide window: with no extra future allowance, pan forward is a no-op") {
        const int64_t start = last - window;
        const int64_t end = last;
        const auto w = vroom::clamp_shifted_time_window(
            start + kDay, end + kDay, first, last, dur, 0);
        CHECK(w.end_ms == last);
        CHECK(w.start_ms == start);
    }

    SUBCASE("wide window: the old first-candle pin does not latch") {
        // What the previous clamp did: start = first, end = first + window,
        // which throws ~131 days into the future. The new clamp must not
        // produce that from a right-aligned wide window.
        const int64_t start = last - window;
        const int64_t end = last;
        const auto w = vroom::clamp_shifted_time_window(
            start, end, first, last, dur, max_future);
        CHECK(w.start_ms == start);
        CHECK(w.end_ms == end);
        CHECK(w.end_ms != first + window);
        CHECK(data_extent < window);
    }
}

TEST_CASE("candle_center_x") {
    Layout l = make_layout();

    SUBCASE("degenerate window returns 0") {
        CHECK(vroom::candle_center_x(l, 0, 100, 0, 0) == 0.f);
    }

    SUBCASE("uses the candle period midpoint") {
        // window 1000, duration 100, start 0: candle at t=0 has center 50px.
        CHECK(vroom::candle_center_x(l, 0, 100, 0, 1000) ==
              doctest::Approx(50.f));
        // candle at t=900 -> center_time 950 -> 950px.
        CHECK(vroom::candle_center_x(l, 900, 100, 0, 1000) ==
              doctest::Approx(950.f));
    }

    SUBCASE("a candle centered in the window lands mid-usable") {
        // window 200, duration 100, candle t=50 -> center_time 100 -> frac 0.5.
        CHECK(vroom::candle_center_x(l, 50, 100, 0, 200) ==
              doctest::Approx(500.f));
    }
}

TEST_CASE("axis collapse trades strip extent for plot width") {
    SUBCASE("extent scales linearly and clamps outside 0..1") {
        CHECK(vroom::axis_extent(60.f, 0.f) == doctest::Approx(60.f));
        CHECK(vroom::axis_extent(60.f, 0.25f) == doctest::Approx(45.f));
        CHECK(vroom::axis_extent(60.f, 1.f) == doctest::Approx(0.f));
        CHECK(vroom::axis_extent(60.f, -1.f) == doctest::Approx(60.f));
        CHECK(vroom::axis_extent(60.f, 2.f) == doctest::Approx(0.f));
    }

    SUBCASE("opacity is front-loaded: fully faded at the halfway point") {
        CHECK(vroom::axis_opacity(0.f) == doctest::Approx(1.f));
        CHECK(vroom::axis_opacity(0.25f) == doctest::Approx(0.5f));
        CHECK(vroom::axis_opacity(0.5f) == doctest::Approx(0.f));
        // Text is gone while the strip is still half its width, so a label can
        // never be squeezed into a strip too narrow to hold it.
        CHECK(vroom::axis_extent(60.f, 0.5f) == doctest::Approx(30.f));
        CHECK(vroom::axis_opacity(0.75f) == doctest::Approx(0.f));
        CHECK(vroom::axis_opacity(2.f) == doctest::Approx(0.f));
        CHECK(vroom::axis_opacity(-1.f) == doctest::Approx(1.f));
    }

    SUBCASE("the plot reclaims exactly what the strip gives up") {
        Layout l = make_layout();
        l.y_axis_width_px = 60.f;
        l.right_padding_px = 6.f;
        const float shown = vroom::candle_area_width(l);

        l.y_axis_width_px = vroom::axis_extent(60.f, 1.f);
        CHECK(vroom::candle_area_width(l) == doctest::Approx(shown + 60.f));
        // The gutter survives a hidden axis — it paints as background, so the
        // candles keep a little breathing room at the right edge.
        CHECK(vroom::candle_area_width(l) ==
              doctest::Approx(l.width_px - l.right_padding_px));
    }
}

TEST_CASE("the newest candle fits when the view ends at its slot end") {
    // Realistic reservations: usable = 1000 - 60 - 6 = 934.
    Layout l = make_layout();
    l.y_axis_width_px = 60.f;
    l.right_padding_px = 6.f;
    l.candle_width_ratio = 0.68f;
    const float usable = vroom::candle_area_width(l);

    // 10 candles at t = 0..900, duration 100.
    constexpr int64_t kDur = 100;
    constexpr int64_t kLast = 900;

    SUBCASE("ending at the last candle's time_ms hides it behind the y-axis") {
        // window [0, 900]: the candle draws about its slot midpoint (950), which
        // is past the end of the window entirely.
        const float center = vroom::candle_center_x(l, kLast, kDur, 0, kLast);
        const float half = vroom::candle_body_width(l, kLast, kDur) * 0.5f;
        CHECK(center - half > usable);  // whole body sits under the axis strip
    }

    SUBCASE("ending at the slot end keeps the whole body in the plot area") {
        const int64_t end = kLast + kDur;
        const float center = vroom::candle_center_x(l, kLast, kDur, 0, end);
        const float half = vroom::candle_body_width(l, end, kDur) * 0.5f;
        CHECK(center + half <= usable);
        CHECK(center - half > 0.f);
    }
}

TEST_CASE("snap_x_to_candle") {
    Layout l = make_layout();
    // 10 candles at t = 0,100,...,900; duration 100; window 1000; usable 1000.
    VroomCandle candles[10];
    for (int i = 0; i < 10; ++i) candles[i] = ohlc(i * 100, 1.0, 2.0);

    SUBCASE("no candles returns x unchanged") {
        CHECK(vroom::snap_x_to_candle(l, candles, 0, 100, 0, 1000, 42.f) ==
              42.f);
    }

    SUBCASE("degenerate window returns x unchanged") {
        CHECK(vroom::snap_x_to_candle(l, candles, 10, 100, 0, 0, 42.f) == 42.f);
    }

    SUBCASE("left of first clamps to first candle center") {
        CHECK(vroom::snap_x_to_candle(l, candles, 10, 100, 0, 1000, -50.f) ==
              doctest::Approx(50.f));
    }

    SUBCASE("just past the last candle still snaps to it") {
        // x=965 -> target ~915, within half a period of the last candle
        // (t=900, center 950).
        CHECK(vroom::snap_x_to_candle(l, candles, 10, 100, 0, 1000, 965.f) ==
              doctest::Approx(950.f));
    }

    SUBCASE("past the last candle snaps onto the future grid") {
        // window 2000 leaves empty room past the last candle (t=900). x=550
        // maps to ~t=1100, snapping to the empty future slot at t=1100
        // (center 575) instead of clamping to the last candle.
        CHECK(vroom::snap_x_to_candle(l, candles, 10, 100, 0, 2000, 550.f) ==
              doctest::Approx(575.f));
    }

    SUBCASE("snaps to the nearer of two candles") {
        // x=140 -> target 140 -> key 90, closer to candle t=100 (center 150).
        CHECK(vroom::snap_x_to_candle(l, candles, 10, 100, 0, 1000, 140.f) ==
              doctest::Approx(150.f));
        // x=90 -> target 90 -> key 40, closer to candle t=0 (center 50).
        CHECK(vroom::snap_x_to_candle(l, candles, 10, 100, 0, 1000, 90.f) ==
              doctest::Approx(50.f));
    }
}

TEST_CASE("time_at_x / x_at_time (free drawing-endpoint mapping)") {
    Layout l = make_layout();  // usable = 1000px

    SUBCASE("x_at_time maps linearly across the window") {
        // window 1000 starting at 0: t=0 -> 0px, t=500 -> 500px, t=1000 -> 1000px.
        CHECK(vroom::x_at_time(l, 0, 1000, 0) == doctest::Approx(0.f));
        CHECK(vroom::x_at_time(l, 0, 1000, 500) == doctest::Approx(500.f));
        CHECK(vroom::x_at_time(l, 0, 1000, 1000) == doctest::Approx(1000.f));
    }

    SUBCASE("time_at_x is the inverse of x_at_time") {
        CHECK(vroom::time_at_x(l, 0, 1000, 0.f) == 0);
        CHECK(vroom::time_at_x(l, 0, 1000, 500.f) == 500);
        CHECK(vroom::time_at_x(l, 0, 1000, 1000.f) == 1000);
    }

    SUBCASE("honors a non-zero visible start") {
        CHECK(vroom::x_at_time(l, 1000, 1000, 1500) == doctest::Approx(500.f));
        CHECK(vroom::time_at_x(l, 1000, 1000, 500.f) == 1500);
    }

    SUBCASE("subtracts y-axis and right padding from usable width") {
        l.y_axis_width_px = 80.f;
        l.right_padding_px = 20.f;  // usable = 900
        CHECK(vroom::x_at_time(l, 0, 900, 900) == doctest::Approx(900.f));
        CHECK(vroom::time_at_x(l, 0, 900, 900.f) == 900);
    }

    SUBCASE("round-trips for assorted times") {
        for (int64_t t : {0, 137, 500, 813, 1000}) {
            const float x = vroom::x_at_time(l, 0, 1000, t);
            CHECK(vroom::time_at_x(l, 0, 1000, x) == t);
        }
    }

    SUBCASE("degenerate window/usable falls back to the visible start") {
        CHECK(vroom::time_at_x(l, 42, 0, 500.f) == 42);
        Layout z = make_layout();
        z.width_px = 0.f;  // usable <= 0
        CHECK(vroom::time_at_x(z, 42, 1000, 500.f) == 42);
        CHECK(vroom::x_at_time(z, 0, 0, 100) == 0.f);
    }
}

TEST_CASE("snap_index_to_candle") {
    Layout l = make_layout();
    // 10 candles at t = 0,100,...,900; duration 100; window 1000; usable 1000.
    VroomCandle candles[10];
    for (int i = 0; i < 10; ++i) candles[i] = ohlc(i * 100, 1.0, 2.0);

    SUBCASE("left of first clamps to index 0") {
        CHECK(vroom::snap_index_to_candle(l, candles, 10, 100, 0, 1000, -50.f) ==
              0u);
    }

    SUBCASE("right of last clamps to the final index") {
        CHECK(vroom::snap_index_to_candle(l, candles, 10, 100, 0, 1000,
                                          2000.f) == 9u);
    }

    SUBCASE("returns the nearer of two candle indices") {
        // x=140 -> key 90, nearer to candle t=100 (index 1).
        CHECK(vroom::snap_index_to_candle(l, candles, 10, 100, 0, 1000, 140.f) ==
              1u);
        // x=90 -> key 40, nearer to candle t=0 (index 0).
        CHECK(vroom::snap_index_to_candle(l, candles, 10, 100, 0, 1000, 90.f) ==
              0u);
    }
}

TEST_CASE("snap_to_slot") {
    Layout l = make_layout();
    // 10 candles at t = 0,100,...,900; duration 100; usable 1000.
    VroomCandle candles[10];
    for (int i = 0; i < 10; ++i) candles[i] = ohlc(i * 100, 1.0, 2.0);

    SUBCASE("over a real candle reports the candle and its index") {
        // x=140 -> key 90, nearest real candle is t=100 (index 1).
        auto r = vroom::snap_to_slot(l, candles, 10, 100, 0, 1000, 140.f);
        CHECK(r.has_candle == true);
        CHECK(r.index == 1u);
        CHECK(r.time_ms == 100);
    }

    SUBCASE("left of first clamps to the first candle") {
        auto r = vroom::snap_to_slot(l, candles, 10, 100, 0, 1000, -50.f);
        CHECK(r.has_candle == true);
        CHECK(r.index == 0u);
        CHECK(r.time_ms == 0);
    }

    SUBCASE("just past the last candle still resolves to it") {
        // x=965 -> key ~915, within half a period of the last candle (t=900).
        auto r = vroom::snap_to_slot(l, candles, 10, 100, 0, 1000, 965.f);
        CHECK(r.has_candle == true);
        CHECK(r.index == 9u);
        CHECK(r.time_ms == 900);
    }

    SUBCASE("beyond the last candle snaps to an empty future slot") {
        // window 2000 leaves room past the last candle. x=550 -> key ~1050,
        // snapping to the empty grid slot at t=1100 (no candle there).
        auto r = vroom::snap_to_slot(l, candles, 10, 100, 0, 2000, 550.f);
        CHECK(r.has_candle == false);
        CHECK(r.time_ms == 1100);
    }

    SUBCASE("x clamps to the usable width (no off-screen future slots)") {
        // window 2000, x far past the right edge clamps to x=usable (1000),
        // i.e. target time = visible_end (2000) -> key ~1950 -> slot t=1950.
        auto r = vroom::snap_to_slot(l, candles, 10, 100, 0, 2000, 9000.f);
        auto edge = vroom::snap_to_slot(l, candles, 10, 100, 0, 2000, 1000.f);
        CHECK(r.has_candle == false);
        CHECK(r.time_ms == edge.time_ms);
    }
}

TEST_CASE("visible_indices") {
    VroomCandle candles[5];
    for (int i = 0; i < 5; ++i) candles[i] = ohlc(i * 100, 1.0, 2.0);

    SUBCASE("empty returns {0,0}") {
        IndexRange r = vroom::visible_indices(candles, 0, 100, 300);
        CHECK(r.start == 0);
        CHECK(r.end == 0);
    }

    SUBCASE("(0,0) returns the full range") {
        IndexRange r = vroom::visible_indices(candles, 5, 0, 0);
        CHECK(r.start == 0);
        CHECK(r.end == 5);
    }

    SUBCASE("sub-slice is half-open [first,last)") {
        // times 0,100,200,300,400; [100,300] -> indices 1,2,3 -> {1,4}.
        IndexRange r = vroom::visible_indices(candles, 5, 100, 300);
        CHECK(r.start == 1);
        CHECK(r.end == 4);
    }

    SUBCASE("bounds outside the data clamp to the ends") {
        IndexRange r = vroom::visible_indices(candles, 5, -100, 1000);
        CHECK(r.start == 0);
        CHECK(r.end == 5);
    }
}

TEST_CASE("snap_to_fit_slot") {
    Layout l = make_layout();
    constexpr int64_t kDur = 100;

    SUBCASE("contiguous: past the last centered candle stays on it") {
        VroomCandle candles[10];
        for (int i = 0; i < 10; ++i) candles[i] = ohlc(i * 100, 1.0, 2.0);
        // [0,600]: centers 50..550 (0..5) are in view; 6 is centered at 650.
        const IndexRange fit = vroom::fit_indices(candles, 10, 0, 600, kDur);
        REQUIRE(fit.start == 0);
        REQUIRE(fit.end == 6);
        // x=1000 -> key 550, the slot of candle 6 just past the right edge.
        auto r = vroom::snap_to_fit_slot(l, candles, 10, fit, kDur, 0, 600,
                                         1000.f);
        CHECK(r.has_candle == true);
        CHECK(r.index == 5u);
        CHECK(r.time_ms == 500);
    }

    SUBCASE("gap: an empty slot before the next candle stays empty") {
        // Mon..Fri at 0..400, then the next Monday at 700.
        VroomCandle candles[7];
        const int64_t times[7] = {0, 100, 200, 300, 400, 700, 800};
        for (int i = 0; i < 7; ++i) candles[i] = ohlc(times[i], 1.0, 2.0);
        // [100,600]: Tue..Fri (1..4) are centered in view, Monday (750) isn't.
        const IndexRange fit = vroom::fit_indices(candles, 7, 100, 600, kDur);
        REQUIRE(fit.start == 1);
        REQUIRE(fit.end == 5);

        // x=900 -> key 500: Saturday.
        auto sat = vroom::snap_to_fit_slot(l, candles, 7, fit, kDur, 100, 500,
                                           900.f);
        CHECK(sat.has_candle == false);
        CHECK(sat.time_ms == 500);

        // x=1000 -> key 550, nearest slot is Sunday.
        auto sun = vroom::snap_to_fit_slot(l, candles, 7, fit, kDur, 100, 500,
                                           1000.f);
        CHECK(sun.has_candle == false);
        CHECK(sun.time_ms == 600);

        // Over Friday itself still reports Friday, with its full-series index.
        auto fri = vroom::snap_to_fit_slot(l, candles, 7, fit, kDur, 100, 500,
                                           700.f);
        CHECK(fri.has_candle == true);
        CHECK(fri.index == 4u);
        CHECK(fri.time_ms == 400);
    }

    SUBCASE("end of the series: future slots stay empty") {
        VroomCandle candles[4];
        for (int i = 0; i < 4; ++i) candles[i] = ohlc(i * 100, 1.0, 2.0);
        const IndexRange fit = vroom::fit_indices(candles, 4, 0, 600, kDur);
        REQUIRE(fit.end == 4);
        // x=1000 -> key 550, 2.5 slots past the last candle (300) -> 600.
        auto r = vroom::snap_to_fit_slot(l, candles, 4, fit, kDur, 0, 600,
                                         1000.f);
        CHECK(r.has_candle == false);
        CHECK(r.time_ms == 600);
    }

    SUBCASE("empty fit slice") {
        VroomCandle candles[1] = {ohlc(0, 1.0, 2.0)};
        auto r = vroom::snap_to_fit_slot(l, candles, 1, IndexRange{0, 0}, kDur,
                                         0, 600, 500.f);
        CHECK(r.has_candle == false);
        CHECK(r.time_ms == 0);
    }
}

TEST_CASE("draw_indices and fit_indices") {
    // Duration 100: candle i spans [i*100, i*100+100), center at i*100+50.
    VroomCandle candles[5];
    for (int i = 0; i < 5; ++i) candles[i] = ohlc(i * 100, 1.0, 2.0);
    constexpr int64_t kDur = 100;
    const auto draw = [&](int64_t s, int64_t e) {
        return vroom::draw_indices(candles, 5, s, e, kDur);
    };
    const auto fit = [&](int64_t s, int64_t e) {
        return vroom::fit_indices(candles, 5, s, e, kDur);
    };

    SUBCASE("left edge: draw keeps the straddling candle, fit drops it") {
        // [180,330]: only center 250 (2) is inside. Candle 1 (center 150) still
        // covers 180..200 and candle 3 (center 350) reaches back past 330.
        IndexRange d = draw(180, 330);
        CHECK(d.start == 1);
        CHECK(d.end == 4);
        IndexRange f = fit(180, 330);
        CHECK(f.start == 2);
        CHECK(f.end == 3);
    }

    SUBCASE("draw reaches a vertex past each edge for the line") {
        // [120,380]: centers 150, 250, 350 (1..3) are inside, so the line also
        // needs 0 (center 50) and 4 (center 450) to run off both edges.
        IndexRange d = draw(120, 380);
        CHECK(d.start == 0);
        CHECK(d.end == 5);
        IndexRange f = fit(120, 380);
        CHECK(f.start == 1);
        CHECK(f.end == 4);
    }

    SUBCASE("a center exactly on an edge counts as inside") {
        IndexRange f = fit(150, 350);
        CHECK(f.start == 1);
        CHECK(f.end == 4);
        IndexRange d = draw(150, 350);
        CHECK(d.start == 0);
        CHECK(d.end == 5);
    }

    SUBCASE("odd durations place the center exactly") {
        // Duration 101: candle 1's center is 150.5, just past an end of 150.
        IndexRange f = vroom::fit_indices(candles, 5, 1, 150, 101);
        CHECK(f.start == 0);
        CHECK(f.end == 1);
    }

    SUBCASE("both clamp to the data") {
        IndexRange d = draw(-100, 1000);
        CHECK(d.start == 0);
        CHECK(d.end == 5);
        IndexRange f = fit(-100, 1000);
        CHECK(f.start == 0);
        CHECK(f.end == 5);
    }

    SUBCASE("fit falls back to draw when no center is in view") {
        // [210,240] sits inside candle 2's slot, left of its center.
        IndexRange f = fit(210, 240);
        CHECK(f.start == 1);
        CHECK(f.end == 3);
        IndexRange d = draw(210, 240);
        CHECK(d.start == f.start);
        CHECK(d.end == f.end);
    }

    SUBCASE("unframed and empty sentinels") {
        IndexRange all = draw(0, 0);
        CHECK(all.start == 0);
        CHECK(all.end == 5);
        all = fit(0, 0);
        CHECK(all.start == 0);
        CHECK(all.end == 5);
        IndexRange none = vroom::draw_indices(candles, 0, 100, 300, kDur);
        CHECK(none.start == 0);
        CHECK(none.end == 0);
        none = vroom::fit_indices(candles, 0, 100, 300, kDur);
        CHECK(none.start == 0);
        CHECK(none.end == 0);
    }

    SUBCASE("auto-fit ignores a fully off-screen neighbour") {
        // Candle 1 spikes to 100 but its center (150) is left of the window;
        // draw_indices still includes it so the clip can trim it.
        candles[1] = ohlc(100, 1.0, 100.0);
        IndexRange d = draw(180, 330);
        REQUIRE(d.start == 1);
        IndexRange f = fit(180, 330);
        PriceBounds b = vroom::auto_price_bounds(candles + f.start,
                                                 f.end - f.start, false);
        CHECK(b.max < 3.0);
    }
}

TEST_CASE("price_bounds") {
    SUBCASE("empty defaults to {0,1}") {
        PriceBounds b = vroom::price_bounds(nullptr, 0);
        CHECK(b.min == 0.0);
        CHECK(b.max == 1.0);
    }

    SUBCASE("min over lows, max over highs") {
        VroomCandle candles[3] = {
            ohlc(0, 5.0, 15.0),
            ohlc(1, 3.0, 20.0),
            ohlc(2, 8.0, 12.0),
        };
        PriceBounds b = vroom::price_bounds(candles, 3);
        CHECK(b.min == doctest::Approx(3.0));
        CHECK(b.max == doctest::Approx(20.0));
    }
}

TEST_CASE("auto_price_bounds") {
    SUBCASE("empty keeps the {0,1} sentinel unwidened") {
        PriceBounds b = vroom::auto_price_bounds(nullptr, 0, false);
        CHECK(b.min == 0.0);
        CHECK(b.max == 1.0);
    }

    SUBCASE("widens price_bounds about the midpoint by kAutoYZoom") {
        VroomCandle candles[2] = {
            ohlc(0, 10.0, 20.0),
            ohlc(1, 12.0, 30.0),
        };
        // raw bounds {10,30}: mid 20, half 10 -> widened half 15 -> {5,35}
        PriceBounds b = vroom::auto_price_bounds(candles, 2, false);
        CHECK(b.min == doctest::Approx(5.0));
        CHECK(b.max == doctest::Approx(35.0));
    }

    SUBCASE("flat candle collapses to a zero-height range at its price") {
        VroomCandle candles[1] = {ohlc(0, 50.0, 50.0)};
        PriceBounds b = vroom::auto_price_bounds(candles, 1, false);
        CHECK(b.min == doctest::Approx(50.0));
        CHECK(b.max == doctest::Approx(50.0));
    }
}

TEST_CASE("auto_price_bounds with a minimum range ratio") {
    VroomCandle stable[2] = {ohlc(0, 0.9999, 1.0001), ohlc(1, 0.9998, 1.0002)};
    // mid 1.0, floor 0.02 -> {0.99, 1.01} -> x1.5 -> {0.985, 1.015}
    const PriceBounds b = vroom::auto_price_bounds(stable, 2, false, 0.02);
    CHECK(b.min == doctest::Approx(0.985));
    CHECK(b.max == doctest::Approx(1.015));
}

TEST_CASE("step_autoscale_zoom") {
    SUBCASE("multiplies the zoom by the drag step") {
        CHECK(vroom::step_autoscale_zoom(1.0, 1.25) == doctest::Approx(1.25));
        CHECK(vroom::step_autoscale_zoom(2.0, 0.5) == doctest::Approx(1.0));
    }

    SUBCASE("a drag down and the same drag back up land where they started") {
        double z = 1.0;
        for (int i = 0; i < 20; ++i) z = vroom::step_autoscale_zoom(z, 1.1);
        for (int i = 0; i < 20; ++i) z = vroom::step_autoscale_zoom(z, 1.0 / 1.1);
        CHECK(z == doctest::Approx(1.0));
    }

    SUBCASE("stops at the limits") {
        CHECK(vroom::step_autoscale_zoom(1.0, 1e-3) == vroom::kAutoscaleZoomMin);
        CHECK(vroom::step_autoscale_zoom(1.0, 1e6) == vroom::kAutoscaleZoomMax);
        CHECK(vroom::step_autoscale_zoom(vroom::kAutoscaleZoomMin, 0.9) ==
              vroom::kAutoscaleZoomMin);
    }

    SUBCASE("ignores a step that isn't a positive number") {
        CHECK(vroom::step_autoscale_zoom(1.5, 0.0) == 1.5);
        CHECK(vroom::step_autoscale_zoom(1.5, -2.0) == 1.5);
        CHECK(vroom::step_autoscale_zoom(1.5, std::nan("")) == 1.5);
    }
}

TEST_CASE("zoom_auto_fit") {
    const VroomCandle candles[] = {
        {0, 100.0, 110.0, 90.0, 105.0, 1.0},
        {1, 105.0, 120.0, 100.0, 110.0, 1.0},
    };

    SUBCASE("1 is the fit itself") {
        const PriceBounds fit = vroom::auto_price_bounds(candles, 2, false);
        const PriceBounds b = vroom::zoom_auto_fit(fit, 1.0);
        CHECK(b.min == fit.min);
        CHECK(b.max == fit.max);
    }

    SUBCASE("scales the range about its middle") {
        const PriceBounds fit{90.0, 120.0};
        const PriceBounds wide = vroom::zoom_auto_fit(fit, 2.0);
        CHECK(wide.min == doctest::Approx(75.0));
        CHECK(wide.max == doctest::Approx(135.0));
        const PriceBounds tight = vroom::zoom_auto_fit(fit, 0.5);
        CHECK(tight.min == doctest::Approx(97.5));
        CHECK(tight.max == doctest::Approx(112.5));
    }

    SUBCASE("the tightest zoom still holds the candles' low..high") {
        const PriceBounds env = vroom::price_bounds(candles, 2);
        for (const bool log : {false, true}) {
            const PriceBounds b = vroom::zoom_auto_fit(
                vroom::auto_price_bounds(candles, 2, log), vroom::kAutoscaleZoomMin);
            CHECK(b.min < env.min);
            CHECK(b.max > env.max);
        }
    }

    SUBCASE("a log fit scales in log space and stays positive") {
        const PriceBounds fit{1.0, 100.0, true};
        const PriceBounds b = vroom::zoom_auto_fit(fit, 2.0);
        CHECK(b.log);
        CHECK(b.min == doctest::Approx(0.1));
        CHECK(b.max == doctest::Approx(1000.0));
    }

    SUBCASE("leaves an empty range alone") {
        const PriceBounds none{1.0, 1.0};
        const PriceBounds b = vroom::zoom_auto_fit(none, 3.0);
        CHECK(b.min == 1.0);
        CHECK(b.max == 1.0);
    }
}

TEST_CASE("ease_price_bounds") {
    const PriceBounds none{1.0, 0.0};  // no envelope to contain

    SUBCASE("converges onto the target exactly") {
        PriceBounds d{0.0, 100.0};
        const PriceBounds t{20.0, 80.0};
        for (int i = 0; i < 120 && !(d.min == t.min && d.max == t.max); ++i) {
            d = vroom::ease_price_bounds(d, t, none, 1.f / 60.f, true);
        }
        CHECK(d.min == t.min);
        CHECK(d.max == t.max);
    }

    SUBCASE("moves part of the way in one frame") {
        const PriceBounds d{0.0, 100.0};
        const PriceBounds t{20.0, 80.0};
        const PriceBounds b = vroom::ease_price_bounds(d, t, none, 1.f / 60.f, true);
        CHECK(b.min > d.min);
        CHECK(b.min < t.min);
        CHECK(b.max < d.max);
        CHECK(b.max > t.max);
    }

    SUBCASE("is frame-rate independent") {
        const PriceBounds d{0.0, 100.0};
        const PriceBounds t{20.0, 80.0};
        const PriceBounds one = vroom::ease_price_bounds(d, t, none, 0.016f, true);
        const PriceBounds half = vroom::ease_price_bounds(d, t, none, 0.008f, true);
        const PriceBounds two = vroom::ease_price_bounds(half, t, none, 0.008f, true);
        CHECK(two.min == doctest::Approx(one.min).epsilon(1e-4));
        CHECK(two.max == doctest::Approx(one.max).epsilon(1e-4));
    }

    SUBCASE("an edge opening up moves faster than one closing in") {
        // Top expands 100 -> 120, bottom contracts 0 -> 20: same distance.
        const PriceBounds d{0.0, 100.0};
        const PriceBounds t{20.0, 120.0};
        const PriceBounds b = vroom::ease_price_bounds(d, t, none, 1.f / 60.f, true);
        CHECK((b.max - d.max) > (b.min - d.min));
    }

    SUBCASE("always contains the visible envelope") {
        // The target jumps far above the current range; the envelope's high
        // must be on screen on the very first frame.
        const PriceBounds d{0.0, 100.0};
        const PriceBounds t{150.0, 450.0};
        const PriceBounds env{200.0, 400.0};
        const PriceBounds b = vroom::ease_price_bounds(d, t, env, 1.f / 60.f, true);
        CHECK(b.min <= env.min);
        CHECK(b.max >= env.max);
    }

    SUBCASE("snaps without animation, without elapsed time, or when degenerate") {
        const PriceBounds d{0.0, 100.0};
        const PriceBounds t{20.0, 80.0};
        const PriceBounds still = vroom::ease_price_bounds(d, t, none, 0.016f, false);
        CHECK(still.min == t.min);
        CHECK(still.max == t.max);
        const PriceBounds first = vroom::ease_price_bounds(d, t, none, 0.f, true);
        CHECK(first.min == t.min);
        CHECK(first.max == t.max);
        const PriceBounds flat = vroom::ease_price_bounds({5.0, 5.0}, t, none,
                                                          0.016f, true);
        CHECK(flat.min == t.min);
        CHECK(flat.max == t.max);
    }

    SUBCASE("eases in log space and stays positive") {
        const PriceBounds d{1.0, 1000.0, true};
        const PriceBounds t{10.0, 100.0, true};
        const PriceBounds b = vroom::ease_price_bounds(d, t, none, 1.f / 60.f, true);
        CHECK(b.log);
        CHECK(b.min > 1.0);
        CHECK(b.min < 10.0);
        CHECK(b.max < 1000.0);
        CHECK(b.max > 100.0);
        // Symmetric in log space: both edges cover the same share of a decade.
        CHECK(std::log10(b.min) - 0.0 ==
              doctest::Approx(3.0 - std::log10(b.max)).epsilon(1e-6));
    }
}

TEST_CASE("preserve_envelope_bounds") {
    SUBCASE("a halved envelope halves the axis range") {
        PriceBounds axis{0.0, 100.0};
        PriceBounds old_env{40.0, 60.0};  // span 20, mid 50 -> t = 0.5
        PriceBounds new_env{45.0, 55.0};  // span 10, mid 50
        PriceBounds b = vroom::preserve_envelope_bounds(axis, old_env, new_env);
        CHECK(b.min == doctest::Approx(25.0));
        CHECK(b.max == doctest::Approx(75.0));
    }

    SUBCASE("a doubled envelope doubles the axis range") {
        PriceBounds axis{0.0, 100.0};
        PriceBounds old_env{45.0, 55.0};  // span 10, mid 50 -> t = 0.5
        PriceBounds new_env{40.0, 60.0};  // span 20
        PriceBounds b = vroom::preserve_envelope_bounds(axis, old_env, new_env);
        CHECK(b.min == doctest::Approx(-50.0));
        CHECK(b.max == doctest::Approx(150.0));
    }

    SUBCASE("keeps the envelope's pixel height and position") {
        Layout l = make_layout();  // 1000px draw band, no padding
        PriceBounds axis{0.0, 100.0};
        PriceBounds old_env{70.0, 90.0};  // off-center, near the top
        PriceBounds new_env{20.0, 25.0};  // tighter and much lower
        const float old_top = vroom::price_to_y(l, axis, old_env.max);
        const float old_bot = vroom::price_to_y(l, axis, old_env.min);
        PriceBounds b = vroom::preserve_envelope_bounds(axis, old_env, new_env);
        CHECK(vroom::price_to_y(l, b, new_env.max) == doctest::Approx(old_top));
        CHECK(vroom::price_to_y(l, b, new_env.min) == doctest::Approx(old_bot));
    }

    SUBCASE("an unchanged envelope is the identity") {
        PriceBounds axis{10.0, 20.0};
        PriceBounds env{12.0, 18.0};
        PriceBounds b = vroom::preserve_envelope_bounds(axis, env, env);
        CHECK(b.min == doctest::Approx(10.0));
        CHECK(b.max == doctest::Approx(20.0));
    }

    SUBCASE("degenerate spans return the axis unchanged") {
        PriceBounds axis{0.0, 100.0};
        PriceBounds env{40.0, 60.0};
        PriceBounds flat{50.0, 50.0};

        PriceBounds no_old = vroom::preserve_envelope_bounds(axis, flat, env);
        CHECK(no_old.min == doctest::Approx(0.0));
        CHECK(no_old.max == doctest::Approx(100.0));

        PriceBounds no_new = vroom::preserve_envelope_bounds(axis, env, flat);
        CHECK(no_new.min == doctest::Approx(0.0));
        CHECK(no_new.max == doctest::Approx(100.0));

        PriceBounds flat_axis = vroom::preserve_envelope_bounds(flat, env, env);
        CHECK(flat_axis.min == doctest::Approx(50.0));
        CHECK(flat_axis.max == doctest::Approx(50.0));
    }
}

TEST_CASE("price_to_y") {
    Layout l = make_layout();  // candle area = full 1000px height, no padding
    PriceBounds b{0.0, 100.0};

    SUBCASE("inverted: high price -> small y, low price -> large y") {
        CHECK(vroom::price_to_y(l, b, 100.0) == doctest::Approx(0.f));
        CHECK(vroom::price_to_y(l, b, 0.0) == doctest::Approx(1000.f));
        CHECK(vroom::price_to_y(l, b, 50.0) == doctest::Approx(500.f));
    }

    SUBCASE("zero range returns the vertical midpoint") {
        PriceBounds flat{50.0, 50.0};
        CHECK(vroom::price_to_y(l, flat, 50.0) == doctest::Approx(500.f));
    }

    SUBCASE("honors top/bottom padding fractions") {
        l.top_padding_frac = 0.1f;
        l.bottom_padding_frac = 0.1f;  // draw band 100..900
        CHECK(vroom::price_to_y(l, b, 100.0) == doctest::Approx(100.f));
        CHECK(vroom::price_to_y(l, b, 0.0) == doctest::Approx(900.f));
    }

    SUBCASE("reserves the x-axis strip from the candle area") {
        l.x_axis_height_px = 200.f;  // candle area = 800px
        CHECK(vroom::price_to_y(l, b, 0.0) == doctest::Approx(800.f));
        CHECK(vroom::price_to_y(l, b, 100.0) == doctest::Approx(0.f));
    }
}

TEST_CASE("price_fraction / y_at_fraction") {
    Layout l = make_layout();  // candle area = full 1000px height, no padding

    SUBCASE("fractions land on the band bottom / middle / top") {
        CHECK(vroom::y_at_fraction(l, 0.0) == doctest::Approx(1000.f));
        CHECK(vroom::y_at_fraction(l, 0.5) == doctest::Approx(500.f));
        CHECK(vroom::y_at_fraction(l, 1.0) == doctest::Approx(0.f));
    }

    SUBCASE("honors padding and the x-axis strip like price_to_y") {
        l.top_padding_frac = 0.1f;
        l.bottom_padding_frac = 0.1f;
        l.x_axis_height_px = 200.f;  // candle area 800 -> band 80..720
        CHECK(vroom::y_at_fraction(l, 0.0) == doctest::Approx(720.f));
        CHECK(vroom::y_at_fraction(l, 1.0) == doctest::Approx(80.f));
    }

    SUBCASE("fraction_at_y inverts y_at_fraction, padding included") {
        l.top_padding_frac = 0.1f;
        l.bottom_padding_frac = 0.1f;
        l.x_axis_height_px = 200.f;
        for (double f : {-0.2, 0.0, 0.3, 1.0, 1.4}) {
            CHECK(vroom::fraction_at_y(l, vroom::y_at_fraction(l, f)) ==
                  doctest::Approx(f));
        }
    }

    SUBCASE("price_fraction maps min/mid/max to 0/0.5/1") {
        PriceBounds b{10.0, 30.0};
        CHECK(vroom::price_fraction(b, 10.0) == doctest::Approx(0.0));
        CHECK(vroom::price_fraction(b, 20.0) == doctest::Approx(0.5));
        CHECK(vroom::price_fraction(b, 30.0) == doctest::Approx(1.0));
    }

    SUBCASE("degenerate range collapses to the band midpoint") {
        PriceBounds flat{50.0, 50.0};
        CHECK(vroom::price_fraction(flat, 50.0) == doctest::Approx(0.5));
        CHECK(vroom::price_fraction(flat, 999.0) == doctest::Approx(0.5));
    }

    SUBCASE("composes back into price_to_y") {
        l.top_padding_frac = 0.08f;
        l.bottom_padding_frac = 0.12f;
        for (const PriceBounds b : {PriceBounds{0.0, 100.0},
                                    PriceBounds{-5.0, 5.0},
                                    PriceBounds{54000.0, 61000.0},
                                    PriceBounds{50.0, 50.0}}) {
            for (const double p : {-20.0, 0.0, 49.5, 50.0, 55000.0, 120.0}) {
                CHECK(vroom::y_at_fraction(l, vroom::price_fraction(b, p)) ==
                      doctest::Approx(vroom::price_to_y(l, b, p)));
            }
        }
    }
}

TEST_CASE("y_to_price") {
    Layout l = make_layout();  // candle area = full 1000px height, no padding
    PriceBounds b{0.0, 100.0};

    SUBCASE("inverts price_to_y: small y -> high price, large y -> low price") {
        CHECK(vroom::y_to_price(l, b, 0.f) == doctest::Approx(100.0));
        CHECK(vroom::y_to_price(l, b, 1000.f) == doctest::Approx(0.0));
        CHECK(vroom::y_to_price(l, b, 500.f) == doctest::Approx(50.0));
    }

    SUBCASE("round-trips with price_to_y") {
        for (double price : {0.0, 12.5, 50.0, 87.3, 100.0}) {
            const float y = vroom::price_to_y(l, b, price);
            CHECK(vroom::y_to_price(l, b, y) == doctest::Approx(price));
        }
    }

    SUBCASE("zero range returns bounds.min") {
        PriceBounds flat{50.0, 50.0};
        CHECK(vroom::y_to_price(l, flat, 500.f) == doctest::Approx(50.0));
    }

    SUBCASE("honors top/bottom padding fractions") {
        l.top_padding_frac = 0.1f;
        l.bottom_padding_frac = 0.1f;  // draw band 100..900
        CHECK(vroom::y_to_price(l, b, 100.f) == doctest::Approx(100.0));
        CHECK(vroom::y_to_price(l, b, 900.f) == doctest::Approx(0.0));
    }
}

TEST_CASE("log price scale mapping") {
    Layout l = make_layout();  // 1000px band, no padding
    const PriceBounds b{10.0, 1000.0, true};

    SUBCASE("equal ratios take equal vertical distance") {
        CHECK(vroom::price_to_y(l, b, 10.0) == doctest::Approx(1000.f));
        CHECK(vroom::price_to_y(l, b, 100.0) == doctest::Approx(500.f));
        CHECK(vroom::price_to_y(l, b, 1000.0) == doctest::Approx(0.f));
        const float d1 = vroom::price_to_y(l, b, 20.0) - vroom::price_to_y(l, b, 40.0);
        const float d2 = vroom::price_to_y(l, b, 200.0) - vroom::price_to_y(l, b, 400.0);
        CHECK(d1 == doctest::Approx(d2));
    }

    SUBCASE("y_to_price inverts price_to_y") {
        for (double price : {10.0, 13.7, 100.0, 512.0, 1000.0}) {
            const float y = vroom::price_to_y(l, b, price);
            CHECK(vroom::y_to_price(l, b, y) == doctest::Approx(price).epsilon(1e-5));
        }
    }

    SUBCASE("price_at_fraction inverts price_fraction") {
        CHECK(vroom::price_fraction(b, 100.0) == doctest::Approx(0.5));
        CHECK(vroom::price_at_fraction(b, 0.5) == doctest::Approx(100.0));
    }

    SUBCASE("non-positive prices clamp instead of producing NaN") {
        const double f = vroom::price_fraction(b, 0.0);
        CHECK(std::isfinite(f));
        CHECK(f < 0.0);
    }

    SUBCASE("linear bounds are unaffected by the helpers") {
        const PriceBounds lin{0.0, 100.0};
        CHECK(vroom::price_at_fraction(lin, 0.25) == doctest::Approx(25.0));
        const PriceBounds s = vroom::shift_scaled(lin, 0.1);
        CHECK(s.min == doctest::Approx(10.0));
        CHECK(s.max == doctest::Approx(110.0));
    }
}

TEST_CASE("log price scale bounds") {
    SUBCASE("auto_price_bounds widens symmetrically in log space") {
        VroomCandle candles[2] = {ohlc(0, 100.0, 100.0), ohlc(1, 400.0, 400.0)};
        const PriceBounds b = vroom::auto_price_bounds(candles, 2, true);
        CHECK(b.log);
        CHECK(b.min > 0.0);
        // Geometric midpoint stays at 200; each side widens by the same ratio.
        CHECK(std::sqrt(b.min * b.max) == doctest::Approx(200.0));
        CHECK(b.max / 400.0 == doctest::Approx(100.0 / b.min));
    }

    SUBCASE("auto bounds stay positive for a range reaching near zero") {
        VroomCandle candles[1] = {ohlc(0, 0.01, 50.0)};
        const PriceBounds b = vroom::auto_price_bounds(candles, 1, true);
        CHECK(b.min > 0.0);
        CHECK(b.min < 0.01);
    }

    SUBCASE("shift_scaled pans by a constant ratio") {
        const PriceBounds b{10.0, 1000.0, true};
        const PriceBounds s = vroom::shift_scaled(b, 0.5);  // +1 decade
        CHECK(s.min == doctest::Approx(100.0));
        CHECK(s.max == doctest::Approx(10000.0));
        CHECK(s.log);
    }

    SUBCASE("rescale_scaled keeps the anchor price fixed") {
        const PriceBounds b{10.0, 1000.0, true};
        const PriceBounds top = vroom::rescale_scaled(b, 0.5, 1.0);
        CHECK(top.max == doctest::Approx(1000.0));
        CHECK(top.min == doctest::Approx(100.0));
        const PriceBounds mid = vroom::rescale_scaled(b, 2.0, 0.5);
        CHECK(std::sqrt(mid.min * mid.max) == doctest::Approx(100.0));
        CHECK(mid.max == doctest::Approx(10000.0));
    }

    SUBCASE("preserve_envelope_bounds works in log space") {
        const PriceBounds axis{10.0, 1000.0, true};
        const PriceBounds out = vroom::preserve_envelope_bounds(
            axis, {50.0, 200.0}, {50.0, 200.0});
        CHECK(out.min == doctest::Approx(10.0));
        CHECK(out.max == doctest::Approx(1000.0));
        CHECK(out.log);
    }
}

TEST_CASE("price_ticks") {
    std::vector<double> ticks;

    SUBCASE("linear: evenly spaced nice multiples, ascending") {
        vroom::price_ticks({0.0, 100.0}, 550.f, 64, ticks);
        REQUIRE(ticks.size() >= 2);
        const double step = ticks[1] - ticks[0];
        for (size_t i = 1; i < ticks.size(); ++i) {
            CHECK(ticks[i] - ticks[i - 1] == doctest::Approx(step));
        }
        CHECK(ticks.front() >= 0.0);
        CHECK(ticks.back() <= 100.0);
    }

    SUBCASE("log: in range, descending, with a minimum pixel gap") {
        const PriceBounds b{1'000.0, 100'000.0, true};
        const float h = 600.f;
        vroom::price_ticks(b, h, 64, ticks);
        REQUIRE(ticks.size() >= 3);
        Layout l = make_layout();
        l.height_px = h;
        for (size_t i = 0; i < ticks.size(); ++i) {
            CHECK(ticks[i] >= b.min);
            CHECK(ticks[i] <= b.max);
            if (i > 0) {
                CHECK(ticks[i] < ticks[i - 1]);
                const float gap = vroom::price_to_y(l, b, ticks[i]) -
                                  vroom::price_to_y(l, b, ticks[i - 1]);
                CHECK(gap >= vroom::kLogTickMinGapPx - 0.5f);
            }
        }
    }

    SUBCASE("log: the interval shrinks toward the bottom of the band") {
        vroom::price_ticks({1'000.0, 100'000.0, true}, 600.f, 64, ticks);
        REQUIRE(ticks.size() >= 4);
        const double top_step = ticks[0] - ticks[1];
        const double bottom_step = ticks[ticks.size() - 2] - ticks.back();
        CHECK(bottom_step < top_step);
    }

    SUBCASE("a minimum interval coarsens the ticks") {
        vroom::price_ticks({0.985, 1.015}, 550.f, 64, ticks, 0.01);
        CHECK(ticks.size() == 3);
    }

    SUBCASE("respects max_count and degenerate inputs") {
        vroom::price_ticks({1.0, 1'000'000.0, true}, 600.f, 3, ticks);
        CHECK(ticks.size() <= 3);
        vroom::price_ticks({5.0, 5.0, true}, 600.f, 64, ticks);
        CHECK(ticks.empty());
        vroom::price_ticks({1.0, 10.0, true}, 0.f, 64, ticks);
        CHECK(ticks.empty());
    }
}

TEST_CASE("price_label_interval") {
    SUBCASE("linear matches the range-based pick") {
        CHECK(vroom::price_label_interval({0.0, 100.0}, 550.f) ==
              doctest::Approx(vroom::price_label_interval({200.0, 300.0}, 550.f)));
    }
    SUBCASE("log uses the finest (bottom-of-band) density") {
        const double low = vroom::price_label_interval({1.0, 1000.0, true}, 550.f);
        const double high = vroom::price_label_interval({100.0, 100'000.0, true}, 550.f);
        CHECK(low < high);
    }
}

TEST_CASE("interval_morph_is_fade") {
    SUBCASE("0 is the slot-lerp transform") {
        CHECK_FALSE(vroom::interval_morph_is_fade(0));
    }
    SUBCASE("nonzero is the fade-out then fade-in path") {
        CHECK(vroom::interval_morph_is_fade(1));
        CHECK(vroom::interval_morph_is_fade(2));
    }
}

// A live tick restarts the morph before the previous one has landed, so the
// fresh capture is rewritten to begin from the shape on screen. Getting this
// wrong shows up as the in-progress bar snapping back on every tick.
TEST_CASE("blend_candle_snapshots resumes from the interrupted shape") {
    using vroom::CandleSnapshot;
    // Slot 0 sat at 0.2 and was on its way to 0.6 when the next tick landed.
    const CandleSnapshot interrupted{0.9f, 0.2f, 0.2f, 0.2f, 0.2f, true};
    CandleSnapshot fresh{0.9f, 0.6f, 0.6f, 0.6f, 0.6f, false};

    SUBCASE("halfway through, the capture starts from the midpoint") {
        vroom::blend_candle_snapshots(&fresh, 1, &interrupted, 1, 0.5f);
        CHECK(fresh.open == doctest::Approx(0.4f));
        CHECK(fresh.high == doctest::Approx(0.4f));
        CHECK(fresh.low == doctest::Approx(0.4f));
        CHECK(fresh.close == doctest::Approx(0.4f));
    }

    SUBCASE("a tick landing immediately keeps the older shape whole") {
        vroom::blend_candle_snapshots(&fresh, 1, &interrupted, 1, 0.f);
        CHECK(fresh.close == doctest::Approx(0.2f));
    }

    SUBCASE("a tick landing after the morph settled leaves the fresh capture") {
        vroom::blend_candle_snapshots(&fresh, 1, &interrupted, 1, 1.f);
        CHECK(fresh.close == doctest::Approx(0.6f));
    }

    SUBCASE("direction comes from the fresh capture, which is never blended") {
        // Only read for a slot a later update drops, where the newer answer is
        // the right one — and a bool has no midpoint to lerp to anyway.
        vroom::blend_candle_snapshots(&fresh, 1, &interrupted, 1, 0.5f);
        CHECK(fresh.bull == false);
    }
}

TEST_CASE("blend_candle_snapshots pairs from the right edge") {
    using vroom::CandleSnapshot;
    // Slot 0 is the newest in both, so a window holding one fewer bar than the
    // previous capture drops the oldest — not the bar being ticked.
    const CandleSnapshot interrupted[2] = {{0.9f, 0.2f, 0.2f, 0.2f, 0.2f, true},
                                           {0.8f, 0.2f, 0.2f, 0.2f, 0.2f, true}};
    CandleSnapshot fresh[3] = {{0.9f, 0.6f, 0.6f, 0.6f, 0.6f, true},
                               {0.8f, 0.6f, 0.6f, 0.6f, 0.6f, true},
                               {0.7f, 0.6f, 0.6f, 0.6f, 0.6f, true}};

    vroom::blend_candle_snapshots(fresh, 3, interrupted, 2, 0.5f);

    CHECK(fresh[0].close == doctest::Approx(0.4f));
    CHECK(fresh[1].close == doctest::Approx(0.4f));
    // No counterpart: it is already where it belongs, so it stays put.
    CHECK(fresh[2].close == doctest::Approx(0.6f));
}

TEST_CASE("blend_candle_snapshots tolerates an absent capture") {
    using vroom::CandleSnapshot;
    CandleSnapshot fresh{0.9f, 0.6f, 0.6f, 0.6f, 0.6f, true};
    vroom::blend_candle_snapshots(&fresh, 1, nullptr, 0, 0.5f);
    CHECK(fresh.close == doctest::Approx(0.6f));
}

TEST_CASE("infer_candle_duration: median of the leading intervals") {
    constexpr int64_t kStep = 300'000;
    std::vector<VroomCandle> c;
    for (int i = 0; i < 20; ++i) c.push_back(ohlc(i * kStep, 1.0, 2.0));
    CHECK(vroom::infer_candle_duration(c.data(), c.size()) == kStep);

    SUBCASE("a leading gap doesn't set it") {
        c.erase(c.begin() + 1);
        CHECK(vroom::infer_candle_duration(c.data(), c.size()) == kStep);
    }
    SUBCASE("a repeated first timestamp doesn't set it") {
        c.insert(c.begin() + 1, c.front());
        CHECK(vroom::infer_candle_duration(c.data(), c.size()) == kStep);
    }
    SUBCASE("too few candles to infer") {
        CHECK(vroom::infer_candle_duration(c.data(), 1) == 0);
        CHECK(vroom::infer_candle_duration(nullptr, 0) == 0);
    }
    SUBCASE("two candles sharing a timestamp") {
        std::vector<VroomCandle> dup{ohlc(0, 1.0, 2.0), ohlc(0, 1.0, 2.0)};
        CHECK(vroom::infer_candle_duration(dup.data(), dup.size()) == 0);
    }
}

namespace {
std::vector<VroomCandle> flat_bars(std::size_t n, int64_t step) {
    std::vector<VroomCandle> out;
    for (std::size_t i = 0; i < n; ++i) {
        out.push_back(VroomCandle{static_cast<int64_t>(i) * step, 1, 1, 1, 1, 0});
    }
    return out;
}
}  // namespace

TEST_CASE("shifted_source_range forward, backward and zero shift") {
    constexpr int64_t kStep = 60'000;
    // Five bars at t = 0, 60k, 120k, 180k, 240k.
    auto c = flat_bars(5, kStep);
    const auto* p = c.data();
    const std::size_t n = c.size();

    // Zero shift matches visible_indices exactly.
    auto r = vroom::shifted_source_range(p, n, kStep, 3 * kStep, 0);
    CHECK(r.start == 1);
    CHECK(r.end == 4);

    // Leading series: a window covering the two slots past the last bar picks
    // up the two source bars whose shifted times land there.
    const int64_t lead = 2 * kStep;
    r = vroom::shifted_source_range(p, n, 5 * kStep, 6 * kStep, lead);
    CHECK(r.start == 3);
    CHECK(r.end == 5);

    // Everything shifted forward: the whole series is reachable from a window
    // that starts after the last real bar.
    r = vroom::shifted_source_range(p, n, lead, 4 * kStep + lead, lead);
    CHECK(r.start == 0);
    CHECK(r.end == n);

    // A lagging series draws bars from later in a given window.
    r = vroom::shifted_source_range(p, n, 0, kStep, -lead);
    CHECK(r.start == 2);
    CHECK(r.end == 4);

    // Past the end in either direction is empty, not clamped.
    r = vroom::shifted_source_range(p, n, 20 * kStep, 21 * kStep, lead);
    CHECK(r.start == r.end);
}

TEST_CASE("shifted_source_range passes the unframed sentinel through") {
    auto c = flat_bars(3, 60'000);
    // 0/0 means "no viewport yet, draw everything" — a shift must not turn that
    // into an empty range.
    auto r = vroom::shifted_source_range(c.data(), c.size(), 0, 0, 26 * 60'000);
    CHECK(r.start == 0);
    CHECK(r.end == c.size());
}
