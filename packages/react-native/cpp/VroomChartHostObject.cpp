#include "VroomChartHostObject.h"

#include <cstring>
#include <string>
#include <vector>

#include "VroomFontMgr.h"
#include "chart.h"
#include "chart_internal.h"
#include "fonts.h"
#include "vroom/vroom_chart.h"

// RN-Skia headers.
#include "JsiSkNativeObjects.h"
#include "JsiSkPicture.h"

#if defined(__ANDROID__)
#include <algorithm>
#include <cmath>

#include "include/core/SkBitmap.h"
#include "include/core/SkCanvas.h"
#include "include/core/SkData.h"
#include "include/core/SkImageInfo.h"
#include "include/core/SkSerialProcs.h"
#include "include/core/SkTypeface.h"
#endif

namespace vroom {

namespace jsi = facebook::jsi;

ChartHostObject::ChartHostObject() {
  chart_ = vroom_chart_create(nullptr, nullptr);
}

ChartHostObject::~ChartHostObject() {
  if (chart_) {
    vroom_chart_destroy(chart_);
    chart_ = nullptr;
  }
}

std::vector<jsi::PropNameID> ChartHostObject::getPropertyNames(
    jsi::Runtime& rt) {
  std::vector<jsi::PropNameID> out;
  out.reserve(42);
  out.push_back(jsi::PropNameID::forAscii(rt, "setCandles"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setSize"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setColor"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setFloat"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setFont"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setBadgeFont"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setVisibleRange"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setDefaultCandleWidth"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setChartType"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setPriceScaleMode"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setMorph"));
  out.push_back(jsi::PropNameID::forAscii(rt, "beginPriceIndicatorMorph"));
  out.push_back(jsi::PropNameID::forAscii(rt, "getVisibleRange"));
  out.push_back(jsi::PropNameID::forAscii(rt, "resetView"));
  out.push_back(jsi::PropNameID::forAscii(rt, "resetPriceScale"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setAutoscaleY"));
  out.push_back(jsi::PropNameID::forAscii(rt, "getVisiblePriceEnvelope"));
  out.push_back(jsi::PropNameID::forAscii(rt, "preservePriceEnvelope"));
  out.push_back(jsi::PropNameID::forAscii(rt, "beginIntervalMorph"));
  out.push_back(jsi::PropNameID::forAscii(rt, "beginStreamMorph"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setLoading"));
  out.push_back(jsi::PropNameID::forAscii(rt, "beginLoadingMorph"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setLoadingMorph"));
  out.push_back(jsi::PropNameID::forAscii(rt, "beginLoadingReveal"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setIntervalMorph"));
  out.push_back(jsi::PropNameID::forAscii(rt, "pan"));
  out.push_back(jsi::PropNameID::forAscii(rt, "translate"));
  out.push_back(jsi::PropNameID::forAscii(rt, "zoom"));
  out.push_back(jsi::PropNameID::forAscii(rt, "scalePriceAxis"));
  out.push_back(jsi::PropNameID::forAscii(rt, "scaleTimeAxis"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setGestureFrames"));
  out.push_back(jsi::PropNameID::forAscii(rt, "getAxisMetrics"));
  out.push_back(jsi::PropNameID::forAscii(rt, "isAnimating"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setCrosshair"));
  out.push_back(jsi::PropNameID::forAscii(rt, "clearCrosshair"));
  out.push_back(jsi::PropNameID::forAscii(rt, "getCrosshairCandle"));
  out.push_back(jsi::PropNameID::forAscii(rt, "getCrosshairInfo"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setRSI"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setMACD"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setATR"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setOverlays"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setVWAP"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setBollinger"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setIchimoku"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setFairValueGaps"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setVolume"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setVolumeCollapse"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setAxisCollapse"));
  out.push_back(jsi::PropNameID::forAscii(rt, "coordAt"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setPriceLines"));
  out.push_back(jsi::PropNameID::forAscii(rt, "hitTestPriceLine"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setPriceLineHover"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setPriceLineDrag"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setDrawings"));
  out.push_back(jsi::PropNameID::forAscii(rt, "hitTestDrawing"));
  out.push_back(jsi::PropNameID::forAscii(rt, "drawingBounds"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setSelectedDrawing"));
  out.push_back(jsi::PropNameID::forAscii(rt, "moveDrawingEndpoint"));
  out.push_back(jsi::PropNameID::forAscii(rt, "moveDrawingVertex"));
  out.push_back(jsi::PropNameID::forAscii(rt, "translateDrawing"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setDraft"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setDraftPath"));
  out.push_back(jsi::PropNameID::forAscii(rt, "startDraftStroke"));
  out.push_back(jsi::PropNameID::forAscii(rt, "appendDraftPoint"));
  out.push_back(jsi::PropNameID::forAscii(rt, "clearDraft"));
  out.push_back(jsi::PropNameID::forAscii(rt, "project"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setFootprints"));
  out.push_back(jsi::PropNameID::forAscii(rt, "hitTestFootprint"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setFootprintHover"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setCrosshairButton"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setCrosshairStyle"));
  out.push_back(jsi::PropNameID::forAscii(rt, "setCrosshairButtonState"));
  out.push_back(jsi::PropNameID::forAscii(rt, "getCrosshairButton"));
  out.push_back(jsi::PropNameID::forAscii(rt, "hitTestCrosshairButton"));
  out.push_back(jsi::PropNameID::forAscii(rt, "render"));
  return out;
}

namespace {
// Reads a JS `{ timeMs, price }[]` into core draw points. Non-arrays read as
// empty, so a malformed list renders nothing rather than throwing.
std::vector<VroomDrawPoint> readDrawPoints(jsi::Runtime& rt,
                                           const jsi::Value& v) {
  std::vector<VroomDrawPoint> out;
  if (!v.isObject()) return out;
  auto obj = v.asObject(rt);
  if (!obj.isArray(rt)) return out;
  auto arr = obj.asArray(rt);
  const size_t len = arr.size(rt);
  out.resize(len);
  for (size_t i = 0; i < len; ++i) {
    auto p = arr.getValueAtIndex(rt, i).asObject(rt);
    out[i].time_ms =
        static_cast<int64_t>(p.getProperty(rt, "timeMs").asNumber());
    out[i].price = p.getProperty(rt, "price").asNumber();
  }
  return out;
}

double numberProp(jsi::Runtime& rt, const jsi::Object& o, const char* key,
                  double fallback) {
  auto v = o.getProperty(rt, key);
  return v.isNumber() ? v.asNumber() : fallback;
}
}  // namespace

namespace {
jsi::Value crosshairButtonHit(jsi::Runtime& rt,
                              const VroomCrosshairButtonHit& hit) {
  jsi::Object pane(rt);
  pane.setProperty(rt, "left", hit.pane_left);
  pane.setProperty(rt, "top", hit.pane_top);
  pane.setProperty(rt, "right", hit.pane_right);
  pane.setProperty(rt, "bottom", hit.pane_bottom);

  jsi::Object obj(rt);
  obj.setProperty(rt, "left", hit.left);
  obj.setProperty(rt, "top", hit.top);
  obj.setProperty(rt, "right", hit.right);
  obj.setProperty(rt, "bottom", hit.bottom);
  obj.setProperty(rt, "price", hit.price);
  obj.setProperty(rt, "timeMs", static_cast<double>(hit.time_ms));
  obj.setProperty(rt, "pane", std::move(pane));
  return obj;
}

// Sets `tf` from the font file bytes in `arg`, or clears it without any. False
// when the bytes match `last`, leaving `tf` as it was.
bool loadFont(jsi::Runtime& rt, const jsi::Value& arg, sk_sp<SkData>& last,
              sk_sp<SkTypeface>& tf) {
  sk_sp<SkData> data;
  if (arg.isObject() && arg.asObject(rt).isArrayBuffer(rt)) {
    auto buf = arg.asObject(rt).getArrayBuffer(rt);
    data = SkData::MakeWithCopy(buf.data(rt), buf.size(rt));
  }
  if (data ? data->equals(last.get()) : !last) return false;
  last = data;
  static const sk_sp<SkFontMgr> mgr = vroom::makePlatformFontMgr();
  tf = data && mgr ? mgr->makeFromData(std::move(data)) : nullptr;
  return true;
}
}  // namespace

#if defined(__ANDROID__)
// Android only: RN-Skia lives in librnskia.so, vroom in libvroomchart.so, and
// each statically links its own libskia.a. A JsiSkPicture constructed here has
// our .so's RTTI, so RN-Skia's dynamic_pointer_cast fails with "Expected a
// Skia object of a different type". iOS statically links one binary, so the
// iOS wrap below can hand the sk_sp<SkPicture> through directly.
//
// Crossing that boundary used to serialize the chart picture and call
// Skia.Picture.MakePicture(bytes). Default SkPicture::serialize() embeds the
// Android system typeface (Noto-scale, megabytes) on every pan/zoom frame;
// Hermes never kept up and the process was OOM-killed (~3 GB RSS in ~10s).
//
// Preferred path: rasterize in *our* Skia and hand RN-Skia raw pixels via
// Skia.Image.MakeImage — memory is one framebuffer, labels stay correct.
// Fallback: still serialize, but with kDontIncludeData so the system font file
// is not copied; MakePicture re-resolves sans-serif on RN-Skia's side.
namespace {
class SkDataMutableBuffer : public facebook::jsi::MutableBuffer {
 public:
  explicit SkDataMutableBuffer(sk_sp<SkData> data) : data_(std::move(data)) {}
  size_t size() const override { return data_->size(); }
  uint8_t* data() override {
    return const_cast<uint8_t*>(
        static_cast<const uint8_t*>(data_->data()));
  }

 private:
  sk_sp<SkData> data_;
};

jsi::Value skiaApiObject(jsi::Runtime& rt, const char* name) {
  auto skiaApi = rt.global().getProperty(rt, "SkiaApi");
  if (!skiaApi.isObject()) return jsi::Value::undefined();
  auto prop = skiaApi.asObject(rt).getProperty(rt, name);
  return prop.isObject() ? std::move(prop) : jsi::Value::undefined();
}

// Uint8Array-shaped `{ buffer }` — MakePicture and Data.fromBytes both
// read the ArrayBuffer off that property.
jsi::Object bytesLike(jsi::Runtime& rt, sk_sp<SkData> data) {
  auto buffer = std::make_shared<SkDataMutableBuffer>(std::move(data));
  jsi::ArrayBuffer arrayBuffer(rt, buffer);
  jsi::Object arg(rt);
  arg.setProperty(rt, "buffer", arrayBuffer);
  return arg;
}

// setFont and setBadgeFont typefaces exist only as bytes, so they travel with
// the picture.
sk_sp<const SkData> serializeTypeface(SkTypeface* tf, void*) {
  if (!tf) return nullptr;
  return tf->serialize(tf == vroom::axis_typeface().get()
                           ? SkTypeface::SerializeBehavior::kDontIncludeData
                           : SkTypeface::SerializeBehavior::kDoIncludeData);
}

jsi::Value wrapSerializedPicture(jsi::Runtime& rt, const sk_sp<SkPicture>& pic) {
  SkSerialProcs procs;
  procs.fTypefaceProc = serializeTypeface;
  sk_sp<SkData> serialized = pic->serialize(&procs);
  if (!serialized) return jsi::Value::null();

  auto pictureFactory = skiaApiObject(rt, "Picture");
  if (pictureFactory.isUndefined()) return jsi::Value::null();
  auto pictureFactoryObj = pictureFactory.asObject(rt);
  const char* makePictureName = pictureFactoryObj.hasProperty(rt, "Make")
                                    ? "Make"
                                    : "MakePicture";
  auto makePicture =
      pictureFactoryObj.getPropertyAsFunction(rt, makePictureName);

  // Skia 2.11's NativeState host methods recover the factory via `this`
  // (`fromThis` → "Expected PictureFactory but got non-object" if unbound).
  return makePicture.callWithThis(rt, pictureFactoryObj,
                                  bytesLike(rt, std::move(serialized)));
}

jsi::Value wrapRasterImage(jsi::Runtime& rt, const sk_sp<SkPicture>& pic,
                           float dpr) {
  const SkRect cull = pic->cullRect();
  const float scale = dpr > 0.f ? dpr : 1.f;
  const int w =
      std::max(1, static_cast<int>(std::ceil(cull.width() * scale)));
  const int h =
      std::max(1, static_cast<int>(std::ceil(cull.height() * scale)));

  // Reused across frames on this JS thread so pan/zoom doesn't heap-allocate
  // a new bitmap every time. Multiple charts share it; a size change reallocs.
  thread_local SkBitmap raster;
  const auto info = SkImageInfo::MakeN32Premul(w, h);
  if ((raster.width() != w || raster.height() != h) &&
      !raster.tryAllocPixels(info)) {
    return jsi::Value::null();
  }
  raster.eraseColor(SK_ColorTRANSPARENT);
  SkCanvas canvas(raster);
  canvas.scale(scale, scale);
  canvas.translate(-cull.left(), -cull.top());
  canvas.drawPicture(pic);

  SkPixmap pixmap;
  if (!raster.peekPixels(&pixmap) || pixmap.addr() == nullptr) {
    return jsi::Value::null();
  }
  sk_sp<SkData> pixels =
      SkData::MakeWithCopy(pixmap.addr(), pixmap.computeByteSize());
  if (!pixels) return jsi::Value::null();

  auto dataFactory = skiaApiObject(rt, "Data");
  auto imageFactory = skiaApiObject(rt, "Image");
  if (dataFactory.isUndefined() || imageFactory.isUndefined()) {
    return jsi::Value::null();
  }
  auto dataFactoryObj = dataFactory.asObject(rt);
  auto imageFactoryObj = imageFactory.asObject(rt);
  auto fromBytes = dataFactoryObj.getPropertyAsFunction(rt, "fromBytes");
  // v2: MakeImage; early v3: MakeRasterImage; v3.8+: MakeRaster.
  const char* makeImageName = imageFactoryObj.hasProperty(rt, "MakeRaster")
                                  ? "MakeRaster"
                                  : imageFactoryObj.hasProperty(rt, "MakeRasterImage")
                                        ? "MakeRasterImage"
                                        : "MakeImage";
  auto makeImage = imageFactoryObj.getPropertyAsFunction(rt, makeImageName);

  auto skData =
      fromBytes.callWithThis(rt, dataFactoryObj, bytesLike(rt, std::move(pixels)));
  if (!skData.isObject()) return jsi::Value::null();

  jsi::Object imageInfo(rt);
  imageInfo.setProperty(rt, "width", static_cast<double>(w));
  imageInfo.setProperty(rt, "height", static_cast<double>(h));
  imageInfo.setProperty(rt, "colorType",
                        static_cast<double>(pixmap.colorType()));
  imageInfo.setProperty(rt, "alphaType",
                        static_cast<double>(pixmap.alphaType()));
  return makeImage.callWithThis(rt, imageFactoryObj, imageInfo, skData,
                                static_cast<double>(pixmap.rowBytes()));
}
}  // namespace

static facebook::jsi::Value wrapPicture(facebook::jsi::Runtime& rt,
                                       const sk_sp<SkPicture>& pic,
                                       float dpr = 1.f) {
  if (!pic) return facebook::jsi::Value::null();
  auto image = wrapRasterImage(rt, pic, dpr);
  if (!image.isNull()) return image;
  return wrapSerializedPicture(rt, pic);
}
#else
// Shared helper: wraps a fresh picture for return to JS. Memory pressure is
// applied inside JsiSkPicture::create (NativeObject::create reads
// getMemoryPressure() → picture->approximateBytesUsed()).
static facebook::jsi::Value wrapPicture(facebook::jsi::Runtime& rt,
                                       const sk_sp<SkPicture>& pic,
                                       float /*dpr*/ = 1.f) {
  if (!pic) return facebook::jsi::Value::null();
  auto host =
      std::make_shared<RNSkia::JsiSkPicture>(/*context=*/nullptr, pic);
  return RNSkia::makeJsiObject(rt, host);
}
#endif

template <typename Fn>
jsi::Function ChartHostObject::lockedFunction(jsi::Runtime& rt,
                                              const jsi::PropNameID& name,
                                              unsigned int paramCount,
                                              Fn fn) {
  return jsi::Function::createFromHostFunction(
      rt, name, paramCount,
      [this, fn = std::move(fn)](jsi::Runtime& rt2,
                                 const jsi::Value& thisVal,
                                 const jsi::Value* args,
                                 size_t count) -> jsi::Value {
        std::lock_guard<std::mutex> lock(mutex_);
        return fn(rt2, thisVal, args, count);
      });
}

jsi::Value ChartHostObject::gestureFrame(jsi::Runtime& rt) {
  if (!gestureFrames_) return jsi::Value::null();
  return wrapPicture(rt, render_chart_picture(chart_), chart_->px_ratio);
}

jsi::Value ChartHostObject::get(jsi::Runtime& rt,
                                const jsi::PropNameID& propName) {
  const std::string name = propName.utf8(rt);

  if (name == "setGestureFrames") {
    // setGestureFrames(on) — whether the gesture calls render a frame to
    // return. Off when another runtime draws every frame anyway.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setGestureFrames"),
        1,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count >= 1) gestureFrames_ = args[0].getBool();
          return jsi::Value::undefined();
        });
  }

  if (name == "setCandles") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setCandles"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1 || !args[0].isObject()) return jsi::Value::undefined();
          auto obj = args[0].asObject(rt2);
          if (!obj.isArrayBuffer(rt2)) return jsi::Value::undefined();
          auto buf = obj.getArrayBuffer(rt2);

          const size_t bytes = buf.size(rt2);
          const size_t n = bytes / sizeof(VroomCandle);
          if (n == 0 || n * sizeof(VroomCandle) != bytes) {
            return jsi::Value::undefined();
          }
          const auto* data =
              reinterpret_cast<const VroomCandle*>(buf.data(rt2));
          vroom_chart_set_candles(chart_, data, n);
          return jsi::Value::undefined();
        });
  }

  if (name == "setSize") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setSize"),
        3,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 3) return jsi::Value::undefined();
          const float w = static_cast<float>(args[0].asNumber());
          const float h = static_cast<float>(args[1].asNumber());
          const float r = static_cast<float>(args[2].asNumber());
          vroom_chart_set_size(chart_, w, h, r);
          return jsi::Value::undefined();
        });
  }

  if (name == "setColor") {
    // setColor(keyIndex, argb) — keyIndex is a VroomColorKey; argb is a packed
    // 0xAARRGGBB integer. The core bounds-checks the key and marks dirty.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setColor"),
        2,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::undefined();
          const int key = static_cast<int>(args[0].asNumber());
          const uint32_t argb =
              static_cast<uint32_t>(args[1].asNumber());
          vroom_chart_set_color(chart_, static_cast<VroomColorKey>(key), argb);
          return jsi::Value::undefined();
        });
  }

  if (name == "setFloat") {
    // setFloat(keyIndex, value) — keyIndex is a VroomFloatKey (e.g. wick width).
    // The core bounds-checks the key and marks dirty.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setFloat"),
        2,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::undefined();
          const int key = static_cast<int>(args[0].asNumber());
          vroom_chart_set_float(chart_, static_cast<VroomFloatKey>(key),
                                static_cast<float>(args[1].asNumber()));
          return jsi::Value::undefined();
        });
  }

  if (name == "setFont" || name == "setBadgeFont") {
    // setFont(data?) / setBadgeFont(data?) — a font file's bytes for the
    // chart's text / its badges; none restores the fallback.
    const bool badge = name == "setBadgeFont";
    return lockedFunction(
        rt,
        propName,
        1,
        [this, badge](jsi::Runtime& rt2,
                      const jsi::Value& /*thisVal*/,
                      const jsi::Value* args,
                      size_t count) -> jsi::Value {
          if (count > 0 &&
              loadFont(rt2, args[0], badge ? badge_font_data_ : font_data_,
                       badge ? chart_->badge_typeface : chart_->typeface)) {
            vroom::labels::recompute_axis_width(*chart_);
            chart_->mark_dirty();
          }
          return jsi::Value::undefined();
        });
  }

  if (name == "setVisibleRange") {
    // Pass 0,0 to clear (show all).
    // Timestamps are Number on the JS side — fine for ms-since-epoch since
    // those fit in 53 bits well past year 285,000.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setVisibleRange"),
        2,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::undefined();
          const int64_t s = static_cast<int64_t>(args[0].asNumber());
          const int64_t e = static_cast<int64_t>(args[1].asNumber());
          vroom_chart_set_visible_range(chart_, s, e);
          return jsi::Value::undefined();
        });
  }

  if (name == "setDefaultCandleWidth") {
    // setDefaultCandleWidth(px) — target candle body width for initial framing.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setDefaultCandleWidth"),
        1,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1) return jsi::Value::undefined();
          vroom_chart_set_default_candle_width(
              chart_, static_cast<float>(args[0].asNumber()));
          return jsi::Value::undefined();
        });
  }

  if (name == "setChartType") {
    // setChartType(mode) — 0 = candlesticks (default), 1 = line chart.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setChartType"),
        1,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1) return jsi::Value::undefined();
          vroom_chart_set_chart_type(
              chart_, static_cast<int32_t>(args[0].asNumber()));
          return jsi::Value::undefined();
        });
  }

  if (name == "setPriceScaleMode") {
    // setPriceScaleMode(mode) — 0 = linear (default), 1 = logarithmic.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setPriceScaleMode"),
        1,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1) return jsi::Value::undefined();
          vroom_chart_set_price_scale_mode(
              chart_, static_cast<int32_t>(args[0].asNumber()));
          return jsi::Value::undefined();
        });
  }

