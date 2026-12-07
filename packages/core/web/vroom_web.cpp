// vroom_web.cpp — the WebAssembly (A1c) wrapper around the C++ chart core.
//
// Builds ONLY under emscripten (see CMakeLists.txt `VROOM_WASM`). It links the
// platform-agnostic core (chart.cpp et al.) together with a Skia-for-WASM static
// lib, owns a GPU (WebGL) Skia surface bound to an HTML <canvas>, and paints it
// directly — so the web core renders pixel-identically to native without any
// SkPicture serialization. JS reaches this through embind (see the bindings at
// the bottom), adapted to the VroomChartHandle contract in @vroomchart/core-wasm.
//
// Surface attachment follows CanvasKit's MakeOnScreenGLSurface pattern.
//
// NOTE: Skia's GPU API namespaces were reorganized (the "Ganesh" move). The
// includes/calls below target a recent Skia (matching @shopify/react-native-skia
// 2.x). If the WASM build uses a different Skia revision, a few symbol names may
// need adjusting — they are called out inline.

#include <cmath>

#include <emscripten/bind.h>
#include <emscripten/html5.h>
#include <emscripten/html5_webgl.h>
#include <emscripten/val.h>

#include <GLES3/gl3.h>  // WebGL2 — defines GL_RGBA8 (GLES2 only has GL_RGBA8_OES)

#include <algorithm>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

#include "vroom/vroom_chart.h"

// Skia — core
#include "include/core/SkCanvas.h"
#include "include/core/SkColorSpace.h"
#include "include/core/SkData.h"
#include "include/core/SkFontMgr.h"
#include "include/core/SkSurface.h"
#include "include/core/SkSurfaceProps.h"
#include "include/core/SkTypeface.h"

// Skia — Ganesh GL backend (recent layout)
#include "include/gpu/ganesh/GrBackendSurface.h"
#include "include/gpu/ganesh/GrDirectContext.h"
#include "include/gpu/ganesh/SkSurfaceGanesh.h"
#include "include/gpu/ganesh/gl/GrGLBackendSurface.h"
#include "include/gpu/ganesh/gl/GrGLDirectContext.h"
#include "include/gpu/ganesh/gl/GrGLInterface.h"

// FreeType-backed "empty" font manager so we can build typefaces from raw
// .ttf bytes (the WASM sandbox has no system font manager). This is what
// CanvasKit uses; requires Skia built with skia_enable_fontmgr_custom_empty.
#include "include/ports/SkFontMgr_empty.h"

// The core keeps the axis typeface as a process global (see fonts.cpp). It's set
// by the host; declared here to avoid pulling in the internal header.
namespace vroom {
void set_axis_typeface(sk_sp<SkTypeface> typeface);
}

namespace {

namespace em = emscripten;

// `o[key]` as a T, or `fallback` when it's undefined or null.
template <typename T>
T num_or(const em::val& o, const char* key, T fallback) {
  const em::val v = o[key];
  return v.isUndefined() || v.isNull() ? fallback : v.as<T>();
}

bool bool_or(const em::val& o, const char* key) {
  const em::val v = o[key];
  return !v.isUndefined() && !v.isNull() && v.as<bool>();
}

std::string str_or(const em::val& o, const char* key) {
  const em::val v = o[key];
  return v.isUndefined() || v.isNull() ? std::string() : v.as<std::string>();
}

// Copies a JS typed array (or array) into `out`; empty when absent.
template <typename T>
void copy_typed(const em::val& arr, std::vector<T>& out) {
  out.clear();
  if (arr.isUndefined() || arr.isNull()) return;
  const size_t len = arr["length"].as<size_t>();
  out.resize(len);
  if (len == 0) return;
  em::val view{em::typed_memory_view(len, out.data())};
  view.call<void>("set", arr);
}

class WebChart {
 public:
  explicit WebChart(std::string canvas_selector)
      : canvas_selector_(std::move(canvas_selector)) {
    chart_ = vroom_chart_create(nullptr, nullptr);
    initGL();
  }

  ~WebChart() {
    surface_.reset();
    gr_context_.reset();
    if (gl_) {
      emscripten_webgl_destroy_context(gl_);
      gl_ = 0;
    }
    if (chart_) {
      vroom_chart_destroy(chart_);
      chart_ = nullptr;
    }
  }

  // --- data -------------------------------------------------------------
  // `bytes` is a JS Uint8Array of packed VroomCandle structs (see packCandles).
  void setCandles(const em::val& bytes) {
    const size_t len = bytes["length"].as<size_t>();
    std::vector<uint8_t> buf(len);
    // Copy the JS typed array into our vector via a memory view over it.
    em::val memory_view{em::typed_memory_view(len, buf.data())};
    memory_view.call<void>("set", bytes);

    const size_t n = len / sizeof(VroomCandle);
    if (n == 0 || n * sizeof(VroomCandle) != len) return;
    vroom_chart_set_candles(
        chart_, reinterpret_cast<const VroomCandle*>(buf.data()), n);
  }

  // --- sizing -----------------------------------------------------------
  void setSize(float width, float height, float dpr) {
    width_css_ = width;
    height_css_ = height;
    dpr_ = dpr > 0.f ? dpr : 1.f;
    const int pw = static_cast<int>(width_css_ * dpr_);
    const int ph = static_cast<int>(height_css_ * dpr_);
    emscripten_set_canvas_element_size(canvas_selector_.c_str(), pw, ph);
    // The core works in CSS px and scales by px_ratio internally.
    vroom_chart_set_size(chart_, width_css_, height_css_, dpr_);
    surface_.reset();  // force a resized surface on next present()
  }

