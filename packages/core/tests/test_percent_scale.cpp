#include "doctest.h"

#include <cmath>
#include <cstring>
#include <string>
#include <vector>

#include "percent_scale.h"

namespace {

VroomCandle candle(double close) {
    return VroomCandle{0, close, close, close, close, 0.0};
}

std::string text(double pct, double interval) {
    char buf[32];
    vroom::format_percent(buf, sizeof(buf), pct, interval);
    return buf;
}

}  // namespace

TEST_CASE("to_percent and from_percent round trip") {
    CHECK(vroom::to_percent(110.0, 100.0) == doctest::Approx(10.0));
    CHECK(vroom::to_percent(100.0, 100.0) == doctest::Approx(0.0));
    CHECK(vroom::to_percent(50.0, 100.0) == doctest::Approx(-50.0));
    for (const double price : {0.5, 80.0, 100.0, 132.25, 4000.0}) {
        CHECK(vroom::from_percent(vroom::to_percent(price, 100.0), 100.0) ==
              doctest::Approx(price));
    }
    // A different base re-centers the same price.
    CHECK(vroom::to_percent(110.0, 50.0) == doctest::Approx(120.0));
}

TEST_CASE("percent_base is the close of the first candle in range") {
    const std::vector<VroomCandle> c = {candle(10), candle(20), candle(30), candle(40)};

    CHECK(vroom::percent_base(c.data(), c.size(), {1, 4}) == 20.0);
    CHECK(vroom::percent_base(c.data(), c.size(), {0, 2}) == 10.0);
    CHECK(vroom::percent_base(c.data(), c.size(), {3, 4}) == 40.0);

    SUBCASE("no usable base is 0") {
        CHECK(vroom::percent_base(c.data(), c.size(), {2, 2}) == 0.0);
        CHECK(vroom::percent_base(c.data(), c.size(), {4, 6}) == 0.0);
        CHECK(vroom::percent_base(nullptr, 0, {0, 1}) == 0.0);

        const std::vector<VroomCandle> bad = {candle(0), candle(-5), candle(NAN)};
        CHECK(vroom::percent_base(bad.data(), bad.size(), {0, 3}) == 0.0);
        CHECK(vroom::percent_base(bad.data(), bad.size(), {1, 3}) == 0.0);
        CHECK(vroom::percent_base(bad.data(), bad.size(), {2, 3}) == 0.0);
    }
}

TEST_CASE("percent_ticks are round percentages across the bounds") {
    std::vector<double> ticks;

    SUBCASE("a range spanning the base includes exactly 0") {
        // 90..110 around a base of 100 is -10%..+10%.
        vroom::percent_ticks({90.0, 110.0}, 100.0, 400.f, 64, ticks);
        REQUIRE(ticks.size() >= 3);
        bool has_zero = false;
        for (std::size_t i = 0; i < ticks.size(); ++i) {
            if (ticks[i] == 0.0) has_zero = true;
            if (i > 0) CHECK(ticks[i] > ticks[i - 1]);
            CHECK(ticks[i] >= -10.0 - 1e-9);
            CHECK(ticks[i] <= 10.0 + 1e-9);
        }
        CHECK(has_zero);
    }

    SUBCASE("ticks sit on multiples of the step") {
        vroom::percent_ticks({95.0, 130.0}, 100.0, 400.f, 64, ticks);
        const double step = vroom::percent_label_interval({95.0, 130.0}, 100.0, 400.f);
        REQUIRE(step > 0.0);
        REQUIRE(!ticks.empty());
        for (const double t : ticks) {
            const double k = t / step;
            CHECK(k == doctest::Approx(std::round(k)));
        }
    }

    SUBCASE("a range above the base has only positive ticks") {
        vroom::percent_ticks({150.0, 200.0}, 100.0, 400.f, 64, ticks);
        REQUIRE(!ticks.empty());
        for (const double t : ticks) CHECK(t > 0.0);
    }

    SUBCASE("the cap is respected") {
        vroom::percent_ticks({50.0, 150.0}, 100.0, 4000.f, 3, ticks);
        CHECK(ticks.size() == 3);
    }

    SUBCASE("unusable inputs give nothing") {
        vroom::percent_ticks({90.0, 110.0}, 0.0, 400.f, 64, ticks);
        CHECK(ticks.empty());
        vroom::percent_ticks({110.0, 90.0}, 100.0, 400.f, 64, ticks);
        CHECK(ticks.empty());
        vroom::percent_ticks({90.0, 110.0}, 100.0, 0.f, 64, ticks);
        CHECK(ticks.empty());
        vroom::percent_ticks({90.0, 110.0}, 100.0, 400.f, 0, ticks);
        CHECK(ticks.empty());
        CHECK(vroom::percent_label_interval({90.0, 110.0}, -1.0, 400.f) == 0.0);
    }
}

TEST_CASE("format_percent signs and decimals") {
    CHECK(text(12.5, 0.5) == "+12.5%");
    CHECK(text(-3.0, 0.5) == "-3.0%");
    CHECK(text(5.0, 5.0) == "+5%");
    CHECK(text(-20.0, 10.0) == "-20%");
    CHECK(text(0.25, 0.05) == "+0.25%");

    SUBCASE("zero carries no sign") {
        CHECK(text(0.0, 0.5) == "0.0%");
        CHECK(text(0.0, 5.0) == "0%");
        // Rounds to zero at the printed precision, so it must not read "-0.0%".
        CHECK(text(-0.001, 0.5) == "0.0%");
        CHECK(text(0.001, 0.5) == "0.0%");
    }

    SUBCASE("neighbouring ticks never print the same text") {
        for (const double step : {0.001, 0.005, 0.02, 0.1, 0.5, 2.0, 50.0}) {
            CHECK(text(step, step) != text(2.0 * step, step));
        }
    }

    SUBCASE("truncates instead of overrunning") {
        char tiny[4];
        vroom::format_percent(tiny, sizeof(tiny), 12.5, 0.5);
        CHECK(std::strlen(tiny) <= 3);
    }
}
