#include "percent_scale.h"

#include <algorithm>
#include <cmath>
#include <cstdio>

#include "price_format.h"
#include "ticks.h"

namespace vroom {

namespace {

// Past four decimals a percent label is noise. Deep zooms still stay distinct
// because the tick step, not this cap, sets the count up to it.
constexpr int kMaxPercentDecimals = 4;

}  // namespace

double percent_base(const ::VroomCandle* candles, size_t count,
                    IndexRange range) {
    if (!candles || range.end <= range.start || range.start >= count) return 0.0;
    const double close = candles[range.start].close;
    return (std::isfinite(close) && close > 0.0) ? close : 0.0;
}

double to_percent(double price, double base) {
    return 100.0 * (price - base) / base;
}

double from_percent(double pct, double base) {
    return base * (1.0 + pct / 100.0);
}

double percent_label_interval(const PriceBounds& bounds, double base,
                              float pane_h) {
    if (!(base > 0.0) || !(bounds.max > bounds.min) || pane_h <= 0.f) return 0.0;
    const double span = to_percent(bounds.max, base) - to_percent(bounds.min, base);
    return pick_price_interval(span, pane_h);
}

void percent_ticks(const PriceBounds& bounds, double base, float pane_h,
                   int max_count, std::vector<double>& out) {
    out.clear();
    if (max_count <= 0) return;
    const double interval = percent_label_interval(bounds, base, pane_h);
    if (!(interval > 0.0)) return;

    const double lo = to_percent(bounds.min, base);
    const double hi = to_percent(bounds.max, base);
    // Whole multiples of the step, so 0 lands exactly on 0 rather than on a
    // value accumulated from repeated addition.
    const double first = std::ceil(lo / interval - 1e-9);
    const double last = std::floor(hi / interval + 1e-9);
    for (double k = first; k <= last && static_cast<int>(out.size()) < max_count;
         k += 1.0) {
        out.push_back(k == 0.0 ? 0.0 : k * interval);
    }
}

void format_percent(char* buf, size_t buf_size, double pct, double interval) {
    if (!buf || buf_size == 0) return;
    const int decimals =
        std::clamp(price_decimals(interval), 0, kMaxPercentDecimals);
    // Judge the sign on what will print, so -0.001 at one decimal reads "0.0%"
    // and not "-0.0%".
    const double unit = std::pow(10.0, -decimals);
    const bool zero = !std::isfinite(pct) || std::fabs(pct) < unit * 0.5;
    if (zero) {
        std::snprintf(buf, buf_size, "%.*f%%", decimals, 0.0);
    } else {
        std::snprintf(buf, buf_size, "%+.*f%%", decimals, pct);
    }
}

}  // namespace vroom