  // --- pass-through mutators -------------------------------------------
  void setColor(int key, uint32_t argb) {
    vroom_chart_set_color(chart_, static_cast<VroomColorKey>(key), argb);
  }
  void setFloat(int key, double value) {
    vroom_chart_set_float(chart_, static_cast<VroomFloatKey>(key),
                          static_cast<float>(value));
  }
  void setVisibleRange(double start_ms, double end_ms) {
    vroom_chart_set_visible_range(chart_, static_cast<int64_t>(start_ms),
                                  static_cast<int64_t>(end_ms));
  }
  void setDefaultCandleWidth(double px) {
    vroom_chart_set_default_candle_width(chart_, static_cast<float>(px));
  }
  void setChartType(int mode) { vroom_chart_set_chart_type(chart_, mode); }
  void setPriceScaleMode(int mode) {
    vroom_chart_set_price_scale_mode(chart_, mode);
  }
  void setMorph(double collapse, double fade) {
    vroom_chart_set_morph(chart_, static_cast<float>(collapse),
                          static_cast<float>(fade));
  }
  em::val getVisibleRange() {
    int64_t start_ms = 0, end_ms = 0;
    vroom_chart_get_visible_range(chart_, &start_ms, &end_ms);
    em::val o = em::val::object();
    // Epoch ms fits a double exactly (< 2^53).
    o.set("startMs", static_cast<double>(start_ms));
    o.set("endMs", static_cast<double>(end_ms));
    return o;
  }
  void resetView() { vroom_chart_reset_view(chart_); }
  void resetPriceScale() { vroom_chart_reset_price_scale(chart_); }
  void setAutoscaleY(bool enabled, bool animate) {
    vroom_chart_set_autoscale_y(chart_, enabled ? 1 : 0, animate ? 1 : 0);
  }
  // Returns the visible {low, high} candle envelope, or null when nothing is
  // visible.
  em::val getVisiblePriceEnvelope() {
    double low = 0.0, high = 0.0;
    if (!vroom_chart_get_visible_price_envelope(chart_, &low, &high))
      return em::val::null();
    em::val o = em::val::object();
    o.set("low", low);
    o.set("high", high);
    return o;
  }
  void preservePriceEnvelope(double prev_low, double prev_high) {
    vroom_chart_preserve_price_envelope(chart_, prev_low, prev_high);
  }
  void beginIntervalMorph(int32_t mode) {
    vroom_chart_begin_interval_morph(chart_, mode);
  }
  void beginStreamMorph() { vroom_chart_begin_stream_morph(chart_); }
  void setLoading(bool on, bool animate) {
    vroom_chart_set_loading(chart_, on ? 1 : 0, animate ? 1 : 0);
  }
  void beginLoadingMorph() { vroom_chart_begin_loading_morph(chart_); }
  void setLoadingMorph(double t) {
    vroom_chart_set_loading_morph(chart_, static_cast<float>(t));
  }
  void beginLoadingReveal() { vroom_chart_begin_loading_reveal(chart_); }
  void setIntervalMorph(double t) {
    vroom_chart_set_interval_morph(chart_, static_cast<float>(t));
  }
  void pan(float dx, float dy) { vroom_chart_pan(chart_, dx, dy); }
  void translate(float dx, float dy) { vroom_chart_translate(chart_, dx, dy); }
  void zoom(float sx, float sy, float fx, float fy) {
    vroom_chart_zoom(chart_, sx, sy, fx, fy);
  }
  void scalePriceAxis(float dy) { vroom_chart_scale_price_axis(chart_, dy); }
  void scaleTimeAxis(float dx) { vroom_chart_scale_time_axis(chart_, dx); }
  void resizeIndicatorPane(float dy) {
    vroom_chart_resize_indicator_pane(chart_, dy);
  }
  void scaleIndicatorAxis(float y, float dy) {
    vroom_chart_scale_indicator_axis(chart_, y, dy);
  }

  void setCrosshair(float x, float y) { vroom_chart_set_crosshair(chart_, x, y); }
  void setCrosshairData(double timeMs, double price) {
    vroom_chart_set_crosshair_data(chart_, static_cast<int64_t>(timeMs), price);
  }
  void clearCrosshair() { vroom_chart_clear_crosshair(chart_); }