  if (name == "setMorph") {
    // setMorph(collapse, fade) — candle↔line blend for animated transitions.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setMorph"),
        2,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::undefined();
          vroom_chart_set_morph(chart_,
                                static_cast<float>(args[0].asNumber()),
                                static_cast<float>(args[1].asNumber()));
          return jsi::Value::undefined();
        });
  }

  if (name == "beginPriceIndicatorMorph") {
    // beginPriceIndicatorMorph(mode) — blend the price line's style into the
    // next theme over the candle↔line morph heading to `mode`.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "beginPriceIndicatorMorph"),
        1,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1) return jsi::Value::undefined();
          vroom_chart_begin_price_indicator_morph(
              chart_, static_cast<int32_t>(args[0].asNumber()));
          return jsi::Value::undefined();
        });
  }

  if (name == "getVisibleRange") {
    // getVisibleRange() -> { startMs, endMs }. Both 0 while uninitialized.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "getVisibleRange"),
        0,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* /*args*/,
               size_t /*count*/) -> jsi::Value {
          int64_t s = 0, e = 0;
          vroom_chart_get_visible_range(chart_, &s, &e);
          jsi::Object obj(rt2);
          obj.setProperty(rt2, "startMs", static_cast<double>(s));
          obj.setProperty(rt2, "endMs", static_cast<double>(e));
          return obj;
        });
  }

  if (name == "resetView") {
    // resetView() — reframe the most recent candles and re-enable y auto-fit.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "resetView"),
        0,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* /*args*/,
               size_t /*count*/) -> jsi::Value {
          vroom_chart_reset_view(chart_);
          return jsi::Value::undefined();
        });
  }

  if (name == "resetPriceScale") {
    // resetPriceScale() — re-enable y auto-fit, leaving the time window alone.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "resetPriceScale"),
        0,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* /*args*/,
               size_t /*count*/) -> jsi::Value {
          vroom_chart_reset_price_scale(chart_);
          return jsi::Value::undefined();
        });
  }

  if (name == "setAutoscaleY") {
    // setAutoscaleY(enabled, animate) — opt-in eased y auto-fit while panning.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setAutoscaleY"),
        2,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::undefined();
          vroom_chart_set_autoscale_y(chart_, args[0].getBool() ? 1 : 0,
                                      args[1].getBool() ? 1 : 0);
          return jsi::Value::undefined();
        });
  }

  if (name == "getVisiblePriceEnvelope") {
    // getVisiblePriceEnvelope() -> { low, high } | null. The extent the visible
    // candles occupy, not the (wider) axis range. No rendering.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "getVisiblePriceEnvelope"),
        0,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* /*args*/,
               size_t /*count*/) -> jsi::Value {
          double low = 0.0, high = 0.0;
          if (!vroom_chart_get_visible_price_envelope(chart_, &low, &high)) {
            return jsi::Value::null();
          }
          jsi::Object obj(rt2);
          obj.setProperty(rt2, "low", low);
          obj.setProperty(rt2, "high", high);
          return obj;
        });
  }

  if (name == "preservePriceEnvelope") {
    // preservePriceEnvelope(prevLow, prevHigh) — scale-lock a manual price
    // range across a timeframe switch. No-op in auto-y mode.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "preservePriceEnvelope"),
        2,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::undefined();
          vroom_chart_preserve_price_envelope(chart_, args[0].asNumber(),
                                              args[1].asNumber());
          return jsi::Value::undefined();
        });
  }

  if (name == "beginIntervalMorph") {
    // beginIntervalMorph(mode?) — capture the visible candle geometry so the
    // next setCandles can animate. Optional string `'fade'` or `'transform'`
    // (default). Call before setCandles.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "beginIntervalMorph"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          int32_t mode = 0;
          if (count >= 1 && args[0].isString()) {
            const auto s = args[0].asString(rt2).utf8(rt2);
            mode = s == "fade" ? 1 : 0;
          } else if (count >= 1 && args[0].isNumber()) {
            mode = args[0].asNumber() != 0 ? 1 : 0;
          }
          vroom_chart_begin_interval_morph(chart_, mode);
          return jsi::Value::undefined();
        });
  }

  if (name == "beginStreamMorph") {
    // beginStreamMorph() — capture the visible geometry so the next setCandles
    // can ease a live tick into place. Leaves the axes alone, and continues
    // from the shape on screen when one is still animating. Call before
    // setCandles.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "beginStreamMorph"),
        0,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* /*args*/,
               size_t /*count*/) -> jsi::Value {
          vroom_chart_begin_stream_morph(chart_);
          return jsi::Value::undefined();
        });
  }

  if (name == "setLoading") {
    // setLoading(on, animate?) — show or hide the loading line. `on` must mean
    // "loading *and* holding no data"; the core takes it at face value.
    // `animate` defaults to true; pass false for reduced motion.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setLoading"),
        2,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1) return jsi::Value::undefined();
          const bool on = args[0].isBool() ? args[0].getBool()
                                           : args[0].asNumber() != 0;
          bool animate = true;
          if (count >= 2 && !args[1].isUndefined() && !args[1].isNull()) {
            animate = args[1].isBool() ? args[1].getBool()
                                       : args[1].asNumber() != 0;
          }
          vroom_chart_set_loading(chart_, on ? 1 : 0, animate ? 1 : 0);
          return jsi::Value::undefined();
        });
  }

  if (name == "beginLoadingMorph") {
    // beginLoadingMorph() — hand-off stage one: aim the loading line at the
    // centres of the candles that just landed. Call *after* setCandles, then
    // drive setLoadingMorph from 0 to 1.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "beginLoadingMorph"),
        0,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* /*args*/,
               size_t /*count*/) -> jsi::Value {
          vroom_chart_begin_loading_morph(chart_);
          return jsi::Value::undefined();
        });
  }

  if (name == "setLoadingMorph") {
    // setLoadingMorph(t) — advance stage one. 0 = the frozen sine, 1 = the
    // polyline through the candle centres.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setLoadingMorph"),
        1,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1) return jsi::Value::undefined();
          vroom_chart_set_loading_morph(
              chart_, static_cast<float>(args[0].asNumber()));
          return jsi::Value::undefined();
        });
  }

  if (name == "beginLoadingReveal") {
    // beginLoadingReveal() — hand-off stage two: the bars grow out of the line
    // on the core's own clock. Call once stage one reaches 1; beginStreamMorph
    // and setIntervalMorph are ignored until it lands.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "beginLoadingReveal"),
        0,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* /*args*/,
               size_t /*count*/) -> jsi::Value {
          vroom_chart_begin_loading_reveal(chart_);
          return jsi::Value::undefined();
        });
  }

  if (name == "setIntervalMorph") {
    // setIntervalMorph(t) — advance the capture toward the new candles. `t` is
    // pre-eased progress: 0 = the captured frame, 1 = settled (capture freed).
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setIntervalMorph"),
        1,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1) return jsi::Value::undefined();
          vroom_chart_set_interval_morph(
              chart_, static_cast<float>(args[0].asNumber()));
          return jsi::Value::undefined();
        });
  }

  if (name == "pan") {
    // pan(dx, dy) -> JsiSkPicture
    // Mutates the visible range and renders in one JSI call so gesture
    // handlers don't pay round-trip overhead twice per frame.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "pan"),
        2,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::null();
          const float dx = static_cast<float>(args[0].asNumber());
          const float dy = static_cast<float>(args[1].asNumber());
          vroom_chart_pan(chart_, dx, dy);
          return gestureFrame(rt2);
        });
  }

  if (name == "translate") {
    // translate(dx, dy) -> JsiSkPicture — shifts time + price bounds
    // without rescaling. Wired to the two-finger pan gesture in JS.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "translate"),
        2,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::null();
          const float dx = static_cast<float>(args[0].asNumber());
          const float dy = static_cast<float>(args[1].asNumber());
          vroom_chart_translate(chart_, dx, dy);
          return gestureFrame(rt2);
        });
  }

  if (name == "zoom") {
    // zoom(scaleX, scaleY, fx, fy) -> JsiSkPicture
    // Per-axis multiplicative factors since the last call (> 1 = zoom in).
    // scaleX scales the time window around fx; scaleY scales price around fy.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "zoom"),
        4,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 4) return jsi::Value::null();
          const float sx = static_cast<float>(args[0].asNumber());
          const float sy = static_cast<float>(args[1].asNumber());
          const float fx = static_cast<float>(args[2].asNumber());
          const float fy = static_cast<float>(args[3].asNumber());
          vroom_chart_zoom(chart_, sx, sy, fx, fy);
          return gestureFrame(rt2);
        });
  }

  if (name == "scalePriceAxis") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "scalePriceAxis"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1) return jsi::Value::null();
          const float dy = static_cast<float>(args[0].asNumber());
          vroom_chart_scale_price_axis(chart_, dy);
          return gestureFrame(rt2);
        });
  }

  if (name == "scaleTimeAxis") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "scaleTimeAxis"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1) return jsi::Value::null();
          const float dx = static_cast<float>(args[0].asNumber());
          vroom_chart_scale_time_axis(chart_, dx);
          return gestureFrame(rt2);
        });
  }

  if (name == "getAxisMetrics") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "getAxisMetrics"),
        0,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* /*args*/,
               size_t /*count*/) -> jsi::Value {
          float yw = 0.f, xh = 0.f, ih = 0.f;
          vroom_chart_get_axis_metrics(chart_, &yw, &xh, &ih);
          jsi::Object obj(rt2);
          obj.setProperty(rt2, "yAxisWidth", static_cast<double>(yw));
          obj.setProperty(rt2, "xAxisHeight", static_cast<double>(xh));
          obj.setProperty(rt2, "indicatorHeight", static_cast<double>(ih));
          return obj;
        });
  }

  if (name == "isAnimating") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "isAnimating"),
        0,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* /*args*/,
               size_t /*count*/) -> jsi::Value {
          return jsi::Value(is_animating(chart_));
        });
  }

  if (name == "setCrosshair") {
    // setCrosshair(x, y) -> JsiSkPicture. Activates the crosshair at (x, y) in
    // pixels (y already lifted above the touch on the JS side) and renders.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setCrosshair"),
        2,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::null();
          const float x = static_cast<float>(args[0].asNumber());
          const float y = static_cast<float>(args[1].asNumber());
          vroom_chart_set_crosshair(chart_, x, y);
          return gestureFrame(rt2);
        });
  }

  if (name == "clearCrosshair") {
    // clearCrosshair() -> JsiSkPicture. Hides the crosshair and renders.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "clearCrosshair"),
        0,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* /*args*/,
               size_t /*count*/) -> jsi::Value {
          vroom_chart_clear_crosshair(chart_);
          return gestureFrame(rt2);
        });
  }

  if (name == "getCrosshairCandle") {
    // getCrosshairCandle() -> { timeMs, open, high, low, close, volume } | null.
    // The OHLCV of the candle the crosshair currently snaps to; null when the
    // crosshair is inactive. Cheap to call at gesture rate — no rendering.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "getCrosshairCandle"),
        0,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* /*args*/,
               size_t /*count*/) -> jsi::Value {
          VroomCandle c{};
          if (!vroom_chart_get_crosshair_candle(chart_, &c)) {
            return jsi::Value::null();
          }
          jsi::Object obj(rt2);
          // time_ms fits in 53 bits well past year 285,000, so Number is exact.
          obj.setProperty(rt2, "timeMs", static_cast<double>(c.time_ms));
          obj.setProperty(rt2, "open", c.open);
          obj.setProperty(rt2, "high", c.high);
          obj.setProperty(rt2, "low", c.low);
          obj.setProperty(rt2, "close", c.close);
          obj.setProperty(rt2, "volume", c.volume);
          return obj;
        });
  }

  if (name == "getCrosshairInfo") {
    // getCrosshairInfo() -> { timeMs, price, indicatorKind, indicatorValue,
    // candle: {...} | null } | null. The slot
    // the crosshair snaps to (real candle or a future candle-aligned slot past
    // the last bar); null when the crosshair is inactive. `candle` is null in
    // the empty space ahead of the most recent candle. No rendering.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "getCrosshairInfo"),
        0,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* /*args*/,
               size_t /*count*/) -> jsi::Value {
          VroomCrosshairInfo info{};
          if (!vroom_chart_get_crosshair_info(chart_, &info)) {
            return jsi::Value::null();
          }
          jsi::Object obj(rt2);
          obj.setProperty(rt2, "timeMs", static_cast<double>(info.time_ms));
          obj.setProperty(rt2, "price",
                          std::isfinite(info.price) ? jsi::Value(info.price)
                                                    : jsi::Value::null());
          obj.setProperty(rt2, "indicatorKind",
                          static_cast<double>(info.indicator_kind));
          obj.setProperty(rt2, "indicatorValue",
                          std::isfinite(info.indicator_value)
                              ? jsi::Value(info.indicator_value)
                              : jsi::Value::null());
          if (info.has_candle) {
            jsi::Object c(rt2);
            c.setProperty(rt2, "timeMs",
                          static_cast<double>(info.candle.time_ms));
            c.setProperty(rt2, "open", info.candle.open);
            c.setProperty(rt2, "high", info.candle.high);
            c.setProperty(rt2, "low", info.candle.low);
            c.setProperty(rt2, "close", info.candle.close);
            c.setProperty(rt2, "volume", info.candle.volume);
            obj.setProperty(rt2, "candle", c);
          } else {
            obj.setProperty(rt2, "candle", jsi::Value::null());
          }
          return obj;
        });
  }

  if (name == "setRSI") {
    // setRSI({enabled, period, upperBand, lowerBand, maPeriod, maKind,
    // maVisible, lineColor, lineWidth, lineVisible, maColor, maWidth,
    // bandColor, bandsVisible, extremeFill}) — configures the RSI pane. No
    // render; the next
    // render() picks it up.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setRSI"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1 || !args[0].isObject()) return jsi::Value::undefined();
          auto s = args[0].asObject(rt2);
          VroomRSI cfg{};
          cfg.enabled = s.getProperty(rt2, "enabled").asBool() ? 1 : 0;
          cfg.period = static_cast<int32_t>(
              s.getProperty(rt2, "period").asNumber());
          cfg.upper_band = s.getProperty(rt2, "upperBand").asNumber();
          cfg.lower_band = s.getProperty(rt2, "lowerBand").asNumber();
          cfg.ma_period = static_cast<int32_t>(
              s.getProperty(rt2, "maPeriod").asNumber());
          cfg.ma_kind = static_cast<int32_t>(
              s.getProperty(rt2, "maKind").asNumber());
          cfg.ma_visible = s.getProperty(rt2, "maVisible").asBool() ? 1 : 0;
          cfg.line_color = static_cast<uint32_t>(
              s.getProperty(rt2, "lineColor").asNumber());
          cfg.line_width = static_cast<float>(
              s.getProperty(rt2, "lineWidth").asNumber());
          cfg.line_visible = s.getProperty(rt2, "lineVisible").asBool() ? 1 : 0;
          cfg.ma_color = static_cast<uint32_t>(
              s.getProperty(rt2, "maColor").asNumber());
          cfg.ma_width = static_cast<float>(
              s.getProperty(rt2, "maWidth").asNumber());
          cfg.band_color = static_cast<uint32_t>(
              s.getProperty(rt2, "bandColor").asNumber());
          cfg.bands_visible =
              s.getProperty(rt2, "bandsVisible").asBool() ? 1 : 0;
          cfg.extreme_fill =
              s.getProperty(rt2, "extremeFill").asBool() ? 1 : 0;
          vroom_chart_set_rsi(chart_, &cfg);
          return jsi::Value::undefined();
        });
  }

  if (name == "setMACD") {
    // setMACD({enabled, fast, slow, signal, source, maKind, signalMaKind,
    // lineColor, lineWidth, lineVisible, signalColor, signalWidth,
    // signalVisible, histVisible, histUpColor, histUpFadingColor,
    // histDownColor, histDownFadingColor, zeroColor, zeroVisible}) — configures
    // the MACD pane. No render; the next render() picks it up.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setMACD"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1 || !args[0].isObject()) return jsi::Value::undefined();
          auto s = args[0].asObject(rt2);
          VroomMACD cfg{};
          cfg.enabled = s.getProperty(rt2, "enabled").asBool() ? 1 : 0;
          cfg.fast = static_cast<int32_t>(
              s.getProperty(rt2, "fast").asNumber());
          cfg.slow = static_cast<int32_t>(
              s.getProperty(rt2, "slow").asNumber());
          cfg.signal = static_cast<int32_t>(
              s.getProperty(rt2, "signal").asNumber());
          cfg.source = static_cast<int32_t>(
              s.getProperty(rt2, "source").asNumber());
          cfg.ma_kind = static_cast<int32_t>(
              s.getProperty(rt2, "maKind").asNumber());
          cfg.signal_ma_kind = static_cast<int32_t>(
              s.getProperty(rt2, "signalMaKind").asNumber());
          cfg.line_color = static_cast<uint32_t>(
              s.getProperty(rt2, "lineColor").asNumber());
          cfg.line_width = static_cast<float>(
              s.getProperty(rt2, "lineWidth").asNumber());
          cfg.line_visible =
              s.getProperty(rt2, "lineVisible").asBool() ? 1 : 0;
          cfg.signal_color = static_cast<uint32_t>(
              s.getProperty(rt2, "signalColor").asNumber());
          cfg.signal_width = static_cast<float>(
              s.getProperty(rt2, "signalWidth").asNumber());
          cfg.signal_visible =
              s.getProperty(rt2, "signalVisible").asBool() ? 1 : 0;
          cfg.hist_visible =
              s.getProperty(rt2, "histVisible").asBool() ? 1 : 0;
          cfg.hist_up_color = static_cast<uint32_t>(
              s.getProperty(rt2, "histUpColor").asNumber());
          cfg.hist_up_fading_color = static_cast<uint32_t>(
              s.getProperty(rt2, "histUpFadingColor").asNumber());
          cfg.hist_down_color = static_cast<uint32_t>(
              s.getProperty(rt2, "histDownColor").asNumber());
          cfg.hist_down_fading_color = static_cast<uint32_t>(
              s.getProperty(rt2, "histDownFadingColor").asNumber());
          cfg.zero_color = static_cast<uint32_t>(
              s.getProperty(rt2, "zeroColor").asNumber());
          cfg.zero_visible =
              s.getProperty(rt2, "zeroVisible").asBool() ? 1 : 0;
          vroom_chart_set_macd(chart_, &cfg);
          return jsi::Value::undefined();
        });
  }

  if (name == "setATR") {
    // setATR({enabled, period, smoothing, lineColor, lineWidth}) — configures
    // the ATR pane. No render; the next render() picks it up.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setATR"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1 || !args[0].isObject()) return jsi::Value::undefined();
          auto s = args[0].asObject(rt2);
          VroomATR cfg{};
          cfg.enabled = s.getProperty(rt2, "enabled").asBool() ? 1 : 0;
          cfg.period = static_cast<int32_t>(
              s.getProperty(rt2, "period").asNumber());
          cfg.smoothing = static_cast<int32_t>(
              s.getProperty(rt2, "smoothing").asNumber());
          cfg.line_color = static_cast<uint32_t>(
              s.getProperty(rt2, "lineColor").asNumber());
          cfg.line_width = static_cast<float>(
              s.getProperty(rt2, "lineWidth").asNumber());
          vroom_chart_set_atr(chart_, &cfg);
          return jsi::Value::undefined();
        });
  }

  if (name == "setOverlays") {
    // setOverlays([{ kind, period, source, color, width }, ...]) — replaces the
    // full set of MA/EMA overlay lines. No render; the next render() picks it up.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setOverlays"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1 || !args[0].isObject()) return jsi::Value::undefined();
          auto obj = args[0].asObject(rt2);
          if (!obj.isArray(rt2)) return jsi::Value::undefined();
          auto arr = obj.asArray(rt2);
          const size_t len = arr.size(rt2);
          std::vector<VroomOverlay> overlays;
          overlays.reserve(len);
          for (size_t i = 0; i < len; ++i) {
            auto o = arr.getValueAtIndex(rt2, i).asObject(rt2);
            VroomOverlay ov;
            ov.kind = static_cast<int32_t>(
                o.getProperty(rt2, "kind").asNumber());
            ov.period = static_cast<int32_t>(
                o.getProperty(rt2, "period").asNumber());
            ov.source = static_cast<int32_t>(
                o.getProperty(rt2, "source").asNumber());
            ov.color = static_cast<uint32_t>(
                o.getProperty(rt2, "color").asNumber());
            ov.width = static_cast<float>(
                o.getProperty(rt2, "width").asNumber());
            overlays.push_back(ov);
          }
          vroom_chart_set_overlays(chart_, overlays.data(), overlays.size());
          return jsi::Value::undefined();
        });
  }

  if (name == "setVWAP") {
    // setVWAP({enabled, resetOffsetMin, color, width}) — session VWAP overlay.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setVWAP"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1 || !args[0].isObject()) return jsi::Value::undefined();
          auto s = args[0].asObject(rt2);
          VroomVWAP cfg{};
          cfg.enabled = s.getProperty(rt2, "enabled").asBool() ? 1 : 0;
          cfg.reset_offset_min = static_cast<int32_t>(
              s.getProperty(rt2, "resetOffsetMin").asNumber());
          cfg.color = static_cast<uint32_t>(
              s.getProperty(rt2, "color").asNumber());
          cfg.width = static_cast<float>(
              s.getProperty(rt2, "width").asNumber());
          vroom_chart_set_vwap(chart_, &cfg);
          return jsi::Value::undefined();
        });
  }

  if (name == "setBollinger") {
    // setBollinger({enabled, period, mult, source, basisKind, upperColor,
    // upperWidth, middleColor, middleWidth, lowerColor, lowerWidth,
    // fillEnabled, fillOpacity}) — Bollinger Bands overlay. No render; the
    // next render() picks it up.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setBollinger"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1 || !args[0].isObject()) return jsi::Value::undefined();
          auto s = args[0].asObject(rt2);
          VroomBollinger cfg{};
          cfg.enabled = s.getProperty(rt2, "enabled").asBool() ? 1 : 0;
          cfg.period = static_cast<int32_t>(
              s.getProperty(rt2, "period").asNumber());
          cfg.mult = static_cast<float>(
              s.getProperty(rt2, "mult").asNumber());
          cfg.source = static_cast<int32_t>(
              s.getProperty(rt2, "source").asNumber());
          cfg.basis_kind = static_cast<int32_t>(
              s.getProperty(rt2, "basisKind").asNumber());
          cfg.upper_color = static_cast<uint32_t>(
              s.getProperty(rt2, "upperColor").asNumber());
          cfg.upper_width = static_cast<float>(
              s.getProperty(rt2, "upperWidth").asNumber());
          cfg.middle_color = static_cast<uint32_t>(
              s.getProperty(rt2, "middleColor").asNumber());
          cfg.middle_width = static_cast<float>(
              s.getProperty(rt2, "middleWidth").asNumber());
          cfg.lower_color = static_cast<uint32_t>(
              s.getProperty(rt2, "lowerColor").asNumber());
          cfg.lower_width = static_cast<float>(
              s.getProperty(rt2, "lowerWidth").asNumber());
          cfg.fill_enabled =
              s.getProperty(rt2, "fillEnabled").asBool() ? 1 : 0;
          cfg.fill_opacity = static_cast<float>(
              s.getProperty(rt2, "fillOpacity").asNumber());
          vroom_chart_set_bollinger(chart_, &cfg);
          return jsi::Value::undefined();
        });
  }

  if (name == "setIchimoku") {
    // setIchimoku({enabled, tenkanPeriod, kijunPeriod, senkouBPeriod,
    // displacement, <line>Color/<line>Width/<line>Enabled for tenkan, kijun,
    // senkouA, senkouB and chikou, cloudEnabled, bullishCloudColor,
    // bearishCloudColor, cloudOpacity}) — the Ichimoku overlay. No render; the
    // next render() picks it up.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setIchimoku"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1 || !args[0].isObject()) return jsi::Value::undefined();
          auto s = args[0].asObject(rt2);
          const auto num = [&](const char* k) {
            return s.getProperty(rt2, k).asNumber();
          };
          const auto flag = [&](const char* k) {
            return s.getProperty(rt2, k).asBool() ? 1 : 0;
          };
          VroomIchimoku cfg{};
          cfg.enabled = flag("enabled");
          cfg.tenkan_period = static_cast<int32_t>(num("tenkanPeriod"));
          cfg.kijun_period = static_cast<int32_t>(num("kijunPeriod"));
          cfg.senkou_b_period = static_cast<int32_t>(num("senkouBPeriod"));
          cfg.displacement = static_cast<int32_t>(num("displacement"));
          cfg.tenkan_color = static_cast<uint32_t>(num("tenkanColor"));
          cfg.tenkan_width = static_cast<float>(num("tenkanWidth"));
          cfg.tenkan_enabled = flag("tenkanEnabled");
          cfg.kijun_color = static_cast<uint32_t>(num("kijunColor"));
          cfg.kijun_width = static_cast<float>(num("kijunWidth"));
          cfg.kijun_enabled = flag("kijunEnabled");
          cfg.senkou_a_color = static_cast<uint32_t>(num("senkouAColor"));
          cfg.senkou_a_width = static_cast<float>(num("senkouAWidth"));
          cfg.senkou_a_enabled = flag("senkouAEnabled");
          cfg.senkou_b_color = static_cast<uint32_t>(num("senkouBColor"));
          cfg.senkou_b_width = static_cast<float>(num("senkouBWidth"));
          cfg.senkou_b_enabled = flag("senkouBEnabled");
          cfg.chikou_color = static_cast<uint32_t>(num("chikouColor"));
          cfg.chikou_width = static_cast<float>(num("chikouWidth"));
          cfg.chikou_enabled = flag("chikouEnabled");
          cfg.cloud_enabled = flag("cloudEnabled");
          cfg.bullish_cloud_color =
              static_cast<uint32_t>(num("bullishCloudColor"));
          cfg.bearish_cloud_color =
              static_cast<uint32_t>(num("bearishCloudColor"));
          cfg.cloud_opacity = static_cast<float>(num("cloudOpacity"));
          vroom_chart_set_ichimoku(chart_, &cfg);
          return jsi::Value::undefined();
        });
  }

  if (name == "setFairValueGaps") {
    // setFairValueGaps({enabled, maxBarsBack, waitForClose, fillType,
    // deleteAfterFill, extendBoxes, boxLength, bullishColor, bearishColor,
    // opacity, borderEnabled, borderStyle, borderWidth, bullishBorderColor,
    // bearishBorderColor, labelsEnabled, label, labelDistance, labelColor,
    // labelFontSize, showInverse, inverseBullishColor, inverseBearishColor,
    // inverseLabel}) — the Fair Value Gap overlay. No render; the next
    // render() picks it up.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setFairValueGaps"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1 || !args[0].isObject()) return jsi::Value::undefined();
          auto s = args[0].asObject(rt2);
          const auto num = [&](const char* k) {
            return s.getProperty(rt2, k).asNumber();
          };
          const auto flag = [&](const char* k) {
            return s.getProperty(rt2, k).asBool() ? 1 : 0;
          };
          VroomFairValueGaps cfg{};
          cfg.enabled = flag("enabled");
          cfg.max_bars_back = static_cast<int32_t>(num("maxBarsBack"));
          cfg.wait_for_close = flag("waitForClose");
          cfg.fill_type = static_cast<int32_t>(num("fillType"));
          cfg.delete_after_fill = flag("deleteAfterFill");
          cfg.extend_boxes = flag("extendBoxes");
          cfg.box_length = static_cast<int32_t>(num("boxLength"));
          cfg.bullish_color = static_cast<uint32_t>(num("bullishColor"));
          cfg.bearish_color = static_cast<uint32_t>(num("bearishColor"));
          cfg.opacity = static_cast<float>(num("opacity"));
          cfg.border_enabled = flag("borderEnabled");
          cfg.border_style = static_cast<int32_t>(num("borderStyle"));
          cfg.border_width = static_cast<float>(num("borderWidth"));
          cfg.bullish_border_color =
              static_cast<uint32_t>(num("bullishBorderColor"));
          cfg.bearish_border_color =
              static_cast<uint32_t>(num("bearishBorderColor"));
          cfg.labels_enabled = flag("labelsEnabled");
          // Held alive until the setter, which copies them.
          const std::string label =
              s.getProperty(rt2, "label").asString(rt2).utf8(rt2);
          cfg.label = label.c_str();
          cfg.label_distance = static_cast<int32_t>(num("labelDistance"));
          cfg.label_color = static_cast<uint32_t>(num("labelColor"));
          cfg.label_font_size = static_cast<float>(num("labelFontSize"));
          cfg.show_inverse = flag("showInverse");
          cfg.inverse_bullish_color =
              static_cast<uint32_t>(num("inverseBullishColor"));
          cfg.inverse_bearish_color =
              static_cast<uint32_t>(num("inverseBearishColor"));
          const std::string inverse_label =
              s.getProperty(rt2, "inverseLabel").asString(rt2).utf8(rt2);
          cfg.inverse_label = inverse_label.c_str();
          vroom_chart_set_fair_value_gaps(chart_, &cfg);
          return jsi::Value::undefined();
        });
  }

  if (name == "setVolume") {
    // setVolume({enabled, heightFrac, opacity, radiusPx, upColor, downColor})
    // — the volume bars. Negative floats / zero colors inherit the theme. No
    // render; the next render() picks it up.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setVolume"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1 || !args[0].isObject()) return jsi::Value::undefined();
          auto s = args[0].asObject(rt2);
          VroomVolume cfg{};
          cfg.enabled = s.getProperty(rt2, "enabled").asBool() ? 1 : 0;
          cfg.height_frac = static_cast<float>(
              s.getProperty(rt2, "heightFrac").asNumber());
          cfg.opacity = static_cast<float>(
              s.getProperty(rt2, "opacity").asNumber());
          cfg.radius_px = static_cast<float>(
              s.getProperty(rt2, "radiusPx").asNumber());
          cfg.up_color = static_cast<uint32_t>(
              s.getProperty(rt2, "upColor").asNumber());
          cfg.down_color = static_cast<uint32_t>(
              s.getProperty(rt2, "downColor").asNumber());
          vroom_chart_set_volume(chart_, &cfg);
          return jsi::Value::undefined();
        });
  }

  if (name == "setVolumeCollapse") {
    // setVolumeCollapse(t, easing) — staggered collapse of the volume bars. `t`
    // is LINEAR progress; the core eases each bar over its own window.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setVolumeCollapse"),
        2,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::undefined();
          vroom_chart_set_volume_collapse(
              chart_,
              static_cast<float>(args[0].asNumber()),
              static_cast<int32_t>(args[1].asNumber()));
          return jsi::Value::undefined();
        });
  }

  if (name == "setAxisCollapse") {
    // setAxisCollapse(yT, xT) — hides the price / time axis strips. Both take
    // EASED progress (0 shown, 1 hidden); there is no per-element stagger for
    // the core to distribute, so the host owns the curve.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setAxisCollapse"),
        2,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::undefined();
          vroom_chart_set_axis_collapse(
              chart_,
              static_cast<float>(args[0].asNumber()),
              static_cast<float>(args[1].asNumber()));
          return jsi::Value::undefined();
        });
  }

  if (name == "coordAt") {
    // coordAt(x, y) -> { timeMs, price } | null. The continuous data coordinate
    // at a pixel — not snapped to a candle slot. Null when there are no candles
    // or the viewport is degenerate. No rendering.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "coordAt"),
        2,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::null();
          VroomCoord c{};
          if (!vroom_chart_coord_at(chart_,
                                    static_cast<float>(args[0].asNumber()),
                                    static_cast<float>(args[1].asNumber()), &c)) {
            return jsi::Value::null();
          }
          jsi::Object obj(rt2);
          obj.setProperty(rt2, "timeMs", static_cast<double>(c.time_ms));
          obj.setProperty(rt2, "price", c.price);
          return obj;
        });
  }

  if (name == "setPriceLines") {
    // setPriceLines({ lines: [{ price, color, width, lineStyle, text, quantity,
    // flags, badgeText }, ...], bodyBg, fontSizePx, lineLengthFrac, align, hoverBoost,
    // cornerRadiusPx }) —
    // replaces the full set of price status lines. No render; the next render()
    // picks it up.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setPriceLines"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1 || !args[0].isObject()) return jsi::Value::undefined();
          auto cfg = args[0].asObject(rt2);
          auto lines_val = cfg.getProperty(rt2, "lines");
          if (!lines_val.isObject()) return jsi::Value::undefined();
          auto lines_obj = lines_val.asObject(rt2);
          if (!lines_obj.isArray(rt2)) return jsi::Value::undefined();
          auto arr = lines_obj.asArray(rt2);
          const size_t len = arr.size(rt2);
          std::vector<VroomPriceLine> lines(len);
          // Label storage, kept alive until set_price_lines has copied it.
          std::vector<std::string> texts(len);
          std::vector<std::string> quantities(len);
          for (size_t i = 0; i < len; ++i) {
            auto l = arr.getValueAtIndex(rt2, i).asObject(rt2);
            lines[i].price = l.getProperty(rt2, "price").asNumber();
            lines[i].color = static_cast<uint32_t>(
                l.getProperty(rt2, "color").asNumber());
            lines[i].width = static_cast<float>(
                l.getProperty(rt2, "width").asNumber());
            lines[i].line_style = static_cast<int32_t>(
                l.getProperty(rt2, "lineStyle").asNumber());
            texts[i] = l.getProperty(rt2, "text").asString(rt2).utf8(rt2);
            quantities[i] =
                l.getProperty(rt2, "quantity").asString(rt2).utf8(rt2);
            lines[i].text = texts[i].c_str();
            lines[i].quantity = quantities[i].c_str();
            lines[i].flags = static_cast<int32_t>(
                l.getProperty(rt2, "flags").asNumber());
            lines[i].badge_text = static_cast<uint32_t>(
                l.getProperty(rt2, "badgeText").asNumber());
          }
          VroomPriceLineStyle style{};
          style.body_bg = static_cast<uint32_t>(
              cfg.getProperty(rt2, "bodyBg").asNumber());
          style.font_size_px = static_cast<float>(
              cfg.getProperty(rt2, "fontSizePx").asNumber());
          style.line_length_frac = static_cast<float>(
              cfg.getProperty(rt2, "lineLengthFrac").asNumber());
          style.align = static_cast<int32_t>(
              cfg.getProperty(rt2, "align").asNumber());
          style.hover_boost = static_cast<float>(
              cfg.getProperty(rt2, "hoverBoost").asNumber());
          style.corner_radius_px = static_cast<float>(
              cfg.getProperty(rt2, "cornerRadiusPx").asNumber());
          vroom_chart_set_price_lines(chart_, lines.data(), lines.size(), &style);
          return jsi::Value::undefined();
        });
  }

  if (name == "hitTestPriceLine") {
    // hitTestPriceLine(x, y) -> { index, part } | null. `part` is 0 for the line
    // or its label body (the drag target) and 1 for the close button. Cheap
    // enough to call at gesture rate — no rendering.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "hitTestPriceLine"),
        2,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::null();
          int32_t index = -1, part = -1;
          if (!vroom_chart_hit_test_price_line(
                  chart_, static_cast<float>(args[0].asNumber()),
                  static_cast<float>(args[1].asNumber()), &index, &part)) {
            return jsi::Value::null();
          }
          jsi::Object obj(rt2);
          obj.setProperty(rt2, "index", index);
          obj.setProperty(rt2, "part", part);
          return obj;
        });
  }

  if (name == "setPriceLineHover") {
    // setPriceLineHover(index, part) — highlight a price line's segment; -1
    // clears. No hover on touch, so this exists for parity/pointer devices.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setPriceLineHover"),
        2,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::undefined();
          vroom_chart_set_price_line_hover(
              chart_, static_cast<int32_t>(args[0].asNumber()),
              static_cast<int32_t>(args[1].asNumber()));
          return jsi::Value::undefined();
        });
  }

  if (name == "setPriceLineDrag") {
    // setPriceLineDrag(index, price) — live drag preview; index -1 ends it. The
    // committed price is untouched: restate setPriceLines to apply a move.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setPriceLineDrag"),
        2,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::undefined();
          vroom_chart_set_price_line_drag(
              chart_, static_cast<int32_t>(args[0].asNumber()),
              args[1].asNumber());
          return jsi::Value::undefined();
        });
  }

  // ---- Drawings ------------------------------------------------------------
  // Mirrors the web ChartHandle drawing methods (core-wasm/src/handle.ts), so
  // both platforms drive the core's drawing layer through one API shape.

  if (name == "setDrawings") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setDrawings"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          // setDrawings([{ aTime, aPrice, bTime, bPrice, color, width, kind, points?,
          // fill?, locked? }]) — replaces the committed drawings. No render.
          if (count < 1 || !args[0].isObject()) return jsi::Value::undefined();
          auto arr_obj = args[0].asObject(rt2);
          if (!arr_obj.isArray(rt2)) return jsi::Value::undefined();
          auto arr = arr_obj.asArray(rt2);
          const size_t len = arr.size(rt2);
          std::vector<VroomDrawing> drawings(len);
          // Point storage, kept alive until set_drawings has copied it.
          std::vector<std::vector<VroomDrawPoint>> points(len);
          for (size_t i = 0; i < len; ++i) {
            auto d = arr.getValueAtIndex(rt2, i).asObject(rt2);
            VroomDrawing& out = drawings[i];
            out.a.time_ms = static_cast<int64_t>(numberProp(rt2, d, "aTime", 0));
            out.a.price = numberProp(rt2, d, "aPrice", 0);
            out.b.time_ms = static_cast<int64_t>(numberProp(rt2, d, "bTime", 0));
            out.b.price = numberProp(rt2, d, "bPrice", 0);
            out.color = static_cast<uint32_t>(numberProp(rt2, d, "color", 0xff2962ff));
            out.width = static_cast<float>(numberProp(rt2, d, "width", 2));
            out.kind = static_cast<int32_t>(numberProp(rt2, d, "kind", 0));
            out.fill = static_cast<uint32_t>(numberProp(rt2, d, "fill", 0));
            auto locked = d.getProperty(rt2, "locked");
            out.locked = locked.isBool() && locked.getBool();
            if (out.kind == 2 || out.kind == 3) {
              points[i] = readDrawPoints(rt2, d.getProperty(rt2, "points"));
              out.points = points[i].empty() ? nullptr : points[i].data();
              out.point_count = static_cast<int32_t>(points[i].size());
            }
          }
          vroom_chart_set_drawings(chart_, drawings.data(), drawings.size());
          return jsi::Value::undefined();
        });
  }

  if (name == "hitTestDrawing") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "hitTestDrawing"),
        2,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          // hitTestDrawing(x, y) -> { index, part, t } | null. Handle parts only
          // report for the selected drawing. Cheap enough for gesture rate.
          if (count < 2) return jsi::Value::null();
          int32_t index = -1, part = -1;
          float t = 0;
          if (!vroom_chart_hit_test_drawing(chart_, static_cast<float>(args[0].asNumber()), static_cast<float>(args[1].asNumber()), &index, &part, &t)) {
            return jsi::Value::null();
          }
          jsi::Object obj(rt2);
          obj.setProperty(rt2, "index", index);
          obj.setProperty(rt2, "part", part);
          obj.setProperty(rt2, "t", t);
          return obj;
        });
  }

  if (name == "drawingBounds") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "drawingBounds"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          // drawingBounds(index) -> { x, y, width, height } | null, from live state.
          if (count < 1) return jsi::Value::null();
          VroomRect r{};
          if (!vroom_chart_drawing_bounds(chart_, static_cast<int32_t>(args[0].asNumber()), &r)) return jsi::Value::null();
          jsi::Object obj(rt2);
          obj.setProperty(rt2, "x", r.x);
          obj.setProperty(rt2, "y", r.y);
          obj.setProperty(rt2, "width", r.width);
          obj.setProperty(rt2, "height", r.height);
          return obj;
        });
  }

  if (name == "setSelectedDrawing") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setSelectedDrawing"),
        2,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          // setSelectedDrawing(index, grabbedEndpoint) — -1 clears.
          if (count < 2) return jsi::Value::undefined();
          vroom_chart_set_selected_drawing(chart_, static_cast<int32_t>(args[0].asNumber()), static_cast<int32_t>(args[1].asNumber()));
          return jsi::Value::undefined();
        });
  }

  if (name == "moveDrawingEndpoint") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "moveDrawingEndpoint"),
        4,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          // moveDrawingEndpoint(index, endpoint, timeMs, price) — live reshape.
          if (count < 4) return jsi::Value::undefined();
          vroom_chart_move_drawing_endpoint(chart_, static_cast<int32_t>(args[0].asNumber()), static_cast<int32_t>(args[1].asNumber()), static_cast<int64_t>(args[2].asNumber()), args[3].asNumber());
          return jsi::Value::undefined();
        });
  }

  if (name == "moveDrawingVertex") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "moveDrawingVertex"),
        4,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          // moveDrawingVertex(index, vertex, timeMs, price) — live path reshape.
          if (count < 4) return jsi::Value::undefined();
          vroom_chart_move_drawing_vertex(chart_, static_cast<int32_t>(args[0].asNumber()), static_cast<int32_t>(args[1].asNumber()), static_cast<int64_t>(args[2].asNumber()), args[3].asNumber());
          return jsi::Value::undefined();
        });
  }

  if (name == "translateDrawing") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "translateDrawing"),
        3,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          // translateDrawing(index, dTimeMs, dPrice) — relative live move.
          if (count < 3) return jsi::Value::undefined();
          vroom_chart_translate_drawing(chart_, static_cast<int32_t>(args[0].asNumber()), static_cast<int64_t>(args[1].asNumber()), args[2].asNumber());
          return jsi::Value::undefined();
        });
  }

  if (name == "setDraft") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setDraft"),
        9,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          // setDraft(aTime, aPrice, hasB, bTime, bPrice, guide, color, width, kind).
          if (count < 9) return jsi::Value::undefined();
          vroom_chart_set_draft(chart_, static_cast<int64_t>(args[0].asNumber()), args[1].asNumber(), args[2].getBool(),
                                static_cast<int64_t>(args[3].asNumber()), args[4].asNumber(), args[5].getBool(),
                                static_cast<uint32_t>(args[6].asNumber()), static_cast<float>(args[7].asNumber()), static_cast<int32_t>(args[8].asNumber()));
          return jsi::Value::undefined();
        });
  }

  if (name == "setDraftPath") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setDraftPath"),
        4,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          // setDraftPath(points, cursor | null, color, width) — restates a path draft.
          if (count < 4) return jsi::Value::undefined();
          auto pts = readDrawPoints(rt2, args[0]);
          bool has_cursor = args[1].isObject();
          int64_t ct = 0;
          double cp = 0;
          if (has_cursor) {
            auto c = args[1].asObject(rt2);
            ct = static_cast<int64_t>(numberProp(rt2, c, "timeMs", 0));
            cp = numberProp(rt2, c, "price", 0);
          }
          vroom_chart_set_draft_path(chart_, pts.empty() ? nullptr : pts.data(),
                                     static_cast<int32_t>(pts.size()), has_cursor, ct, cp,
                                     static_cast<uint32_t>(args[2].asNumber()), static_cast<float>(args[3].asNumber()));
          return jsi::Value::undefined();
        });
  }

  if (name == "startDraftStroke") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "startDraftStroke"),
        2,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          // startDraftStroke(color, width) — begins a freehand draft.
          if (count < 2) return jsi::Value::undefined();
          vroom_chart_start_draft_stroke(chart_, static_cast<uint32_t>(args[0].asNumber()), static_cast<float>(args[1].asNumber()));
          return jsi::Value::undefined();
        });
  }

  if (name == "appendDraftPoint") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "appendDraftPoint"),
        2,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          // appendDraftPoint(timeMs, price) — extends the freehand draft.
          if (count < 2) return jsi::Value::undefined();
          vroom_chart_append_draft_point(chart_, static_cast<int64_t>(args[0].asNumber()), args[1].asNumber());
          return jsi::Value::undefined();
        });
  }

  if (name == "clearDraft") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "clearDraft"),
        0,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* /*args*/,
               size_t /*count*/) -> jsi::Value {
          vroom_chart_clear_draft(chart_);
          return jsi::Value::undefined();
        });
  }

  if (name == "project") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "project"),
        2,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          // project(timeMs, price) -> { x, y } | null — inverse of coordAt.
          if (count < 2) return jsi::Value::null();
          float x = 0, y = 0;
          if (!vroom_chart_project(chart_, static_cast<int64_t>(args[0].asNumber()), args[1].asNumber(), &x, &y)) {
            return jsi::Value::null();
          }
          jsi::Object obj(rt2);
          obj.setProperty(rt2, "x", x);
          obj.setProperty(rt2, "y", y);
          return obj;
        });
  }

  if (name == "setFootprints") {
    // setFootprints({ prints: [{ timeMs, side }, ...], radiusPx, gapPx, marginPx,
    // hoverBoost }) — replaces the full set of executed-trade badges. The core
    // buckets them onto candles itself, so raw fill times are what to pass. No
    // render; the next render() picks it up.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setFootprints"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1 || !args[0].isObject()) return jsi::Value::undefined();
          auto cfg = args[0].asObject(rt2);
          auto prints_val = cfg.getProperty(rt2, "prints");
          if (!prints_val.isObject()) return jsi::Value::undefined();
          auto prints_obj = prints_val.asObject(rt2);
          if (!prints_obj.isArray(rt2)) return jsi::Value::undefined();
          auto arr = prints_obj.asArray(rt2);
          const size_t len = arr.size(rt2);
          std::vector<VroomFootprint> prints(len);
          for (size_t i = 0; i < len; ++i) {
            auto f = arr.getValueAtIndex(rt2, i).asObject(rt2);
            prints[i].time_ms =
                static_cast<int64_t>(f.getProperty(rt2, "timeMs").asNumber());
            prints[i].side =
                static_cast<int32_t>(f.getProperty(rt2, "side").asNumber());
          }
          VroomFootprintStyle style{};
          style.radius_px = static_cast<float>(
              cfg.getProperty(rt2, "radiusPx").asNumber());
          style.gap_px = static_cast<float>(
              cfg.getProperty(rt2, "gapPx").asNumber());
          style.margin_px = static_cast<float>(
              cfg.getProperty(rt2, "marginPx").asNumber());
          style.hover_boost = static_cast<float>(
              cfg.getProperty(rt2, "hoverBoost").asNumber());
          vroom_chart_set_footprints(chart_, prints.data(), prints.size(), &style);
          return jsi::Value::undefined();
        });
  }

  if (name == "hitTestFootprint") {
    // hitTestFootprint(x, y) -> { side, candleTimeMs, x, y, radius, pane,
    // indices } | null. `indices` addresses the array last passed to
    // setFootprints and covers *both* sides of that candle, so one call fills a
    // tooltip; `pane` is the plot rect, for deciding which side of the badge that
    // tooltip fits on. No rendering.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "hitTestFootprint"),
        2,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::null();
          VroomFootprintHit hit{};
          if (!vroom_chart_hit_test_footprint(
                  chart_, static_cast<float>(args[0].asNumber()),
                  static_cast<float>(args[1].asNumber()), &hit)) {
            return jsi::Value::null();
          }

          const int32_t n =
              vroom_chart_footprints_at(chart_, hit.candle_time_ms, nullptr, 0);
          std::vector<int32_t> idx(static_cast<size_t>(n > 0 ? n : 0));
          if (n > 0) {
            vroom_chart_footprints_at(chart_, hit.candle_time_ms, idx.data(), n);
          }
          jsi::Array indices(rt2, idx.size());
          for (size_t i = 0; i < idx.size(); ++i) {
            indices.setValueAtIndex(rt2, i, jsi::Value(idx[i]));
          }

          jsi::Object pane(rt2);
          pane.setProperty(rt2, "left", hit.pane_left);
          pane.setProperty(rt2, "top", hit.pane_top);
          pane.setProperty(rt2, "right", hit.pane_right);
          pane.setProperty(rt2, "bottom", hit.pane_bottom);

          jsi::Object obj(rt2);
          obj.setProperty(rt2, "side", hit.side);
          obj.setProperty(rt2, "candleTimeMs",
                          static_cast<double>(hit.candle_time_ms));
          obj.setProperty(rt2, "x", hit.center_x);
          obj.setProperty(rt2, "y", hit.center_y);
          obj.setProperty(rt2, "radius", hit.radius);
          obj.setProperty(rt2, "pane", std::move(pane));
          obj.setProperty(rt2, "indices", std::move(indices));
          return obj;
        });
  }

  if (name == "setFootprintHover") {
    // setFootprintHover(candleTimeMs, side) — highlight one badge; side -1
    // clears. Touch has no hover, so on RN this tracks the tapped badge.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setFootprintHover"),
        2,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::undefined();
          vroom_chart_set_footprint_hover(
              chart_, static_cast<int64_t>(args[0].asNumber()),
              static_cast<int32_t>(args[1].asNumber()));
          return jsi::Value::undefined();
        });
  }

  if (name == "setCrosshairButton") {
    // setCrosshairButton({ enabled, cornerRadiusPx, hoverBoost }). No render;
    // the next render() picks it up.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setCrosshairButton"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1 || !args[0].isObject()) return jsi::Value::undefined();
          auto cfg = args[0].asObject(rt2);
          auto num = [&](const char* key) {
            return cfg.getProperty(rt2, key).asNumber();
          };
          VroomCrosshairButtonStyle s{};
          s.enabled = cfg.getProperty(rt2, "enabled").getBool() ? 1 : 0;
          s.corner_radius_px = static_cast<float>(num("cornerRadiusPx"));
          s.hover_boost = static_cast<float>(num("hoverBoost"));
          vroom_chart_set_crosshair_button(chart_, &s);
          return jsi::Value::undefined();
        });
  }

  if (name == "setCrosshairStyle") {
    // setCrosshairStyle({ mode, lineStyle, lineWidthPx, timeFormat, hour12,
    // simpleHeight, dimAhead, dimOpacity, badgeColor, badgeText }). No render; the next render()
    // picks it up.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setCrosshairStyle"),
        1,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 1 || !args[0].isObject()) return jsi::Value::undefined();
          auto cfg = args[0].asObject(rt2);
          auto num = [&](const char* key) {
            return cfg.getProperty(rt2, key).asNumber();
          };
          VroomCrosshairStyle s{};
          s.mode = static_cast<int32_t>(num("mode"));
          s.line_style = static_cast<int32_t>(num("lineStyle"));
          s.line_width_px = static_cast<float>(num("lineWidthPx"));
          s.time_format = static_cast<int32_t>(num("timeFormat"));
          s.hour12 = cfg.getProperty(rt2, "hour12").getBool() ? 1 : 0;
          s.simple_height = static_cast<float>(num("simpleHeight"));
          s.dim_ahead = cfg.getProperty(rt2, "dimAhead").getBool() ? 1 : 0;
          s.dim_opacity = static_cast<float>(num("dimOpacity"));
          s.badge_color = static_cast<uint32_t>(num("badgeColor"));
          s.badge_text = static_cast<uint32_t>(num("badgeText"));
          vroom_chart_set_crosshair_style(chart_, &s);
          return jsi::Value::undefined();
        });
  }

  if (name == "setCrosshairButtonState") {
    // setCrosshairButtonState(hovered, pinned). Pinning locks the crosshair to
    // the price under it. No render.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "setCrosshairButtonState"),
        2,
        [this](jsi::Runtime& /*rt2*/,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::undefined();
          vroom_chart_set_crosshair_button_state(
              chart_, args[0].getBool() ? 1 : 0, args[1].getBool() ? 1 : 0);
          return jsi::Value::undefined();
        });
  }

  if (name == "getCrosshairButton") {
    // getCrosshairButton() -> { left, top, right, bottom, price, timeMs, pane }
    // | null.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "getCrosshairButton"),
        0,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* /*args*/,
               size_t /*count*/) -> jsi::Value {
          VroomCrosshairButtonHit hit{};
          if (!vroom_chart_get_crosshair_button(chart_, &hit)) {
            return jsi::Value::null();
          }
          return crosshairButtonHit(rt2, hit);
        });
  }

  if (name == "hitTestCrosshairButton") {
    // hitTestCrosshairButton(x, y) -> same shape as getCrosshairButton, or null
    // on a miss.
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "hitTestCrosshairButton"),
        2,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* args,
               size_t count) -> jsi::Value {
          if (count < 2) return jsi::Value::null();
          VroomCrosshairButtonHit hit{};
          if (!vroom_chart_hit_test_crosshair_button(
                  chart_, static_cast<float>(args[0].asNumber()),
                  static_cast<float>(args[1].asNumber()), &hit)) {
            return jsi::Value::null();
          }
          return crosshairButtonHit(rt2, hit);
        });
  }

  if (name == "render") {
    return lockedFunction(
        rt,
        jsi::PropNameID::forAscii(rt, "render"),
        0,
        [this](jsi::Runtime& rt2,
               const jsi::Value& /*thisVal*/,
               const jsi::Value* /*args*/,
               size_t /*count*/) -> jsi::Value {
          return wrapPicture(rt2, render_chart_picture(chart_),
                         chart_->px_ratio);
        });
  }

  return jsi::Value::undefined();
}

}  // namespace vroom
