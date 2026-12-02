#include "doctest.h"

#include <algorithm>
#include <cmath>
#include <string>
#include <vector>

#include "layers.h"

namespace {

using vroom::layers::Layer;
using vroom::layers::Pane;
using vroom::layers::Primitive;

Pane make_pane(const char* id, int32_t mode, double min = 0.0, double max = 100.0) {
    ::VroomPane in{};
    in.id = id;
    in.scale_mode = mode;
    in.min = min;
    in.max = max;
    in.decimals = -1;
    return vroom::layers::to_pane(in);
}

Layer series_layer(const char* id, const char* pane, std::vector<double> values,
                   int32_t kind = VROOM_PRIM_LINE) {
    Layer l;
    l.id = id;
    l.pane = pane;
    l.key = vroom::layers::key_of(l.id);
    Primitive p;
    p.kind = kind;
    p.values = std::move(values);
    l.prims.push_back(std::move(p));
    return l;
}

// The pane mappings the RSI, MACD and ATR panes drew with before they moved to
// layers, kept here so the generic scale modes can't drift from them.
namespace ref {
constexpr double kPad = 0.85;
double rsi_fraction(double v, double y) { return 0.5 + ((v - 50.0) / 100.0) * y; }
double rsi_value(double f, double y) {
    return y > 0.0 ? 50.0 + (f - 0.5) * 100.0 / y : std::nan("");
}
double macd_fraction(double v, double peak, double y) {
    return peak > 0.0 ? 0.5 + (v / peak) * 0.5 * kPad * y : 0.5;
}
double macd_value(double f, double peak, double y) {
    return peak > 0.0 && y > 0.0 ? (f - 0.5) * peak / (0.5 * kPad * y) : std::nan("");
}
double atr_fraction(double v, double peak, double y) {
    return peak > 0.0 ? (v / peak) * kPad * y : 0.0;
}
double atr_value(double f, double peak, double y) {
    return peak > 0.0 && y > 0.0 ? f * peak / (kPad * y) : std::nan("");
}
// Largest |v| (or v, when not `symmetric`) over [first, first + n).
double peak(const std::vector<double>& s, std::size_t first, std::size_t n,
            bool symmetric) {
    double out = 0.0;
    for (std::size_t i = first; i < first + n; ++i) {
        if (std::isfinite(s[i])) out = std::max(out, symmetric ? std::abs(s[i]) : s[i]);
    }
    return out;
}
}  // namespace ref

}  // namespace

TEST_CASE("layers: FIXED pane matches the RSI mapping") {
    Pane pane = make_pane("rsi", VROOM_PANE_SCALE_FIXED, 0.0, 100.0);
    for (double y : {0.5, 1.0, 2.5}) {
        pane.y_scale = y;
        for (double v : {0.0, 30.0, 50.0, 70.0, 100.0}) {
            CHECK(vroom::layers::band_fraction(pane, v, 0.0) ==
                  doctest::Approx(ref::rsi_fraction(v, y)));
        }
        for (double f : {0.0, 0.25, 0.5, 0.9}) {
            CHECK(vroom::layers::value_at_fraction(pane, f, 0.0) ==
                  doctest::Approx(ref::rsi_value(f, y)));
        }
    }
}

TEST_CASE("layers: SYMMETRIC pane matches the MACD mapping") {
    Pane pane = make_pane("macd", VROOM_PANE_SCALE_SYMMETRIC);
    for (double y : {0.5, 1.0, 3.0}) {
        pane.y_scale = y;
        for (double peak : {0.0, 2.0, 15.5}) {
            for (double v : {-15.0, -1.0, 0.0, 1.0, 12.0}) {
                CHECK(vroom::layers::band_fraction(pane, v, peak) ==
                      doctest::Approx(ref::macd_fraction(v, peak, y)));
            }
            for (double f : {0.1, 0.5, 0.8}) {
                const double a = vroom::layers::value_at_fraction(pane, f, peak);
                const double b = ref::macd_value(f, peak, y);
                if (std::isnan(b)) {
                    CHECK(std::isnan(a));
                } else {
                    CHECK(a == doctest::Approx(b));
                }
            }
        }
    }
}

TEST_CASE("layers: BASELINE pane matches the ATR mapping") {
    Pane pane = make_pane("atr", VROOM_PANE_SCALE_BASELINE);
    for (double y : {0.5, 1.0, 3.0}) {
        pane.y_scale = y;
        for (double peak : {0.0, 4.0, 120.0}) {
            for (double v : {0.0, 1.0, 4.0, 100.0}) {
                CHECK(vroom::layers::band_fraction(pane, v, peak) ==
                      doctest::Approx(ref::atr_fraction(v, peak, y)));
            }
            for (double f : {0.0, 0.5, 0.85}) {
                const double a = vroom::layers::value_at_fraction(pane, f, peak);
                const double b = ref::atr_value(f, peak, y);
                if (std::isnan(b)) {
                    CHECK(std::isnan(a));
                } else {
                    CHECK(a == doctest::Approx(b));
                }
            }
        }
    }
}