  // --- layers (host-computed indicators) ---------------------------------
  // `panes` is a JS array of {id, scaleMode, min, max, pad, decimals,
  // caption, peakLabel}; missing fields take the C defaults.
  void setPanes(const em::val& panes) {
    const size_t n = panes["length"].as<size_t>();
    std::vector<std::string> ids(n), captions(n);
    std::vector<VroomPane> out(n);
    for (size_t i = 0; i < n; ++i) {
      const em::val p = panes[i];
      ids[i] = p["id"].as<std::string>();
      captions[i] = str_or(p, "caption");
      VroomPane& o = out[i];
      o.id = ids[i].c_str();
      o.scale_mode = num_or<int32_t>(p, "scaleMode", VROOM_PANE_SCALE_FIXED);
      o.min = num_or<double>(p, "min", 0.0);
      o.max = num_or<double>(p, "max", 100.0);
      o.pad = num_or<float>(p, "pad", 0.f);
      o.decimals = num_or<int32_t>(p, "decimals", -1);
      o.caption = captions[i].c_str();
      o.peak_label = bool_or(p, "peakLabel") ? 1 : 0;
    }
    vroom_chart_set_panes(chart_, out.data(), n);
  }
  // `l` is {id, pane?, slot, futureSlots, primitives: [...]}; each primitive
  // mirrors VroomPrimitive in camelCase, with `values` / `values2` as
  // Float64Arrays and `breaks` as a Uint8Array. Everything is copied.
  void setLayer(const em::val& l) {
    const std::string id = l["id"].as<std::string>();
    const std::string pane = str_or(l, "pane");
    const em::val prims = l["primitives"];
    const size_t n = prims.isUndefined() ? 0 : prims["length"].as<size_t>();
    std::vector<std::vector<double>> values(n), values2(n);
    std::vector<std::vector<uint8_t>> breaks(n);
    std::vector<std::string> texts(n);
    std::vector<VroomPrimitive> out(n);
    for (size_t i = 0; i < n; ++i) {
      const em::val p = prims[i];
      copy_typed(p["values"], values[i]);
      copy_typed(p["values2"], values2[i]);
      copy_typed(p["breaks"], breaks[i]);
      texts[i] = str_or(p, "text");
      VroomPrimitive& o = out[i];
      o.kind = num_or<int32_t>(p, "kind", VROOM_PRIM_LINE);
      o.count = values[i].size();
      o.values = values[i].empty() ? nullptr : values[i].data();
      o.values2 = values2[i].size() == o.count && o.count > 0 ? values2[i].data()
                                                              : nullptr;
      o.breaks = breaks[i].size() == o.count && o.count > 0 ? breaks[i].data()
                                                            : nullptr;
      o.shift_slots = num_or<int32_t>(p, "shiftSlots", 0);
      o.color = num_or<uint32_t>(p, "color", 0u);
      o.color2 = num_or<uint32_t>(p, "color2", 0u);
      o.color3 = num_or<uint32_t>(p, "color3", 0u);
      o.color4 = num_or<uint32_t>(p, "color4", 0u);
      o.width = num_or<float>(p, "width", 0.f);
      o.opacity = num_or<float>(p, "opacity", 1.f);
      o.line_style = num_or<int32_t>(p, "lineStyle", 0);
      o.level = num_or<double>(p, "level", 0.0);
      o.level2 = num_or<double>(p, "level2", 0.0);
      o.flags = num_or<int32_t>(p, "flags", 0);
      o.t0 = static_cast<int64_t>(num_or<double>(p, "t0", 0.0));
      o.t1 = static_cast<int64_t>(num_or<double>(p, "t1", 0.0));
      o.t2 = static_cast<int64_t>(num_or<double>(p, "t2", 0.0));
      o.y0 = num_or<double>(p, "y0", 0.0);
      o.y1 = num_or<double>(p, "y1", 0.0);
      o.font_size = num_or<float>(p, "fontSize", 0.f);
      o.text = texts[i].c_str();
    }
    VroomLayer layer{};
    layer.id = id.c_str();
    layer.pane = pane.empty() ? nullptr : pane.c_str();
    layer.slot = num_or<int32_t>(l, "slot", VROOM_LAYER_OVER_CANDLES);
    layer.future_slots = num_or<int32_t>(l, "futureSlots", 0);
    layer.primitives = out.data();
    layer.count = n;
    vroom_chart_set_layer(chart_, &layer);
  }
  void removeLayer(const std::string& id) { vroom_chart_remove_layer(chart_, id.c_str()); }
  void clearLayers() { vroom_chart_clear_layers(chart_); }

