// Percent price scale — the y-axis reads as the change from a base price.
//
// The base is the close of the first candle in view, which sits at 0%. A price
// 10% above it reads +10%. Percent is a straight-line function of price, so the
// band stays linear in price: pan, zoom, autoscale and every drawing keep
// working in price units. Only the numbers on the chart (axis ticks, the
// crosshair and price badges) go through this unit.
//
// Pure functions, no Skia, no state; see tests/test_percent_scale.cpp.

#pragma once

#include <cstddef>
#include <vector>

#include "viewport.h"

namespace vroom {

// Close of the first candle in `range`, or 0 when there is no usable base: an
// empty range, an index past `count`, or a close that is not finite and
// positive. Callers treat 0 as "show plain prices".
double percent_base(const ::VroomCandle* candles, size_t count,
                    IndexRange range);

// Price -> percent change from `base`, and back. `base` must be positive.
double to_percent(double price, double base);
double from_percent(double pct, double base);

// Percent values of the labelled ticks across `bounds`, ascending. The spacing
// is a 1 / 2 / 5 × 10ⁿ step over the percent span, so the labels land on round
// percentages whatever the base is. Empty when the bounds or base are unusable.
void percent_ticks(const PriceBounds& bounds, double base, float pane_h,
                   int max_count, std::vector<double>& out);

// The tick step `percent_ticks` uses for the same inputs, in percent units. It
// also sets how many decimals a label needs; 0 when the inputs are unusable.
double percent_label_interval(const PriceBounds& bounds, double base,
                              float pane_h);

// Writes `pct` with an explicit sign ("+12.5%", "-3.0%", "0.0%"). `interval` is
// the tick step the label sits on and decides the decimals, so neighbouring
// ticks never print the same text. A value that rounds to zero carries no sign.
void format_percent(char* buf, size_t buf_size, double pct, double interval);

}  // namespace vroom