TEST_CASE("layers: autoscale matches the native fits over the visible slice") {
    const double nan = std::nan("");
    const std::vector<double> macd{nan, -3.0, 1.0, 2.0, 0.5};
    const std::vector<double> signal{nan, nan, 0.5, 4.5, 1.0};
    const std::vector<double> hist{nan, nan, 0.5, -2.5, -0.5};
    std::vector<Layer> layers{series_layer("m", "macd", macd),
                              series_layer("s", "macd", signal),
                              series_layer("h", "macd", hist, VROOM_PRIM_HISTOGRAM)};
    const Pane sym = make_pane("macd", VROOM_PANE_SCALE_SYMMETRIC);
    for (std::size_t first : {0u, 1u, 3u}) {
        const std::size_t n = macd.size() - first;
        CHECK(vroom::layers::autoscale(sym, layers, macd.size(), first, n) ==
              doctest::Approx(std::max({ref::peak(macd, first, n, true),
                                        ref::peak(signal, first, n, true),
                                        ref::peak(hist, first, n, true)})));
    }

    const std::vector<double> atr{nan, 1.0, 3.0, 2.0};
    std::vector<Layer> atr_layers{series_layer("a", "atr", atr)};
    const Pane base = make_pane("atr", VROOM_PANE_SCALE_BASELINE);
    for (std::size_t first : {0u, 2u, 3u}) {
        const std::size_t n = atr.size() - first;
        CHECK(vroom::layers::autoscale(base, atr_layers, atr.size(), first, n) ==
              doctest::Approx(ref::peak(atr, first, n, false)));
    }
}

TEST_CASE("layers: autoscale skips other panes, stale series and FIXED panes") {
    std::vector<Layer> layers{series_layer("a", "p", {1.0, 2.0, 3.0}),
                              series_layer("b", "q", {50.0, 50.0, 50.0}),
                              series_layer("c", "p", {99.0, 99.0})};  // stale
    const Pane p = make_pane("p", VROOM_PANE_SCALE_BASELINE);
    CHECK(vroom::layers::autoscale(p, layers, 3, 0, 3) == doctest::Approx(3.0));
    CHECK(vroom::layers::autoscale(p, layers, 3, 0, 2) == doctest::Approx(2.0));
    CHECK(vroom::layers::autoscale(p, layers, 3, 3, 0) == 0.0);
    const Pane fixed = make_pane("p", VROOM_PANE_SCALE_FIXED);
    CHECK(vroom::layers::autoscale(fixed, layers, 3, 0, 3) == 0.0);
}

TEST_CASE("layers: to_pane sanitizes its input") {
    Pane p = make_pane("x", 42, 5.0, 5.0);
    CHECK(p.scale_mode == VROOM_PANE_SCALE_FIXED);
    CHECK(p.max > p.min);
    CHECK(p.pad == doctest::Approx(vroom::layers::kDefaultPad));
    CHECK(p.y_scale == 1.0);
}

TEST_CASE("layers: to_layer copies everything it was handed") {
    const double a[3] = {1.0, 2.0, 3.0};
    const double b[3] = {0.5, 1.5, 2.5};
    const uint8_t breaks[3] = {0, 1, 0};
    ::VroomPrimitive prim{};
    prim.kind = VROOM_PRIM_CLOUD;
    prim.values = a;
    prim.values2 = b;
    prim.breaks = breaks;
    prim.count = 3;
    prim.shift_slots = 26;
    prim.text = "hi";
    ::VroomLayer in{};
    in.id = "ichimoku";
    in.slot = 7;  // clamped
    in.future_slots = 26;
    in.primitives = &prim;
    in.count = 1;
    const Layer l = vroom::layers::to_layer(in);
    CHECK(l.id == "ichimoku");
    CHECK(l.pane.empty());
    CHECK(l.slot == VROOM_LAYER_LABELS);
    CHECK(l.key == vroom::layers::key_of("ichimoku"));
    REQUIRE(l.prims.size() == 1);
    CHECK(l.prims[0].values == std::vector<double>{1.0, 2.0, 3.0});
    CHECK(l.prims[0].values2 == std::vector<double>{0.5, 1.5, 2.5});
    CHECK(l.prims[0].breaks.size() == 3);
    CHECK(l.prims[0].text == "hi");
    CHECK(vroom::layers::aligned(l.prims[0], 3));
    CHECK_FALSE(vroom::layers::aligned(l.prims[0], 4));
    CHECK(vroom::layers::future_slots({l}) == 26);
}

TEST_CASE("layers: keys are stable and non-negative") {
    CHECK(vroom::layers::key_of("rsi") == vroom::layers::key_of(std::string("rsi")));
    CHECK(vroom::layers::key_of("rsi") != vroom::layers::key_of("macd"));
    CHECK(vroom::layers::key_of("anything at all") >= 0);
}