  // `s` is a JS object {enabled, heightFrac, opacity, radiusPx, upColor,
  // downColor}. Negative floats / zero colors mean "inherit the theme".
  void setVolume(const em::val& s) {
    VroomVolume cfg{};
    cfg.enabled = s["enabled"].as<bool>() ? 1 : 0;
    cfg.height_frac = s["heightFrac"].as<float>();
    cfg.opacity = s["opacity"].as<float>();
    cfg.radius_px = s["radiusPx"].as<float>();
    cfg.up_color = s["upColor"].as<uint32_t>();
    cfg.down_color = s["downColor"].as<uint32_t>();
    vroom_chart_set_volume(chart_, &cfg);
  }
  // `t` is linear progress; the core eases each bar over its own window.
  void setVolumeCollapse(double t, int easing) {
    vroom_chart_set_volume_collapse(chart_, static_cast<float>(t), easing);
  }
  // Both take *eased* progress: 0 = strip shown, 1 = hidden.
  void setAxisCollapse(double y_t, double x_t) {
    vroom_chart_set_axis_collapse(chart_, static_cast<float>(y_t),
                                  static_cast<float>(x_t));
  }
  // `drawings` is a JS array of {aTime, aPrice, bTime, bPrice, color, width,
  // kind, fill, locked}. A pencil (kind 2) or path (kind 3) also carries
  // `points`: an array of {timeMs, price} holding the whole point list.
  void setDrawings(const em::val& drawings) {
    const size_t n = drawings["length"].as<size_t>();
    std::vector<VroomDrawing> out(n);
    // Per-drawing point storage, kept alive until set_drawings has copied it.
    std::vector<std::vector<VroomDrawPoint>> paths(n);
    std::vector<std::vector<double>> levels(n);
    for (size_t i = 0; i < n; ++i) {
      em::val d = drawings[i];
      out[i].a.time_ms = static_cast<int64_t>(d["aTime"].as<double>());
      out[i].a.price = d["aPrice"].as<double>();
      out[i].b.time_ms = static_cast<int64_t>(d["bTime"].as<double>());
      out[i].b.price = d["bPrice"].as<double>();
      out[i].color = d["color"].as<uint32_t>();
      out[i].width = d["width"].as<float>();
      out[i].kind = d["kind"].as<int32_t>();
      // Optional, so a spec built before these existed still binds. Their
      // defaults are the unset sentinel and "editable" respectively.
      em::val fill = d["fill"];
      out[i].fill = fill.isUndefined() || fill.isNull() ? 0u : fill.as<uint32_t>();
      em::val locked = d["locked"];
      out[i].locked = locked.isUndefined() || locked.isNull()
                          ? false
                          : locked.as<bool>();
      out[i].points = nullptr;
      out[i].point_count = 0;
      em::val pts = d["points"];
      if ((out[i].kind == 2 || out[i].kind == 3) && !pts.isUndefined() &&
          !pts.isNull()) {
        const size_t m = pts["length"].as<size_t>();
        paths[i].resize(m);
        for (size_t j = 0; j < m; ++j) {
          em::val p = pts[j];
          paths[i][j].time_ms = static_cast<int64_t>(p["timeMs"].as<double>());
          paths[i][j].price = p["price"].as<double>();
        }
        out[i].points = paths[i].data();
        out[i].point_count = static_cast<int32_t>(m);
      }
      // A position (kind 4) carries `levels` (targets then stops) and
      // `targetCount`; the stop count is whatever remains.
      em::val lv = d["levels"];
      if (out[i].kind == 4 && !lv.isUndefined() && !lv.isNull()) {
        levels[i] = em::vecFromJSArray<double>(lv);
        em::val tc = d["targetCount"];
        const int32_t total = static_cast<int32_t>(levels[i].size());
        const int32_t targets =
            tc.isUndefined() || tc.isNull() ? 0 : tc.as<int32_t>();
        out[i].levels = levels[i].data();
        out[i].target_count = std::clamp(targets, 0, total);
        out[i].stop_count = total - out[i].target_count;
        em::val lf = d["lossFill"];
        out[i].loss_fill = lf.isUndefined() || lf.isNull() ? 0u : lf.as<uint32_t>();
      }
    }
    vroom_chart_set_drawings(chart_, out.data(), n);
  }
  // Live position edit: `levels` is a JS array of targets then stops.
  void setPositionGeometry(int32_t index, double start_ms, double end_ms,
                           double entry, const em::val& levels,
                           int32_t target_count) {
    const std::vector<double> lv = em::vecFromJSArray<double>(levels);
    const int32_t total = static_cast<int32_t>(lv.size());
    const int32_t targets = std::clamp(target_count, 0, total);
    vroom_chart_set_position_geometry(
        chart_, index, static_cast<int64_t>(start_ms),
        static_cast<int64_t>(end_ms), entry, lv.data(), targets, total - targets);
  }
  // `cfg` is a JS object { bands: [{minPrice, maxPrice, side, volume}, ...],
  // buyColor, sellColor, maxVolume, minOpacity, maxOpacity, widthPx, widthFrac }.
  void setLiquidity(const em::val& cfg) {
    em::val bands = cfg["bands"];
    const size_t n = bands["length"].as<size_t>();
    std::vector<VroomBand> out(n);
    for (size_t i = 0; i < n; ++i) {
      em::val b = bands[i];
      out[i].min_price = b["minPrice"].as<double>();
      out[i].max_price = b["maxPrice"].as<double>();
      out[i].side = b["side"].as<int32_t>();
      out[i].volume = b["volume"].as<double>();
    }
    VroomLiquidityStyle style{};
    style.buy_color = cfg["buyColor"].as<uint32_t>();
    style.sell_color = cfg["sellColor"].as<uint32_t>();
    style.max_volume = cfg["maxVolume"].as<double>();
    style.min_opacity = cfg["minOpacity"].as<float>();
    style.max_opacity = cfg["maxOpacity"].as<float>();
    style.width_px = cfg["widthPx"].as<float>();
    style.width_frac = cfg["widthFrac"].as<float>();
    vroom_chart_set_liquidity(chart_, out.data(), n, &style);
  }
  // `cfg` is a JS object { lines: [{price, color, width, lineStyle, text,
  // quantity, flags, badgeText}, ...], bodyBg, fontSizePx, lineLengthFrac, align,
  // hoverBoost, cornerRadiusPx }.
  void setPriceLines(const em::val& cfg) {
    em::val lines = cfg["lines"];
    const size_t n = lines["length"].as<size_t>();
    std::vector<VroomPriceLine> out(n);
    // Per-line label storage, kept alive until set_price_lines has copied it.
    std::vector<std::string> texts(n);
    std::vector<std::string> quantities(n);
    for (size_t i = 0; i < n; ++i) {
      em::val l = lines[i];
      out[i].price = l["price"].as<double>();
      out[i].color = l["color"].as<uint32_t>();
      out[i].width = l["width"].as<float>();
      out[i].line_style = l["lineStyle"].as<int32_t>();
      texts[i] = l["text"].as<std::string>();
      quantities[i] = l["quantity"].as<std::string>();
      out[i].text = texts[i].c_str();
      out[i].quantity = quantities[i].c_str();
      out[i].flags = l["flags"].as<int32_t>();
      out[i].badge_text = l["badgeText"].as<uint32_t>();
    }
    VroomPriceLineStyle style{};
    style.body_bg = cfg["bodyBg"].as<uint32_t>();
    style.font_size_px = cfg["fontSizePx"].as<float>();
    style.line_length_frac = cfg["lineLengthFrac"].as<float>();
    style.align = cfg["align"].as<int32_t>();
    style.hover_boost = cfg["hoverBoost"].as<float>();
    style.corner_radius_px = cfg["cornerRadiusPx"].as<float>();
    vroom_chart_set_price_lines(chart_, out.data(), n, &style);
  }
  // Returns {index, part} of the price line hit at pixel (x, y), or null.
  em::val hitTestPriceLine(float x, float y) {
    int32_t index = -1, part = -1;
    if (!vroom_chart_hit_test_price_line(chart_, x, y, &index, &part))
      return em::val::null();
    em::val o = em::val::object();
    o.set("index", index);
    o.set("part", part);
    return o;
  }
  void setPriceLineHover(int index, int part) {
    vroom_chart_set_price_line_hover(chart_, index, part);
  }
  void setPriceLineDrag(int index, double price) {
    vroom_chart_set_price_line_drag(chart_, index, price);
  }

  // `cfg` is { prints: [{timeMs, side}, ...], radiusPx, gapPx, marginPx,
  // hoverBoost }. `side` is 0 = buy, 1 = sell.
  void setFootprints(const em::val& cfg) {
    em::val prints = cfg["prints"];
    const size_t n = prints["length"].as<size_t>();
    std::vector<VroomFootprint> out(n);
    for (size_t i = 0; i < n; ++i) {
      em::val p = prints[i];
      out[i].time_ms = static_cast<int64_t>(p["timeMs"].as<double>());
      out[i].side = p["side"].as<int32_t>();
    }
    VroomFootprintStyle style{};
    style.radius_px = cfg["radiusPx"].as<float>();
    style.gap_px = cfg["gapPx"].as<float>();
    style.margin_px = cfg["marginPx"].as<float>();
    style.hover_boost = cfg["hoverBoost"].as<float>();
    vroom_chart_set_footprints(chart_, out.data(), n, &style);
  }
  // Returns the footprint badge at pixel (x, y) as
  // {side, candleTimeMs, x, y, radius, pane, indices}, or null. `indices`
  // addresses the array last passed to setFootprints and covers *both* sides of
  // that candle, so one call is enough to populate a tooltip. `pane` is the plot
  // rect, for deciding which side of the badge that tooltip fits on.
  em::val hitTestFootprint(float x, float y) {
    VroomFootprintHit hit{};
    if (!vroom_chart_hit_test_footprint(chart_, x, y, &hit))
      return em::val::null();

    const int32_t count =
        vroom_chart_footprints_at(chart_, hit.candle_time_ms, nullptr, 0);
    std::vector<int32_t> idx(static_cast<size_t>(std::max(count, 0)));
    if (count > 0) {
      vroom_chart_footprints_at(chart_, hit.candle_time_ms, idx.data(), count);
    }
    em::val indices = em::val::array();
    for (size_t i = 0; i < idx.size(); ++i) indices.set(i, idx[i]);

    em::val pane = em::val::object();
    pane.set("left", hit.pane_left);
    pane.set("top", hit.pane_top);
    pane.set("right", hit.pane_right);
    pane.set("bottom", hit.pane_bottom);

    em::val o = em::val::object();
    o.set("side", hit.side);
    o.set("candleTimeMs", static_cast<double>(hit.candle_time_ms));
    o.set("x", hit.center_x);
    o.set("y", hit.center_y);
    o.set("radius", hit.radius);
    o.set("pane", pane);
    o.set("indices", indices);
    return o;
  }
  void setFootprintHover(double candle_time_ms, int side) {
    vroom_chart_set_footprint_hover(chart_, static_cast<int64_t>(candle_time_ms),
                                    side);
  }

  // `cfg` is { enabled, cornerRadiusPx, hoverBoost }.
  void setCrosshairButton(const em::val& cfg) {
    VroomCrosshairButtonStyle s{};
    s.enabled = cfg["enabled"].as<bool>() ? 1 : 0;
    s.corner_radius_px = cfg["cornerRadiusPx"].as<float>();
    s.hover_boost = cfg["hoverBoost"].as<float>();
    vroom_chart_set_crosshair_button(chart_, &s);
  }
  // `cfg` is { mode, lineStyle, lineWidthPx, timeFormat, hour12, simpleHeight,
  // dimAhead, dimOpacity, badgeColor, badgeText }.
  void setCrosshairStyle(const em::val& cfg) {
    VroomCrosshairStyle s{};
    s.mode = cfg["mode"].as<int32_t>();
    s.line_style = cfg["lineStyle"].as<int32_t>();
    s.line_width_px = cfg["lineWidthPx"].as<float>();
    s.time_format = cfg["timeFormat"].as<int32_t>();
    s.hour12 = cfg["hour12"].as<bool>() ? 1 : 0;
    s.simple_height = cfg["simpleHeight"].as<float>();
    s.dim_ahead = cfg["dimAhead"].as<bool>() ? 1 : 0;
    s.dim_opacity = cfg["dimOpacity"].as<float>();
    s.badge_color = cfg["badgeColor"].as<uint32_t>();
    s.badge_text = cfg["badgeText"].as<uint32_t>();
    vroom_chart_set_crosshair_style(chart_, &s);
  }
  void setCrosshairButtonState(bool hovered, bool pinned) {
    vroom_chart_set_crosshair_button_state(chart_, hovered ? 1 : 0,
                                           pinned ? 1 : 0);
  }
  // {left, top, right, bottom, price, timeMs, pane} or null.
  em::val getCrosshairButton() {
    VroomCrosshairButtonHit hit{};
    if (!vroom_chart_get_crosshair_button(chart_, &hit)) return em::val::null();
    return crosshairButtonHit(hit);
  }
  em::val hitTestCrosshairButton(float x, float y) {
    VroomCrosshairButtonHit hit{};
    if (!vroom_chart_hit_test_crosshair_button(chart_, x, y, &hit))
      return em::val::null();
    return crosshairButtonHit(hit);
  }

  void setDraft(double a_time, double a_price, bool has_b, double b_time,
                double b_price, bool guide, uint32_t color, float width,
                int kind) {
    vroom_chart_set_draft(chart_, static_cast<int64_t>(a_time), a_price, has_b,
                          static_cast<int64_t>(b_time), b_price, guide, color,
                          width, kind);
  }
  void startDraftStroke(uint32_t color, float width) {
    vroom_chart_start_draft_stroke(chart_, color, width);
  }
  void appendDraftPoint(double time_ms, double price) {
    vroom_chart_append_draft_point(chart_, static_cast<int64_t>(time_ms), price);
  }
  // `points` is a JS array of {timeMs, price} — the path vertices placed so far.
  // `cursor` is a {timeMs, price} for the rubber-band end, or null/undefined.
  void setDraftPath(const em::val& points, const em::val& cursor, uint32_t color,
                    float width) {
    const size_t n = points["length"].as<size_t>();
    std::vector<VroomDrawPoint> out(n);
    for (size_t i = 0; i < n; ++i) {
      em::val p = points[i];
      out[i].time_ms = static_cast<int64_t>(p["timeMs"].as<double>());
      out[i].price = p["price"].as<double>();
    }
    const bool has_cursor = !cursor.isUndefined() && !cursor.isNull();
    const double cursor_time =
        has_cursor ? cursor["timeMs"].as<double>() : 0.0;
    const double cursor_price = has_cursor ? cursor["price"].as<double>() : 0.0;
    vroom_chart_set_draft_path(chart_, out.data(), static_cast<int32_t>(n),
                               has_cursor, static_cast<int64_t>(cursor_time),
                               cursor_price, color, width);
  }
  void clearDraft() { vroom_chart_clear_draft(chart_); }

  void translateDrawing(int index, double d_time_ms, double d_price) {
    vroom_chart_translate_drawing(chart_, index, static_cast<int64_t>(d_time_ms),
                                  d_price);
  }

  void setSelectedDrawing(int index, int grabbed) {
    vroom_chart_set_selected_drawing(chart_, index, grabbed);
  }
  void moveDrawingEndpoint(int index, int endpoint, double time_ms, double price) {
    vroom_chart_move_drawing_endpoint(chart_, index, endpoint,
                                      static_cast<int64_t>(time_ms), price);
  }
  void moveDrawingVertex(int index, int vertex, double time_ms, double price) {
    vroom_chart_move_drawing_vertex(chart_, index, vertex,
                                    static_cast<int64_t>(time_ms), price);
  }
  // Returns {index, part} of the drawing hit at pixel (x, y), or null.
  em::val hitTestDrawing(float x, float y) {
    int32_t index = -1, part = -1;
    float t = 0.f;
    if (!vroom_chart_hit_test_drawing(chart_, x, y, &index, &part, &t))
      return em::val::null();
    em::val o = em::val::object();
    o.set("index", index);
    o.set("part", part);
    o.set("t", t);
    return o;
  }
  // Returns the {x, y, width, height} pixel bounds of drawing `index`, or null.
  em::val drawingBounds(int index) {
    VroomRect r{};
    if (!vroom_chart_drawing_bounds(chart_, index, &r)) return em::val::null();
    em::val o = em::val::object();
    o.set("x", r.x);
    o.set("y", r.y);
    o.set("width", r.width);
    o.set("height", r.height);
    return o;
  }

  // --- reads ------------------------------------------------------------
  // Returns the continuous {timeMs, price} at pixel (x, y), or null.
  em::val coordAt(float x, float y) {
    VroomCoord c{};
    if (!vroom_chart_coord_at(chart_, x, y, &c)) return em::val::null();
    em::val o = em::val::object();
    o.set("timeMs", static_cast<double>(c.time_ms));
    o.set("price", c.price);
    return o;
  }
  // Returns the {x, y} pixel position of data coord (timeMs, price), or null.
  em::val project(double time_ms, double price) {
    float x = 0.f, y = 0.f;
    if (!vroom_chart_project(chart_, static_cast<int64_t>(time_ms), price, &x, &y))
      return em::val::null();
    em::val o = em::val::object();
    o.set("x", x);
    o.set("y", y);
    return o;
  }

  em::val getAxisMetrics() {
    float yw = 0, xh = 0, ind = 0;
    vroom_chart_get_axis_metrics(chart_, &yw, &xh, &ind);
    em::val o = em::val::object();
    o.set("yAxisWidth", yw);
    o.set("xAxisHeight", xh);
    o.set("indicatorHeight", ind);
    return o;
  }

  // Returns a {timeMs, open, high, low, close, volume} object, or null.
  em::val getCrosshairCandle() {
    VroomCandle c{};
    if (!vroom_chart_get_crosshair_candle(chart_, &c)) return em::val::null();
    em::val o = em::val::object();
    o.set("timeMs", static_cast<double>(c.time_ms));
    o.set("open", c.open);
    o.set("high", c.high);
    o.set("low", c.low);
    o.set("close", c.close);
    o.set("volume", c.volume);
    return o;
  }

  // Returns { timeMs, price, indicatorValue, paneIndex, candle: {timeMs,
  // open, high, low, close, volume} | null }, or null when the crosshair is
  // inactive. Non-finite numbers come back as null. `candle` is null when the crosshair
  // sits on a future candle-aligned slot past the last bar.
  em::val getCrosshairInfo() {
    VroomCrosshairInfo info{};
    if (!vroom_chart_get_crosshair_info(chart_, &info)) return em::val::null();
    em::val o = em::val::object();
    o.set("timeMs", static_cast<double>(info.time_ms));
    o.set("price", std::isfinite(info.price) ? em::val(info.price) : em::val::null());
    o.set("indicatorValue", std::isfinite(info.indicator_value)
                                ? em::val(info.indicator_value)
                                : em::val::null());
    o.set("paneIndex", info.pane_index);
    if (info.has_candle) {
      em::val c = em::val::object();
      c.set("timeMs", static_cast<double>(info.candle.time_ms));
      c.set("open", info.candle.open);
      c.set("high", info.candle.high);
      c.set("low", info.candle.low);
      c.set("close", info.candle.close);
      c.set("volume", info.candle.volume);
      o.set("candle", c);
    } else {
      o.set("candle", em::val::null());
    }
    return o;
  }

  bool isAnimating() { return vroom_chart_is_animating(chart_); }

  // --- font -------------------------------------------------------------
  // `bytes` is a JS Uint8Array holding a .ttf/.otf file. Installs it as the
  // process-global axis typeface (shared by all charts; see fonts.cpp).
  void setTypeface(const em::val& bytes) {
    const size_t len = bytes["length"].as<size_t>();
    if (len == 0) return;
    auto data = SkData::MakeUninitialized(len);
    em::val view{em::typed_memory_view(len, static_cast<uint8_t*>(data->writable_data()))};
    view.call<void>("set", bytes);
    sk_sp<SkFontMgr> mgr = SkFontMgr_New_Custom_Empty();
    if (!mgr) return;
    sk_sp<SkTypeface> tf = mgr->makeFromData(data);
    if (tf) vroom::set_axis_typeface(std::move(tf));
  }

  // --- render -----------------------------------------------------------
  void present() {
    if (!chart_ || width_css_ <= 0 || height_css_ <= 0) return;
    emscripten_webgl_make_context_current(gl_);
    if (!ensureSurface()) return;
    SkCanvas* canvas = surface_->getCanvas();
    canvas->save();
    // The core draws in CSS px; scale up to the device-pixel framebuffer.
    canvas->scale(dpr_, dpr_);
    vroom_chart_draw(chart_, canvas);
    canvas->restore();
    if (gr_context_) gr_context_->flushAndSubmit();
  }

 private:
  static em::val crosshairButtonHit(const VroomCrosshairButtonHit& hit) {
    em::val pane = em::val::object();
    pane.set("left", hit.pane_left);
    pane.set("top", hit.pane_top);
    pane.set("right", hit.pane_right);
    pane.set("bottom", hit.pane_bottom);

    em::val o = em::val::object();
    o.set("left", hit.left);
    o.set("top", hit.top);
    o.set("right", hit.right);
    o.set("bottom", hit.bottom);
    o.set("price", hit.price);
    o.set("timeMs", static_cast<double>(hit.time_ms));
    o.set("pane", pane);
    return o;
  }

  void initGL() {
    EmscriptenWebGLContextAttributes attrs;
    emscripten_webgl_init_context_attributes(&attrs);
    attrs.alpha = false;
    attrs.depth = false;
    attrs.stencil = true;     // Skia clips/paths want a stencil buffer
    attrs.antialias = false;  // Skia does its own AA
    attrs.majorVersion = 2;   // WebGL2
    attrs.premultipliedAlpha = true;
    gl_ = emscripten_webgl_create_context(canvas_selector_.c_str(), &attrs);
    if (gl_ <= 0) return;
    emscripten_webgl_make_context_current(gl_);
    // Native interface resolves WebGL entry points under emscripten (works
    // across Skia revisions; the GrGLInterfaces::MakeWebGL helper only exists in
    // newer trees).
    auto interface = GrGLMakeNativeInterface();
    gr_context_ = GrDirectContexts::MakeGL(interface);
  }

  // (Re)create the on-screen surface wrapping the canvas's default framebuffer.
  bool ensureSurface() {
    if (!gr_context_) return false;
    const int pw = static_cast<int>(width_css_ * dpr_);
    const int ph = static_cast<int>(height_css_ * dpr_);
    if (surface_ && surface_->width() == pw && surface_->height() == ph) {
      return true;
    }

    GrGLFramebufferInfo fb_info;
    fb_info.fFBOID = 0;            // default framebuffer (the canvas)
    fb_info.fFormat = GL_RGBA8;    // matches the requested context

    GrBackendRenderTarget target =
        GrBackendRenderTargets::MakeGL(pw, ph, /*sampleCnt=*/0,
                                       /*stencilBits=*/8, fb_info);
    SkSurfaceProps props;
    surface_ = SkSurfaces::WrapBackendRenderTarget(
        gr_context_.get(), target, kBottomLeft_GrSurfaceOrigin,
        kRGBA_8888_SkColorType, /*colorSpace=*/nullptr, &props);
    return surface_ != nullptr;
  }

  std::string canvas_selector_;
  VroomChart* chart_ = nullptr;
  EMSCRIPTEN_WEBGL_CONTEXT_HANDLE gl_ = 0;
  sk_sp<GrDirectContext> gr_context_;
  sk_sp<SkSurface> surface_;
  float width_css_ = 0.f;
  float height_css_ = 0.f;
  float dpr_ = 1.f;
};

}  // namespace

EMSCRIPTEN_BINDINGS(vroom_web) {
  em::class_<WebChart>("WebChart")
      .constructor<std::string>()
      .function("setCandles", &WebChart::setCandles)
      .function("setSize", &WebChart::setSize)
      .function("setColor", &WebChart::setColor)
      .function("setFloat", &WebChart::setFloat)
      .function("setVisibleRange", &WebChart::setVisibleRange)
      .function("setDefaultCandleWidth", &WebChart::setDefaultCandleWidth)
      .function("setChartType", &WebChart::setChartType)
      .function("setPriceScaleMode", &WebChart::setPriceScaleMode)
      .function("setMorph", &WebChart::setMorph)
      .function("getVisibleRange", &WebChart::getVisibleRange)
      .function("resetView", &WebChart::resetView)
      .function("resetPriceScale", &WebChart::resetPriceScale)
      .function("setAutoscaleY", &WebChart::setAutoscaleY)
      .function("getVisiblePriceEnvelope", &WebChart::getVisiblePriceEnvelope)
      .function("preservePriceEnvelope", &WebChart::preservePriceEnvelope)
      .function("beginIntervalMorph", &WebChart::beginIntervalMorph)
      .function("beginStreamMorph", &WebChart::beginStreamMorph)
      .function("setLoading", &WebChart::setLoading)
      .function("beginLoadingMorph", &WebChart::beginLoadingMorph)
      .function("setLoadingMorph", &WebChart::setLoadingMorph)
      .function("beginLoadingReveal", &WebChart::beginLoadingReveal)
      .function("setIntervalMorph", &WebChart::setIntervalMorph)
      .function("pan", &WebChart::pan)
      .function("translate", &WebChart::translate)
      .function("zoom", &WebChart::zoom)
      .function("scalePriceAxis", &WebChart::scalePriceAxis)
      .function("scaleTimeAxis", &WebChart::scaleTimeAxis)
      .function("resizeIndicatorPane", &WebChart::resizeIndicatorPane)
      .function("scaleIndicatorAxis", &WebChart::scaleIndicatorAxis)
      .function("getAxisMetrics", &WebChart::getAxisMetrics)
      .function("setCrosshair", &WebChart::setCrosshair)
      .function("setCrosshairData", &WebChart::setCrosshairData)
      .function("clearCrosshair", &WebChart::clearCrosshair)
      .function("getCrosshairCandle", &WebChart::getCrosshairCandle)
      .function("getCrosshairInfo", &WebChart::getCrosshairInfo)
      .function("setPanes", &WebChart::setPanes)
      .function("setLayer", &WebChart::setLayer)
      .function("removeLayer", &WebChart::removeLayer)
      .function("clearLayers", &WebChart::clearLayers)
      .function("setVolume", &WebChart::setVolume)
      .function("setVolumeCollapse", &WebChart::setVolumeCollapse)
      .function("setAxisCollapse", &WebChart::setAxisCollapse)
      .function("setDrawings", &WebChart::setDrawings)
      .function("setLiquidity", &WebChart::setLiquidity)
      .function("setPriceLines", &WebChart::setPriceLines)
      .function("hitTestPriceLine", &WebChart::hitTestPriceLine)
      .function("setPriceLineHover", &WebChart::setPriceLineHover)
      .function("setPriceLineDrag", &WebChart::setPriceLineDrag)
      .function("setFootprints", &WebChart::setFootprints)
      .function("hitTestFootprint", &WebChart::hitTestFootprint)
      .function("setFootprintHover", &WebChart::setFootprintHover)
      .function("setCrosshairButton", &WebChart::setCrosshairButton)
      .function("setCrosshairStyle", &WebChart::setCrosshairStyle)
      .function("setCrosshairButtonState", &WebChart::setCrosshairButtonState)
      .function("getCrosshairButton", &WebChart::getCrosshairButton)
      .function("hitTestCrosshairButton", &WebChart::hitTestCrosshairButton)
      .function("setDraft", &WebChart::setDraft)
      .function("startDraftStroke", &WebChart::startDraftStroke)
      .function("appendDraftPoint", &WebChart::appendDraftPoint)
      .function("setDraftPath", &WebChart::setDraftPath)
      .function("clearDraft", &WebChart::clearDraft)
      .function("translateDrawing", &WebChart::translateDrawing)
      .function("setPositionGeometry", &WebChart::setPositionGeometry)
      .function("setSelectedDrawing", &WebChart::setSelectedDrawing)
      .function("moveDrawingEndpoint", &WebChart::moveDrawingEndpoint)
      .function("moveDrawingVertex", &WebChart::moveDrawingVertex)
      .function("hitTestDrawing", &WebChart::hitTestDrawing)
      .function("drawingBounds", &WebChart::drawingBounds)
      .function("coordAt", &WebChart::coordAt)
      .function("project", &WebChart::project)
      .function("setTypeface", &WebChart::setTypeface)
      .function("isAnimating", &WebChart::isAnimating)
      .function("present", &WebChart::present);
}
