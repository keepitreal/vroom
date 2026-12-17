import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  VroomChart,
  type Candle,
  type CrosshairEvent,
  type CrosshairButtonConfig,
  type CrosshairButtonEvent,
  type CrosshairLineStyle,
  type CrosshairMode,
  type ChartMode,
  type ChartType,
  type PriceScaleMode,
  type DrawTool,
  type DrawingSelection,
  type PositionLayout,
  type DrawingStore,
  type LiquidityBand,
  type LiquidityConfig,
  type PriceLine,
  type Footprint,
  type FootprintSide,
  type FootprintEvent,
  type TransitionEasing,
  type IntervalTransition,
  type StreamTransition,
  type UndoRedoControls,
  type UndoRedoState,
  type VisibleRange,
  type ChartControls,
} from '@vroomchart/react';
import {
  createLiquidationHeatmap,
  type LiquidationHeatmapHoverEvent,
  type LiquidationHeatmapPalette,
} from '@vroomchart/liquidation-heatmap';
import { makeLiquidationHeatmap } from './demoLiquidationHeatmap';
import { LiquidationHeatmapTooltip } from './LiquidationHeatmapTooltip';
import {
  Sidebar,
  type CrosshairButtonChoice,
  type PriceLineStyleChoice,
} from './Sidebar';
import { SelectionTray } from './SelectionTray';
import { PositionLabels } from './PositionLabels';
import { SettingsModal, DEFAULT_THEME, type ThemeState, type NumericStyle } from './SettingsModal';
import {
  IndicatorsModal,
  DEFAULT_INDICATOR_STATE,
  DEFAULT_RSI_PARAMS,
  DEFAULT_MACD_PARAMS,
  DEFAULT_ATR_PARAMS,
  DEFAULT_MA_LINE,
  DEFAULT_EMA_LINE,
  DEFAULT_VWAP_PARAMS,
  DEFAULT_BOLLINGER_PARAMS,
  DEFAULT_ICHIMOKU_PARAMS,
  DEFAULT_FVG_PARAMS,
  DEFAULT_VOLUME_PARAMS,
  deriveIndicatorProps,
  enabledCount,
  type BollingerParams,
  type FVGParams,
  type IchimokuParams,
  type IndicatorId,
  type IndicatorState,
  type ATRParams,
  type MACDParams,
  type MALineParams,
  type RSIParams,
  type VolumeParams,
  type VWAPParams,
} from './IndicatorsModal';

const THEME_STORAGE_KEY = 'vroom-theme';
const CANDLE_WIDTH_KEY = 'vroom-candle-width';
const WICK_WIDTH_KEY = 'vroom-wick-width';
const CANDLE_RADIUS_KEY = 'vroom-candle-radius';
const WICK_CAP_KEY = 'vroom-wick-cap';
const LINE_TENSION_KEY = 'vroom-line-tension';
const LINE_TIP_DOT_KEY = 'vroom-line-tip-dot';
const LINE_TIP_PULSE_KEY = 'vroom-line-tip-pulse';
const SHOW_Y_AXIS_KEY = 'vroom-show-y-axis';
const SHOW_X_AXIS_KEY = 'vroom-show-x-axis';
const CHART_TYPE_KEY = 'vroom-chart-type';
const PRICE_SCALE_KEY = 'vroom-price-scale';
const TRANSITION_MS_KEY = 'vroom-transition-ms';
const TRANSITION_EASING_KEY = 'vroom-transition-easing';
const SIDEBAR_KEY = 'vroom-sidebar';
const CROSSHAIR_BUTTON_KEY = 'vroom-crosshair-button-v2';

const DEFAULT_CROSSHAIR_BUTTON: CrosshairButtonChoice = {
  enabled: false,
  cornerRadius: 6,
};

function loadCrosshairButton(): CrosshairButtonChoice {
  if (typeof window === 'undefined') return DEFAULT_CROSSHAIR_BUTTON;
  try {
    const raw = window.localStorage.getItem(CROSSHAIR_BUTTON_KEY);
    return raw ? { ...DEFAULT_CROSSHAIR_BUTTON, ...JSON.parse(raw) } : DEFAULT_CROSSHAIR_BUTTON;
  } catch {
    return DEFAULT_CROSSHAIR_BUTTON;
  }
}

const EASINGS: readonly TransitionEasing[] = ['linear', 'ease-in', 'ease-out', 'ease-in-out'];

// Generic localStorage getters for the numeric/boolean style knobs.
function loadNum(key: string, def: number): number {
  if (typeof window === 'undefined') return def;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw == null) return def;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : def;
  } catch {
    return def;
  }
}
function loadBool(key: string, def: boolean): boolean {
  if (typeof window === 'undefined') return def;
  try {
    const raw = window.localStorage.getItem(key);
    return raw == null ? def : raw === '1';
  } catch {
    return def;
  }
}

// Persisted wick stroke width (px). Falls back to 1 on missing/corrupt data.
function loadWickWidth(): number {
  const DEFAULT = 1;
  if (typeof window === 'undefined') return DEFAULT;
  try {
    const raw = window.localStorage.getItem(WICK_WIDTH_KEY);
    if (!raw) return DEFAULT;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

// Persisted sidebar expand/collapse state (default expanded).
function loadSidebarOpen(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(SIDEBAR_KEY) !== '0';
  } catch {
    return true;
  }
}

// Persisted default candle body width (px) driving the demo chart's initial
// zoom. Falls back to a default on missing/corrupt data.
function loadCandleWidth(): number {
  const DEFAULT = 8;
  if (typeof window === 'undefined') return DEFAULT;
  try {
    const raw = window.localStorage.getItem(CANDLE_WIDTH_KEY);
    if (!raw) return DEFAULT;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : DEFAULT;
  } catch {
    return DEFAULT;
  }
}

// Drawing-tool props shared by both chart views (the line tool toggled in the
// top bar). Bundled so each view just spreads them onto its <VroomChart>.
export type DrawProps = {
  mode: ChartMode;
  tool: DrawTool;
  // Managed persistence: the chart owns the drawings array and loads/saves it
  // through this adapter, keyed by the market (seriesKey).
  drawingStore: DrawingStore;
  onModeChange: (m: ChartMode) => void;
  // Undo/redo surface (managed mode): availability out, button-driven controls in.
  onHistoryChange: (s: UndoRedoState) => void;
  historyRef: { current: UndoRedoControls | null };
  // Where the selected drawing sits on screen, for the floating tray.
  onSelectionChange: (s: DrawingSelection | null) => void;
};

// Read the saved theme, merging onto DEFAULT_THEME so newly-added fields are
// always present even if an older payload was stored. Falls back to defaults
// on missing/corrupt data.
function loadTheme(): ThemeState {
  if (typeof window === 'undefined') return DEFAULT_THEME;
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_THEME;
    const parsed = JSON.parse(raw) as Partial<ThemeState>;
    return { ...DEFAULT_THEME, ...parsed };
  } catch {
    return DEFAULT_THEME;
  }
}

// ---- Demo data: per-asset seeded 1m base series + timeframe aggregation ----
// Both timeframes of one asset aggregate the same 1m walk, so a timeframe
// switch has genuine price/time continuity (exercising the chart's heuristic
// detection, not just the seriesKey escape hatch).

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

const ASSETS = { BTC: 60_000, SOL: 80 } as const;
type Asset = keyof typeof ASSETS;

const TIMEFRAMES = [
  { label: '1m', stepMs: MINUTE },
  { label: '5m', stepMs: 5 * MINUTE },
  { label: '15m', stepMs: 15 * MINUTE },
  { label: '1h', stepMs: HOUR },
] as const;

// Deterministic PRNG so each asset renders the same walk across switches.
function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BASE_BARS = 12_000; // 1m bars -> 200 bars even at the 1h timeframe

// Short-series repro: a 9-bar window is far shorter than defaultCandleWidth
// framing on a typical plot, so empty past sits to the left of the last bar.
const SPARSE_COUNT = 9;

function maybeSparse(series: Candle[], sparse: boolean): Candle[] {
  if (!sparse || series.length <= SPARSE_COUNT) return series;
  return series.slice(-SPARSE_COUNT);
}

// Recently-launched-token repro: only the newest `count` bars are real. With
// `backfill`, the rest of the series is padded with zero-price bars on the same
// grid, the way apps fill the pre-launch window so the chart frames like a
// mature one. 0 = off.
const LISTING_COUNTS = [0, 3, 10, 20, 50] as const;

function newListing(series: Candle[], count: number, backfill: boolean, stepMs: number): Candle[] {
  if (count <= 0 || series.length <= count) return series;
  const real = series.slice(-count);
  if (!backfill) return real;
  const pad = series.length - count;
  const firstMs = real[0].timeMs;
  const zeros: Candle[] = Array.from({ length: pad }, (_, k) => ({
    timeMs: firstMs - (pad - k) * stepMs,
    open: 0,
    high: 0,
    low: 0,
    close: 0,
    volume: 0,
  }));
  return [...zeros, ...real];
}

function initialListingCount(): number {
  if (typeof window === 'undefined') return 0;
  const n = Number(new URLSearchParams(window.location.search).get('listing'));
  return LISTING_COUNTS.includes(n as (typeof LISTING_COUNTS)[number]) ? n : 0;
}

// Hoisted so the loading state doesn't hand the chart a fresh [] each render,
// which its data effect would read as a new series every time.
const EMPTY_CANDLES: Candle[] = [];

const baseCache = new Map<Asset, Candle[]>();
function baseSeries(asset: Asset): Candle[] {
  const cached = baseCache.get(asset);
  if (cached) return cached;
  const seed = [...asset].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7);
  const rand = mulberry32(seed);
  const basePrice = ASSETS[asset];
  // Anchor to the top of the hour so every timeframe buckets cleanly.
  const endMs = Math.floor(Date.now() / HOUR) * HOUR;
  const out: Candle[] = [];
  let price: number = basePrice;
  for (let i = 0; i < BASE_BARS; i++) {
    const open = price;
    const close = open + (rand() - 0.5) * basePrice * 0.002;
    const high = Math.max(open, close) + rand() * basePrice * 0.001;
    const low = Math.min(open, close) - rand() * basePrice * 0.001;
    out.push({
      timeMs: endMs - (BASE_BARS - i) * MINUTE,
      open,
      high,
      low,
      close,
      volume: rand() * 1000,
    });
    price = close;
  }
  baseCache.set(asset, out);
  return out;
}

// Bucket 1m bars into a coarser timeframe (first open, max high, min low,
// last close, summed volume).
function aggregate(base: Candle[], stepMs: number): Candle[] {
  if (stepMs <= MINUTE) return base;
  const out: Candle[] = [];
  for (const c of base) {
    const bucket = Math.floor(c.timeMs / stepMs) * stepMs;
    const last = out[out.length - 1];
    if (last && last.timeMs === bucket) {
      last.high = Math.max(last.high, c.high);
      last.low = Math.min(last.low, c.low);
      last.close = c.close;
      last.volume += c.volume;
    } else {
      out.push({ ...c, timeMs: bucket });
    }
  }
  return out;
}

// Streaming mutations for the demo/sync views. Volatility scales with price
// (matching baseSeries) so BTC and SOL both move realistically. Non-deterministic
// (Math.random) since these fire on live user interaction, not initial framing.
function appendCandle(prev: Candle[], stepMs: number): Candle[] {
  if (prev.length === 0) return prev;
  const last = prev[prev.length - 1];
  const vol = last.close * 0.002;
  const open = last.close;
  const close = open + (Math.random() - 0.5) * 2 * vol;
  const high = Math.max(open, close) + Math.random() * vol;
  const low = Math.min(open, close) - Math.random() * vol;
  return [
    ...prev,
    { timeMs: last.timeMs + stepMs, open, high, low, close, volume: Math.random() * 1000 },
  ];
}

// Mutate the most recent bar in place (simulates an in-progress candle ticking).
function updateLast(prev: Candle[]): Candle[] {
  if (prev.length === 0) return prev;
  const last = prev[prev.length - 1];
  const vol = last.open * 0.002;
  const close = last.open + (Math.random() - 0.5) * 2 * vol;
  const high = Math.max(last.high, last.open, close);
  const low = Math.min(last.low, last.open, close);
  return [...prev.slice(0, -1), { ...last, close, high, low }];
}

// Drop a few runs of interior bars to simulate downtime / illiquid gaps — a
// NON-uniform bar grid. The last bar is left intact (splices run high->low so
// earlier indices don't shift). The "Gaps" toggle uses this to reproduce the
// bug where a gappy series made an in-place tick misclassify as a viewport
// reset: pan a chart, enable Gaps, then Add/Update — the pan must hold.
function punchGaps(c: Candle[]): Candle[] {
  const out = c.slice();
  for (const frac of [0.8, 0.55, 0.3]) out.splice(Math.floor(out.length * frac), 3);
  return out;
}

// Irregular first interval: `gap` drops the second bar (first interval = 2
// steps), `dup` repeats the first bar's timestamp (first interval = 0), the
// way a stitched history page can start. The core infers the candle period
// from that first interval alone.
const FIRST_BAR_MODES = ['normal', 'gap', 'dup'] as const;
type FirstBarMode = (typeof FIRST_BAR_MODES)[number];

function raggedStart(c: Candle[], mode: FirstBarMode): Candle[] {
  if (mode === 'normal' || c.length < 3) return c;
  if (mode === 'gap') return [c[0], ...c.slice(2)];
  return [c[0], { ...c[0] }, ...c.slice(1)];
}

// Simulated fetch on asset/timeframe change: `empty` withholds candles for
// FETCH_MS, `loading` also raises the loading prop, the way a real data layer
// would while the new interval's history is in flight.
const FETCH_MODES = ['off', 'empty', 'loading'] as const;
type FetchMode = (typeof FETCH_MODES)[number];
const FETCH_MS = 600;

function queryEnum<T extends string>(key: string, values: readonly T[], fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  const v = new URLSearchParams(window.location.search).get(key);
  return values.includes(v as T) ? (v as T) : fallback;
}

// A simulated L2 order book around the latest close: buy bands stepping below
// spot, sell bands above, each a thin price interval. Resting size tapers with
// distance from spot (denser near the mid) plus a couple of prominent "walls"
// (big resting orders) that drift over time, so the volume-driven opacity has
// obvious variation. `tick` advances on an interval while the overlay is live,
// animating the walls; the whole book re-anchors to `spot` as price streams.
// Deterministic given (spot, tick) so React re-renders don't jitter it.
// `heightFrac` scales each band's thickness relative to the level spacing:
// <1 leaves gaps, 1 makes adjacent bands touch, >1 overlaps them into a wall.
function makeBands(candles: Candle[], tick = 0, heightFrac = 0.85): LiquidityConfig {
  const bands: LiquidityBand[] = [];
  if (candles.length === 0) return { bands };
  const spot = candles[candles.length - 1].close;
  const step = spot * 0.0009;
  const half = (step * heightFrac) / 2; // each band centered on its level line
  const levels = 28;
  const noise = (n: number) => {
    const x = Math.sin(n) * 43758.5453;
    return x - Math.floor(x);
  };
  // Two walls per side that slowly walk toward/away from the mid as `tick` grows.
  const wall = (seed: number) => 3 + Math.floor((tick * 0.5 + seed * 7) % (levels - 6));
  const sellWalls = new Set([wall(1), wall(4)]);
  const buyWalls = new Set([wall(2), wall(6)]);
  for (let i = 1; i <= levels; i++) {
    const taper = 1 - i / (levels + 4); // more resting size near spot
    const shimmer = 0.4 + 0.6 * noise(i * 3.1 + tick * 0.7); // gentle live wobble
    const sMid = spot + i * step;
    bands.push({
      minPrice: sMid - half,
      maxPrice: sMid + half,
      side: 'sell',
      volume: Math.max(0.05, taper * shimmer * (sellWalls.has(i) ? 4 : 1)),
    });
    const bMid = spot - i * step;
    const bShimmer = 0.4 + 0.6 * noise(i * 5.7 + tick * 0.7);
    bands.push({
      minPrice: bMid - half,
      maxPrice: bMid + half,
      side: 'buy',
      volume: Math.max(0.05, taper * bShimmer * (buyWalls.has(i) ? 4 : 1)),
    });
  }
  return { bands, buyColor: '#26a69a', sellColor: '#ef5350' };
}

// A price line plus the label prefix its `text` is built from, so a drag can
// rebuild the caption around the new price.
type DemoPriceLine = PriceLine & { label: string };

const priceLineText = (label: string, price: number) => `${label} @ ${price.toFixed(2)}`;

// Sample order/position lines anchored around the latest close: a draggable
// resting limit buy under spot (with a size pill and a cancel button), the
// take-profit it pairs with above, and a fixed liquidation level the user can
// neither move nor dismiss. Each takes a different lineStyle (the take-profit
// leaves it unset for the dotted default) so all three render at once.
function makePriceLines(candles: Candle[]): DemoPriceLine[] {
  if (candles.length === 0) return [];
  // Spread the samples across the price range of the candles that are roughly
  // on screen, rather than a fixed percentage of spot: off-range lines are
  // culled, and a percentage that reads well for a $100 asset puts every line
  // outside the viewport for one priced in the tens of thousands.
  const recent = candles.slice(-120);
  let lo = recent[0].low;
  let hi = recent[0].high;
  for (const c of recent) {
    if (c.low < lo) lo = c.low;
    if (c.high > hi) hi = c.high;
  }
  const at = (frac: number) => lo + (hi - lo) * frac;
  const line = (
    id: string,
    label: string,
    price: number,
    rest: Partial<DemoPriceLine>,
  ): DemoPriceLine => ({ id, label, price, text: priceLineText(label, price), ...rest });
  return [
    line('limit-buy', 'Limit Buy', at(0.3), {
      quantity: '0.75',
      color: '#26a69a',
      draggable: true,
      lineStyle: 'dashed',
    }),
    line('take-profit', 'Take Profit', at(0.78), {
      quantity: 'Full',
      color: '#ef5350',
      draggable: true,
    }),
    line('liquidation', 'Liquidation', at(0.08), {
      color: '#f0a020',
      closable: false,
      lineStyle: 'solid',
    }),
  ];
}

// A footprint plus the extras this demo wants in its tooltip. The library only
// reads id/timeMs/side/price and hands the whole object back on hover, so a host
// can hang whatever it likes off it.
type DemoFootprint = Footprint & { size: number };

// Sample fills, generated from the **1m base series** rather than the aggregated
// one, so their timestamps are fixed points in absolute time. That's what makes
// the interval switch interesting: vroom re-buckets the same array onto whatever
// bars are loaded, so switching 1m → 1h visibly regroups these badges (and merges
// some of them) without the demo touching the data.
//
// Everything sits inside the last couple of hours so it's within the default
// viewport. Positions are chosen to show off all three behaviors at once:
//   1m: six bars with badges, one of them holding three buys behind one badge,
//       one of them holding both a buy and a sell as a combined badge.
//   1h: three bars, each now a combined badge, and the first bar's reports two
//       buy fills that were on separate minutes.
function makeFootprints(base: Candle[]): DemoFootprint[] {
  if (base.length < 200) return [];
  const newest = base[base.length - 1].timeMs;
  const byTime = new Map(base.map((c) => [c.timeMs, c]));

  const out: DemoFootprint[] = [];
  let n = 0;
  // `minutesBack` picks the 1m bar; `sec` places the fill inside it, so nothing
  // lands exactly on a bar boundary.
  const add = (minutesBack: number, sec: number, side: FootprintSide, size: number) => {
    const barMs = newest - minutesBack * MINUTE;
    const bar = byTime.get(barMs);
    if (!bar) return;
    out.push({ id: `fp-${n++}`, timeMs: barMs + sec * 1000, side, price: bar.close, size });
  };

  // An entry, a second tranche of it 18 minutes later, and the exit that closes
  // the position. Three separate 1m bars — but the two buys share an hour, so at
  // 1h they merge behind one badge reporting both fills.
  add(138, 18, 'buy', 1);
  add(120, 6, 'buy', 0.5);
  add(130, 42, 'sell', 1.5);
  // A position scaled into over one bar: three fills, one badge.
  add(96, 9, 'buy', 0.5);
  add(96, 30, 'buy', 0.75);
  add(96, 51, 'buy', 0.25);
  add(70, 24, 'sell', 1.5);
  // A bar that both bought and sold — one combined badge, the buy's dot
  // upper-left because its last fill came first.
  add(20, 12, 'buy', 2);
  add(20, 48, 'sell', 2);
  return out;
}

// The tooltip the *host* renders for a hovered footprint — vroom draws no overlay
// of its own, it just says which badge is hovered, which trades are on that bar,
// where the badge is, and how much room the plot has. Parked beside the badge
// rather than above it so the tooltip never covers the bar it describes.
const FOOTPRINT_TOOLTIP_W = 200;

function FootprintTooltip({
  hover,
}: {
  hover: {
    side: FootprintSide | 'both';
    timeMs: number;
    trades: DemoFootprint[];
    badge: { x: number; y: number; radius: number };
    /** Put the tooltip on the badge's left, because the right would overflow. */
    flip: boolean;
  } | null;
}) {
  if (!hover) return null;
  const { side, trades, badge, flip } = hover;
  // The hovered badge's own side, or a row per side for a combined badge.
  const sides: FootprintSide[] = side === 'both' ? ['buy', 'sell'] : [side];
  return (
    <div
      style={{
        position: 'absolute',
        // The newest trades sit at the right edge, which is exactly where a
        // right-anchored tooltip would run off the pane — so that case flips to
        // the badge's other side.
        left: flip
          ? badge.x - badge.radius - 8 - FOOTPRINT_TOOLTIP_W
          : badge.x + badge.radius + 8,
        top: badge.y,
        width: FOOTPRINT_TOOLTIP_W,
        boxSizing: 'border-box',
        transform: 'translateY(-50%)',
        pointerEvents: 'none',
        background: '#161b22f2',
        border: '1px solid #30363d',
        borderRadius: 8,
        padding: '8px 10px',
        color: '#c9d1d9',
        font: '12px ui-sans-serif, system-ui, sans-serif',
        whiteSpace: 'nowrap',
        boxShadow: '0 6px 20px #0008',
      }}
    >
      {sides.map((s, i) => {
        const mine = trades.filter((t) => t.side === s);
        const total = mine.reduce((sum, t) => sum + t.size, 0);
        return (
          <div key={s} style={{ marginTop: i > 0 ? 8 : 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
              <span
                style={{
                  background: s === 'buy' ? '#26a69a' : '#ef5350',
                  color: '#08121a',
                  borderRadius: 4,
                  padding: '1px 6px',
                  fontWeight: 600,
                }}
              >
                {s === 'buy' ? 'Buy' : 'Sell'}
              </span>
              <span style={{ color: '#8b949e' }}>
                {new Date(mine[mine.length - 1]?.timeMs ?? hover.timeMs).toLocaleString()}
              </span>
            </div>
            <div style={{ fontSize: 13 }}>
              {total} {mine.length > 1 ? `in ${mine.length} fills` : ''} at{' '}
              {mine[mine.length - 1]?.price?.toFixed(2) ?? '—'}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// The order-entry menu the *host* renders when the crosshair's plus button is
// clicked — vroom only reports the price and where the button sits. Parked
// directly left of the button, vertically centered on it.
const ORDER_MENU_GAP = 6;

function OrderMenu({
  menu,
  onPick,
}: {
  menu: { price: number; button: { left: number; top: number; bottom: number } } | null;
  onPick: (side: 'buy' | 'sell', price: number) => void;
}) {
  if (!menu) return null;
  const { price, button } = menu;
  const item = (side: 'buy' | 'sell'): CSSProperties => ({
    background: 'transparent',
    color: side === 'buy' ? '#26a69a' : '#ef5350',
    border: 'none',
    borderRadius: 4,
    padding: '5px 10px',
    font: '12px ui-sans-serif, system-ui, sans-serif',
    textAlign: 'left',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  });
  return (
    <div
      data-testid="order-menu"
      style={{
        position: 'absolute',
        left: button.left - ORDER_MENU_GAP,
        top: (button.top + button.bottom) / 2,
        transform: 'translate(-100%, -50%)',
        display: 'flex',
        flexDirection: 'column',
        background: '#161b22f2',
        border: '1px solid #30363d',
        borderRadius: 8,
        padding: 4,
        boxShadow: '0 6px 20px #0008',
      }}
    >
      <button style={item('buy')} onClick={() => onPick('buy', price)}>
        Buy limit @ {price.toFixed(2)}
      </button>
      <button style={item('sell')} onClick={() => onPick('sell', price)}>
        Sell limit @ {price.toFixed(2)}
      </button>
    </div>
  );
}

// Shared toolbar button style.
const toolBtn: CSSProperties = {
  background: 'transparent',
  color: '#c9d1d9',
  border: '1px solid #30363d',
  borderRadius: 6,
  padding: '4px 10px',
  fontSize: 13,
  cursor: 'pointer',
};

const toolBtnActive: CSSProperties = {
  ...toolBtn,
  background: '#1f6feb',
  border: '1px solid #1f6feb',
  color: '#fff',
};

export function App() {
  // No wasm/asset config needed — @vroomchart/react uses the Skia-WASM core
  // bundled in @vroomchart/core-wasm.
  const [asset, setAsset] = useState<Asset>('BTC');
  const [tf, setTf] = useState<number>(() => {
    const label = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('tf') : null;
    return TIMEFRAMES.find((t) => t.label === label)?.stepMs ?? MINUTE;
  });
  const [useSeriesKey, setUseSeriesKey] = useState(true);
  const [gaps, setGaps] = useState(false);
  // Short-series repro (last 9 bars). `?sparse=1` turns it on at load so the
  // verify flow can deep-link; the sidebar toggle is the interactive control.
  const [sparse, setSparse] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('sparse'),
  );
  // New-listing repro. `?listing=10&backfill=1` deep-links it; when on it takes
  // precedence over Sparse.
  const [listingCount, setListingCount] = useState(initialListingCount);
  const [backfill, setBackfill] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('backfill'),
  );
  // Loading line. `?loading=1` turns it on at load so the verify flow can
  // deep-link straight into the placeholder state.
  const [loading, setLoading] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('loading'),
  );
  const loadTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // A round trip through the real contract: loading with no data, then data.
  // The hand-off morph is only exercised by that second step, so a toggle alone
  // can't show it end to end.
  const onSimulateLoad = useCallback(() => {
    if (loadTimer.current != null) clearTimeout(loadTimer.current);
    setLoading(true);
    loadTimer.current = setTimeout(() => {
      loadTimer.current = null;
      setLoading(false);
    }, 1500);
  }, []);
  useEffect(
    () => () => {
      if (loadTimer.current != null) clearTimeout(loadTimer.current);
    },
    [],
  );
  // Timeframe-zoom repros. `?fetch=loading`, `?controlled=1` and `?first=dup`
  // deep-link them for e2e/timeframe-zoom.test.mjs.
  const [fetchMode, setFetchMode] = useState<FetchMode>(() => queryEnum('fetch', FETCH_MODES, 'off'));
  const [fetching, setFetching] = useState(false);
  useEffect(() => {
    if (fetchMode === 'off') return;
    setFetching(true);
    const id = setTimeout(() => setFetching(false), FETCH_MS);
    return () => clearTimeout(id);
  }, [fetchMode, asset, tf]);
  const [firstBar, setFirstBar] = useState<FirstBarMode>(() => queryEnum('first', FIRST_BAR_MODES, 'normal'));
  const [controlledRange, setControlledRange] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('controlled'),
  );
  const [range, setRange] = useState<VisibleRange | undefined>();
  useEffect(() => setRange(undefined), [controlledRange, asset]);
  const onViewportChange = useCallback(
    (startMs: number, endMs: number) => setRange({ startMs, endMs }),
    [],
  );
  const [showLiquidity, setShowLiquidity] = useState(false);
  const [showPriceLines, setShowPriceLines] = useState(false);
  const [showFootprints, setShowFootprints] = useState(false);
  const [showLiquidationHeatmap, setShowLiquidationHeatmapState] = useState(false);
  const [liquidationPalette, setLiquidationPalette] = useState<LiquidationHeatmapPalette>('viridis');
  const [liqHover, setLiqHover] = useState<LiquidationHeatmapHoverEvent | null>(null);
  const setShowLiquidationHeatmap = useCallback((v: boolean) => {
    setShowLiquidationHeatmapState(v);
    if (!v) setLiqHover(null);
  }, []);
  // Demo candles are stateful so the Add/Update tools can stream into them; they
  // reset to the base series whenever the asset/timeframe (or Gaps/Sparse/
  // New listing) changes.
  const demoBase = useMemo(() => {
    const base = aggregate(baseSeries(asset), tf);
    const series = gaps ? punchGaps(base) : base;
    return raggedStart(
      listingCount > 0 ? newListing(series, listingCount, backfill, tf) : maybeSparse(series, sparse),
      firstBar,
    );
  }, [asset, tf, gaps, sparse, listingCount, backfill, firstBar]);
  const [candles, setCandles] = useState<Candle[]>(demoBase);
  useEffect(() => {
    setCandles(demoBase);
  }, [demoBase]);
  // Simulated live order book. `liqTick` advances on an interval while the
  // overlay is on, animating the walls; the book re-anchors to the latest close.
  const [liqTick, setLiqTick] = useState(0);
  const [bandHeight, setBandHeight] = useState(0.85);
  // Default candle body width (px) driving the demo chart's initial zoom,
  // persisted to localStorage so it applies on first load.
  const [candleWidth, setCandleWidth] = useState(loadCandleWidth);
  // 11px is the size the axis labels already render at when axisFontSize is omitted.
  const [axisFontSize, setAxisFontSize] = useState(11);
  // Every badge's text (crosshair, current price, price-line pills); 11 matches the axis default.
  const [badgeFontSize, setBadgeFontSize] = useState(11);
  // Price-series render style (candles vs line), persisted.
  const [chartType, setChartType] = useState<ChartType>(() =>
    typeof window !== 'undefined' && window.localStorage.getItem(CHART_TYPE_KEY) === 'line'
      ? 'line'
      : 'candles',
  );
  // Price-axis scale (linear, log or percent), persisted.
  const [priceScaleMode, setPriceScaleMode] = useState<PriceScaleMode>(() => {
    const saved =
      typeof window !== 'undefined' ? window.localStorage.getItem(PRICE_SCALE_KEY) : null;
    return saved === 'log' || saved === 'percent' ? saved : 'linear';
  });
  const [autoscaleY, setAutoscaleY] = useState(false);
  const [crosshairMode, setCrosshairMode] = useState<CrosshairMode>('advanced');
  // Undefined = the mode's default line style.
  const [crosshairLineStyle, setCrosshairLineStyle] = useState<CrosshairLineStyle | undefined>();
  // Duration (ms) of the candle↔line and interval-switch animations. 0 = snap.
  const [transitionMs, setTransitionMs] = useState(() => loadNum(TRANSITION_MS_KEY, 300));
  const [easing, setEasing] = useState<TransitionEasing>(() => {
    if (typeof window === 'undefined') return 'ease-in-out';
    const v = window.localStorage.getItem(TRANSITION_EASING_KEY);
    return EASINGS.includes(v as TransitionEasing) ? (v as TransitionEasing) : 'ease-in-out';
  });
  const [intervalTransition, setIntervalTransition] =
    useState<IntervalTransition>('transform');
  // On by default here so the Streaming controls below exercise it without a
  // second click; the prop itself defaults to 'none'.
  const [streamTransition, setStreamTransition] =
    useState<StreamTransition>('transform');
  const [streamTransitionMs, setStreamTransitionMs] = useState(150);
  useEffect(() => {
    if (!showLiquidity) return;
    const id = setInterval(() => setLiqTick((t) => t + 1), 700);
    return () => clearInterval(id);
  }, [showLiquidity]);
  const demoLiquidity = useMemo(
    () => makeBands(candles, liqTick, bandHeight),
    [candles, liqTick, bandHeight],
  );
  const [readout, setReadout] = useState<string>('hover / long-press for crosshair');

  // Price lines are a controlled prop, so the demo owns the array: a drag reports
  // a candidate price and the × reports a cancellation, and this state is what
  // decides whether either actually happens.
  const [priceLines, setPriceLines] = useState<DemoPriceLine[]>([]);
  useEffect(() => {
    if (!showPriceLines) return;
    setPriceLines(makePriceLines(candles));
    // Keyed to the series rather than `candles`: re-seeding on every streamed
    // candle would throw away the user's drags.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showPriceLines, asset, tf]);
  const onPriceLineDrag = useCallback((id: string, price: number) => {
    setReadout(`dragging ${id} → ${price.toFixed(2)}`);
  }, []);
  // Orders placed from the crosshair's plus button. Kept apart from the sample
  // lines so they survive toggling those off.
  const [orders, setOrders] = useState<DemoPriceLine[]>([]);
  const onPriceLineDragEnd = useCallback((id: string, price: number) => {
    setReadout(`moved ${id} to ${price.toFixed(2)}`);
    const move = (prev: DemoPriceLine[]) =>
      prev.map((l) =>
        l.id === id ? { ...l, price, text: priceLineText(l.label, price) } : l,
      );
    setPriceLines(move);
    setOrders(move);
  }, []);
  const onPriceLineClose = useCallback((id: string) => {
    setReadout(`cancelled ${id}`);
    setPriceLines((prev) => prev.filter((l) => l.id !== id));
    setOrders((prev) => prev.filter((l) => l.id !== id));
  }, []);
  // Forces one style onto every line so the three can be compared directly;
  // 'mixed' leaves each sample's own lineStyle alone. Applied on the way out
  // rather than to the state above, so switching styles mid-drag doesn't
  // overwrite the price being dragged.
  const [priceLineStyle, setPriceLineStyle] = useState<PriceLineStyleChoice>('mixed');
  // 6px is the pill radius the labels already render with when cornerRadius is omitted.
  const [priceLineCornerRadius, setPriceLineCornerRadius] = useState(6);
  const styledPriceLines = useMemo(
    () =>
      priceLineStyle === 'mixed'
        ? priceLines
        : priceLines.map((l) => ({ ...l, lineStyle: priceLineStyle })),
    [priceLines, priceLineStyle],
  );
  const allPriceLines = useMemo(
    () => [...(showPriceLines ? styledPriceLines : []), ...orders],
    [showPriceLines, styledPriceLines, orders],
  );
  const priceLineProps = allPriceLines.length > 0
    ? {
        priceLines: allPriceLines,
        priceLinesStyle: {
          cornerRadius: priceLineCornerRadius,
        },
        onPriceLineDrag,
        onPriceLineDragEnd,
        onPriceLineClose,
      }
    : {};

  // Footprints. The chart draws the badges and reports hover; the tooltip below is
  // entirely this demo's — that split is the whole point of the API.
  // Keyed to the asset, not the timeframe: the same fills are handed to the chart
  // at every interval, which is what lets a switch demonstrate re-bucketing.
  const footprints = useMemo(
    () => (showFootprints ? makeFootprints(baseSeries(asset)) : []),
    [showFootprints, asset],
  );
  const [footprintHover, setFootprintHover] = useState<{
    side: FootprintSide | 'both';
    timeMs: number;
    trades: DemoFootprint[];
    badge: { x: number; y: number; radius: number };
    flip: boolean;
  } | null>(null);
  const onFootprint = useCallback((e: FootprintEvent) => {
    if (!e.active || !e.badge || !e.pane || e.side == null || e.timeMs == null) {
      setFootprintHover(null);
      return;
    }
    // Both rects arrive in the same space, so choosing a side is arithmetic — no
    // DOM measurement, and no measuring the wrong thing: `pane.right` stops at
    // the plot, while the element's own width runs under the price axis.
    setFootprintHover({
      side: e.side,
      timeMs: e.timeMs,
      trades: e.footprints as DemoFootprint[],
      badge: e.badge,
      flip: e.badge.x + e.badge.radius + 8 + FOOTPRINT_TOOLTIP_W > e.pane.right,
    });
  }, []);
  const footprintProps = showFootprints ? { footprints, onFootprint } : {};

  // Crosshair plus button. The chart draws the button and pins the crosshair on
  // click; the menu is this demo's. Settings persist across reloads.
  const [crosshairButton, setCrosshairButton] = useState(loadCrosshairButton);
  useEffect(() => {
    try {
      window.localStorage.setItem(CROSSHAIR_BUTTON_KEY, JSON.stringify(crosshairButton));
    } catch {
      // storage unavailable — the setting just won't persist
    }
  }, [crosshairButton]);
  const crosshairButtonConfig = useMemo<CrosshairButtonConfig>(
    () => ({
      enabled: crosshairButton.enabled,
      cornerRadius: crosshairButton.cornerRadius,
    }),
    [crosshairButton],
  );
  const [orderMenu, setOrderMenu] = useState<{
    price: number;
    button: { left: number; top: number; bottom: number };
    close: () => void;
  } | null>(null);
  const onCrosshairButton = useCallback((e: CrosshairButtonEvent) => {
    if (!e.open || e.price == null || !e.button) {
      setOrderMenu(null);
      return;
    }
    setOrderMenu({ price: e.price, button: e.button, close: e.close });
  }, []);
  const orderSeq = useRef(0);
  const onPickOrder = useCallback(
    (side: 'buy' | 'sell', price: number) => {
      const label = side === 'buy' ? 'Buy Limit' : 'Sell Limit';
      const id = `order-${++orderSeq.current}`;
      setOrders((prev) => [
        ...prev,
        {
          id,
          label,
          price,
          text: priceLineText(label, price),
          quantity: '1.00',
          color: side === 'buy' ? '#26a69a' : '#ef5350',
          draggable: true,
          lineStyle: 'dashed',
        },
      ]);
      setReadout(`placed ${id}: ${label} @ ${price.toFixed(2)}`);
      orderMenu?.close();
    },
    [orderMenu],
  );

  // Layout: single chart, or two stacked crosshair-linked panes (replaces the
  // old Sync view). Sidebar expand/collapse is persisted.
  const [twoPane, setTwoPane] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(loadSidebarOpen);

  // Live streaming (folded in from the old Repro view): auto-append/update the
  // primary series on an interval, in addition to the manual buttons.
  const [live, setLive] = useState(false);
  const [intervalMs, setIntervalMs] = useState(1000);
  const [streamMode, setStreamMode] = useState<'append' | 'update'>('append');
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => {
      setCandles((p) => (streamMode === 'append' ? appendCandle(p, tf) : updateLast(p)));
    }, Math.max(100, intervalMs));
    return () => clearInterval(id);
  }, [live, intervalMs, streamMode, tf]);

  // Second pane = the same asset at the next-higher timeframe (or 4× when already
  // at the top), so the two panes always differ. Crosshair is shared via `xhair`:
  // each pane emits onCrosshair (updating xhair) and mirrors crosshairOverride;
  // the library ignores the override on whichever pane is actively hovered.
  const secondTf = useMemo(() => {
    const idx = TIMEFRAMES.findIndex((t) => t.stepMs === tf);
    const higher = TIMEFRAMES[Math.min(idx + 1, TIMEFRAMES.length - 1)];
    return higher.stepMs === tf ? tf * 4 : higher.stepMs;
  }, [tf]);
  const secondCandles = useMemo(() => {
    const series = aggregate(baseSeries(asset), secondTf);
    return listingCount > 0
      ? newListing(series, listingCount, backfill, secondTf)
      : maybeSparse(series, sparse);
  }, [asset, secondTf, sparse, listingCount, backfill]);
  const dataShape =
    listingCount > 0
      ? `listing-${listingCount}-${backfill ? 'zeros' : 'bare'}`
      : sparse
        ? 'sparse'
        : 'full';
  const seriesKey = useSeriesKey ? (dataShape === 'full' ? asset : `${asset}-${dataShape}`) : undefined;
  // Remount when the data shape flips so defaultCandleWidth re-frames (same
  // reason the width input remounts). A suffix on seriesKey also marks it a new
  // series.
  const chartKey = `${candleWidth}-${dataShape}`;
  const [xhair, setXhair] = useState<{ timeMs: number; price: number } | null>(null);
  const onSecondaryCrosshair = useCallback((e: CrosshairEvent) => {
    setXhair(e.active && e.timeMs != null && e.price != null ? { timeMs: e.timeMs, price: e.price } : null);
  }, []);

  // Manual streaming tools operate on the primary series at its timeframe.
  const onAddCandle = useCallback(() => {
    setCandles((p) => appendCandle(p, tf));
  }, [tf]);
  const onUpdateLast = useCallback(() => {
    setCandles(updateLast);
  }, []);
  const [theme, setTheme] = useState<ThemeState>(loadTheme);
  const [wickWidth, setWickWidth] = useState(loadWickWidth);
  const [candleRadius, setCandleRadius] = useState(() => loadNum(CANDLE_RADIUS_KEY, 0));
  const [wickRoundCap, setWickRoundCap] = useState(() => loadBool(WICK_CAP_KEY, false));
  const [lineTension, setLineTension] = useState(() => loadNum(LINE_TENSION_KEY, 0));
  const [lineTipDot, setLineTipDot] = useState(() => loadBool(LINE_TIP_DOT_KEY, true));
  const [lineTipPulse, setLineTipPulse] = useState(() => loadBool(LINE_TIP_PULSE_KEY, false));
  const [showYAxis, setShowYAxis] = useState(() => loadBool(SHOW_Y_AXIS_KEY, true));
  const [showXAxis, setShowXAxis] = useState(() => loadBool(SHOW_X_AXIS_KEY, true));
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Drawing tool state. `drawMode`/`drawTool` drive the chart. Drawings are
  // persisted by the chart itself via `drawingStore` (managed mode), keyed by the
  // asset — so lines survive timeframe switches and reloads, but not asset
  // switches. localStorage here; a real app might use a backend.
  const [drawMode, setDrawMode] = useState<ChartMode>('pan');
  const [drawTool, setDrawTool] = useState<DrawTool>(null);
  const drawingStore = useMemo<DrawingStore>(
    () => ({
      // Opaque string in / out — the chart owns the versioned envelope, so the
      // adapter is just a byte store keyed by market.
      load: (marketId) => {
        try {
          return window.localStorage.getItem(`vroom:drawings:${marketId}`);
        } catch {
          return null;
        }
      },
      save: (marketId, data) => {
        try {
          window.localStorage.setItem(`vroom:drawings:${marketId}`, data);
        } catch {
          /* best-effort */
        }
      },
    }),
    [],
  );

  // Toggle a draw tool: pressing the active tool again returns to pan mode;
  // pressing another switches to it while staying in draw mode. `drawToolRef`
  // lets these stable callbacks read the current tool without re-subscribing.
  const drawToolRef = useRef<DrawTool>(null);
  drawToolRef.current = drawTool;
  const selectTool = useCallback((t: Exclude<DrawTool, null>) => {
    setDrawMode((m) => {
      const turnOff = m === 'draw' && drawToolRef.current === t;
      const next = turnOff ? 'pan' : 'draw';
      setDrawTool(next === 'draw' ? t : null);
      return next;
    });
  }, []);
  const toggleLineTool = useCallback(() => selectTool('line'), [selectTool]);
  const toggleBoxTool = useCallback(() => selectTool('box'), [selectTool]);
  const togglePencilTool = useCallback(() => selectTool('pencil'), [selectTool]);
  const togglePathTool = useCallback(() => selectTool('path'), [selectTool]);
  const toggleLongTool = useCallback(() => selectTool('long-position'), [selectTool]);
  const toggleShortTool = useCallback(() => selectTool('short-position'), [selectTool]);

  // Drawing undo/redo: the chart owns the history (managed mode); the sidebar
  // buttons just mirror availability and trigger it. ⌘Z / ⇧⌘Z work natively.
  const [history, setHistory] = useState<UndoRedoState>({ canUndo: false, canRedo: false });
  const historyRef = useRef<UndoRedoControls | null>(null);
  const undoDrawing = useCallback(() => historyRef.current?.undo(), []);
  const redoDrawing = useCallback(() => historyRef.current?.redo(), []);

  // "Back to latest": the chart reports when the user is reading history, and
  // the button (the host's own UI) asks it to scroll back.
  const chartControlsRef = useRef<ChartControls | null>(null);
  const [awayFromLatest, setAwayFromLatest] = useState(false);

  // The selected drawing and its live screen rect, driving the floating tray.
  const [selection, setSelection] = useState<DrawingSelection | null>(null);
  // Every position drawing's live screen layout, driving its labels.
  const [positions, setPositions] = useState<PositionLayout[]>([]);

  // "L" toggles the line tool, "R" the box (rectangle), "P" the pencil, "A" the
  // arrow path — Figma/Excalidraw style. This lives in the demo, not the
  // library — the hotkey is the consuming app's choice, so vroom doesn't
  // enshrine one. Ignore it while typing in a field or with a modifier held.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k !== 'l' && k !== 'r' && k !== 'p' && k !== 'a') return;
      const ae = document.activeElement as HTMLElement | null;
      const tag = ae?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || ae?.isContentEditable) return;
      e.preventDefault();
      if (k === 'l') toggleLineTool();
      else if (k === 'r') toggleBoxTool();
      else if (k === 'a') togglePathTool();
      else togglePencilTool();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleLineTool, toggleBoxTool, togglePencilTool, togglePathTool]);

  const drawProps: DrawProps = {
    mode: drawMode,
    tool: drawTool,
    drawingStore,
    // The chart asks to return to pan after the user clicks away from a line.
    onModeChange: (m) => {
      setDrawMode(m);
      if (m === 'pan') setDrawTool(null);
    },
    onHistoryChange: setHistory,
    historyRef,
    onSelectionChange: setSelection,
  };

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(theme));
    } catch {
      // Ignore quota / private-mode write failures; persistence is best-effort.
    }
  }, [theme]);

  useEffect(() => {
    if (!(candleWidth > 0)) return;
    try {
      window.localStorage.setItem(CANDLE_WIDTH_KEY, String(candleWidth));
    } catch {
      // best-effort
    }
  }, [candleWidth]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CHART_TYPE_KEY, chartType);
    } catch {
      // best-effort
    }
  }, [chartType]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PRICE_SCALE_KEY, priceScaleMode);
    } catch {
      // best-effort
    }
  }, [priceScaleMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TRANSITION_MS_KEY, String(transitionMs));
    } catch {
      // best-effort
    }
  }, [transitionMs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TRANSITION_EASING_KEY, easing);
    } catch {
      // best-effort
    }
  }, [easing]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_KEY, sidebarOpen ? '1' : '0');
    } catch {
      // best-effort
    }
  }, [sidebarOpen]);

  useEffect(() => {
    if (!(wickWidth > 0)) return;
    try {
      window.localStorage.setItem(WICK_WIDTH_KEY, String(wickWidth));
    } catch {
      // best-effort
    }
  }, [wickWidth]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CANDLE_RADIUS_KEY, String(candleRadius));
      window.localStorage.setItem(WICK_CAP_KEY, wickRoundCap ? '1' : '0');
      window.localStorage.setItem(LINE_TENSION_KEY, String(lineTension));
      window.localStorage.setItem(LINE_TIP_DOT_KEY, lineTipDot ? '1' : '0');
      window.localStorage.setItem(LINE_TIP_PULSE_KEY, lineTipPulse ? '1' : '0');
      window.localStorage.setItem(SHOW_Y_AXIS_KEY, showYAxis ? '1' : '0');
      window.localStorage.setItem(SHOW_X_AXIS_KEY, showXAxis ? '1' : '0');
    } catch {
      // best-effort
    }
  }, [candleRadius, wickRoundCap, lineTension, lineTipDot, lineTipPulse, showYAxis, showXAxis]);

  // Color theme plus the numeric/boolean style knobs, as one VroomTheme for the charts.
  const chartTheme = useMemo(
    () => ({
      ...theme,
      wickWidth,
      axisFontSize,
      badgeFontSize,
      candleRadius,
      wickRoundCap,
      lineTension,
      lineTipDot,
      lineTipPulse,
      showYAxis,
      showXAxis,
    }),
    [
      theme,
      wickWidth,
      axisFontSize,
      badgeFontSize,
      candleRadius,
      wickRoundCap,
      lineTension,
      lineTipDot,
      lineTipPulse,
      showYAxis,
      showXAxis,
    ],
  );
  const numericStyle: NumericStyle = {
    wickWidth,
    candleRadius,
    wickRoundCap,
    lineTension,
    lineTipDot,
    lineTipPulse,
    showYAxis,
    showXAxis,
  };
  const onNumericStyleChange = (patch: Partial<NumericStyle>) => {
    if (patch.wickWidth !== undefined) setWickWidth(patch.wickWidth);
    if (patch.candleRadius !== undefined) setCandleRadius(patch.candleRadius);
    if (patch.wickRoundCap !== undefined) setWickRoundCap(patch.wickRoundCap);
    if (patch.lineTension !== undefined) setLineTension(patch.lineTension);
    if (patch.lineTipDot !== undefined) setLineTipDot(patch.lineTipDot);
    if (patch.lineTipPulse !== undefined) setLineTipPulse(patch.lineTipPulse);
    if (patch.showYAxis !== undefined) setShowYAxis(patch.showYAxis);
    if (patch.showXAxis !== undefined) setShowXAxis(patch.showXAxis);
  };

  // Indicator enable/config state lives here so it drives both chart views.
  const [indicatorsOpen, setIndicatorsOpen] = useState(false);
  const [indicators, setIndicators] = useState<IndicatorState>(
    DEFAULT_INDICATOR_STATE,
  );
  const [rsiParams, setRsiParams] = useState<RSIParams>(DEFAULT_RSI_PARAMS);
  const [macdParams, setMacdParams] = useState<MACDParams>(DEFAULT_MACD_PARAMS);
  const [atrParams, setAtrParams] = useState<ATRParams>(DEFAULT_ATR_PARAMS);
  const [maLines, setMaLines] = useState<MALineParams[]>([DEFAULT_MA_LINE]);
  const [emaLines, setEmaLines] = useState<MALineParams[]>([DEFAULT_EMA_LINE]);
  const [vwapParams, setVwapParams] = useState<VWAPParams>(DEFAULT_VWAP_PARAMS);
  const [bbParams, setBbParams] = useState<BollingerParams>(
    DEFAULT_BOLLINGER_PARAMS,
  );
  const [ichimokuParams, setIchimokuParams] = useState<IchimokuParams>(
    DEFAULT_ICHIMOKU_PARAMS,
  );
  const [fvgParams, setFvgParams] = useState<FVGParams>(DEFAULT_FVG_PARAMS);
  const [volumeParams, setVolumeParams] = useState<VolumeParams>(
    DEFAULT_VOLUME_PARAMS,
  );

  const patchRsi = useCallback(
    (patch: Partial<RSIParams>) => setRsiParams((p) => ({ ...p, ...patch })),
    [],
  );
  const patchMacd = useCallback(
    (patch: Partial<MACDParams>) => setMacdParams((p) => ({ ...p, ...patch })),
    [],
  );
  const patchAtr = useCallback(
    (patch: Partial<ATRParams>) => setAtrParams((p) => ({ ...p, ...patch })),
    [],
  );
  const patchVwap = useCallback(
    (patch: Partial<VWAPParams>) => setVwapParams((p) => ({ ...p, ...patch })),
    [],
  );
  const patchBb = useCallback(
    (patch: Partial<BollingerParams>) =>
      setBbParams((p) => ({ ...p, ...patch })),
    [],
  );
  const patchIchimoku = useCallback(
    (patch: Partial<IchimokuParams>) =>
      setIchimokuParams((p) => ({ ...p, ...patch })),
    [],
  );
  const patchFvg = useCallback(
    (patch: Partial<FVGParams>) => setFvgParams((p) => ({ ...p, ...patch })),
    [],
  );
  const patchVolume = useCallback(
    (patch: Partial<VolumeParams>) =>
      setVolumeParams((p) => ({ ...p, ...patch })),
    [],
  );

  const maEditor = {
    lines: maLines,
    onChange: (i: number, patch: Partial<MALineParams>) =>
      setMaLines((p) => p.map((l, idx) => (idx === i ? { ...l, ...patch } : l))),
    onAdd: () => setMaLines((p) => [...p, DEFAULT_MA_LINE]),
    onRemove: (i: number) => setMaLines((p) => p.filter((_, idx) => idx !== i)),
  };
  const emaEditor = {
    lines: emaLines,
    onChange: (i: number, patch: Partial<MALineParams>) =>
      setEmaLines((p) => p.map((l, idx) => (idx === i ? { ...l, ...patch } : l))),
    onAdd: () => setEmaLines((p) => [...p, DEFAULT_EMA_LINE]),
    onRemove: (i: number) => setEmaLines((p) => p.filter((_, idx) => idx !== i)),
  };

  const toggleIndicator = useCallback((id: IndicatorId, enabled: boolean) => {
    setIndicators((prev) => ({ ...prev, [id]: { ...prev[id], enabled } }));
    if (enabled && id === 'ma') setMaLines((p) => (p.length ? p : [DEFAULT_MA_LINE]));
    if (enabled && id === 'ema') setEmaLines((p) => (p.length ? p : [DEFAULT_EMA_LINE]));
  }, []);

  const indicatorProps = deriveIndicatorProps(
    indicators,
    rsiParams,
    macdParams,
    atrParams,
    maLines,
    emaLines,
    vwapParams,
    bbParams,
    ichimokuParams,
    fvgParams,
    volumeParams,
  );
  const demoLiqHeatmap = useMemo(
    () => (showLiquidationHeatmap ? makeLiquidationHeatmap(candles) : null),
    [showLiquidationHeatmap, candles],
  );
  const liqHeatmapController = useMemo(
    () =>
      demoLiqHeatmap
        ? createLiquidationHeatmap(demoLiqHeatmap, { palette: liquidationPalette })
        : null,
    [demoLiqHeatmap, liquidationPalette],
  );
  const liqHoverHandler = useMemo(
    () =>
      liqHeatmapController
        ? liqHeatmapController.onCrosshair((event) => {
            setLiqHover(event.active ? event : null);
          })
        : null,
    [liqHeatmapController],
  );
  const effectiveIndicatorProps = useMemo(
    () => ({
      ...indicatorProps,
      indicators: liqHeatmapController
        ? [liqHeatmapController.indicator, ...indicatorProps.indicators]
        : indicatorProps.indicators,
    }),
    [indicatorProps, liqHeatmapController],
  );
  const activeCount = enabledCount(indicators);

  const onPrimaryCrosshair = (e: CrosshairEvent) => {
    if (!e.active || !e.candle) {
      setReadout('hover / long-press for crosshair');
    } else {
      const c = e.candle;
      const d = new Date(c.timeMs).toISOString().slice(0, 10);
      const ind = e.indicator ? `  ${e.indicator.indicatorId.toUpperCase()} ${e.indicator.value.toFixed(2)}` : '';
      setReadout(`${d}  O ${c.open.toFixed(2)}  H ${c.high.toFixed(2)}  L ${c.low.toFixed(2)}  C ${c.close.toFixed(2)}${ind}`);
    }
    // Drive the linked crosshair only when the second pane is showing.
    if (twoPane) {
      setXhair(e.active && e.timeMs != null && e.price != null ? { timeMs: e.timeMs, price: e.price } : null);
    }
    liqHoverHandler?.(e);
  };

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column', color: '#c9d1d9', fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ padding: '10px 14px', display: 'flex', gap: 16, alignItems: 'center', borderBottom: '1px solid #21262d' }}>
        <strong style={{ fontSize: 16 }}>Vroom 🏎️💨</strong>
        <div style={{ display: 'flex', gap: 4 }}>
          {TIMEFRAMES.map((t) => (
            <button
              key={t.label}
              onClick={() => setTf(t.stepMs)}
              style={t.stepMs === tf ? toolBtnActive : toolBtn}
              title={`Switch to the ${t.label} interval`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13, opacity: 0.85 }}>{readout}</span>
        <button
          onClick={() => setSidebarOpen((o) => !o)}
          style={{ ...toolBtn, marginLeft: 'auto' }}
          title={sidebarOpen ? 'Hide controls' : 'Show controls'}
        >
          {sidebarOpen ? '✕ Controls' : '☰ Controls'}
        </button>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'row' }}>
        <div style={{ flex: 1, minWidth: 0, minHeight: 0, padding: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {twoPane ? (
            <>
              <div style={{ flex: 1, minHeight: 0 }}>
                <VroomChart
                  key={chartKey}
                  candles={candles}
                  seriesKey={seriesKey}
                  theme={chartTheme}
                  chartType={chartType}
                  priceScaleMode={priceScaleMode}
                  autoscaleY={autoscaleY}
                  crosshair={{ mode: crosshairMode, lineStyle: crosshairLineStyle }}
                  transitionMs={transitionMs}
                  transitionEasing={easing}
                  intervalTransition={intervalTransition}
                  streamTransition={streamTransition}
                  streamTransitionMs={streamTransitionMs}
                  defaultCandleWidth={candleWidth > 0 ? candleWidth : undefined}
                  liquidity={showLiquidity ? demoLiquidity : undefined}
                  {...priceLineProps}
                  {...indicatorProps}
                  {...drawProps}
                  onCrosshair={onPrimaryCrosshair}
                  crosshairOverride={xhair}
                />
              </div>
              <div style={{ flex: 1, minHeight: 0 }}>
                <VroomChart
                  key={`second-${chartKey}`}
                  candles={secondCandles}
                  seriesKey={`${asset}-2-${dataShape}`}
                  theme={chartTheme}
                  chartType={chartType}
                  priceScaleMode={priceScaleMode}
                  autoscaleY={autoscaleY}
                  crosshair={{ mode: crosshairMode, lineStyle: crosshairLineStyle }}
                  transitionMs={transitionMs}
                  transitionEasing={easing}
                  intervalTransition={intervalTransition}
                  streamTransition={streamTransition}
                  streamTransitionMs={streamTransitionMs}
                  defaultCandleWidth={candleWidth > 0 ? candleWidth : undefined}
                  onCrosshair={onSecondaryCrosshair}
                  crosshairOverride={xhair}
                />
              </div>
            </>
          ) : (
            <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
              <VroomChart
                // Remount on width / data-shape change so the new default framing
                // applies (it only takes effect on a fresh handle — mirrors a
                // real "first load").
                key={chartKey}
                // Withheld while loading, as a real fetch would: the line
                // is for a chart that has no data, and passing both would
                // (correctly) leave the real series up instead.
                candles={loading || fetching ? EMPTY_CANDLES : candles}
                loading={loading || (fetching && fetchMode === 'loading')}
                visibleRange={controlledRange ? range : undefined}
                onViewportChange={controlledRange ? onViewportChange : undefined}
                seriesKey={seriesKey}
                theme={chartTheme}
                chartType={chartType}
                priceScaleMode={priceScaleMode}
                autoscaleY={autoscaleY}
                crosshair={{ mode: crosshairMode, lineStyle: crosshairLineStyle, button: crosshairButtonConfig }}
                transitionMs={transitionMs}
                transitionEasing={easing}
                intervalTransition={intervalTransition}
                streamTransition={streamTransition}
                streamTransitionMs={streamTransitionMs}
                defaultCandleWidth={candleWidth > 0 ? candleWidth : undefined}
                liquidity={showLiquidity ? demoLiquidity : undefined}
                {...priceLineProps}
                {...footprintProps}
                {...effectiveIndicatorProps}
                {...drawProps}
                onCrosshairButton={onCrosshairButton}
                onCrosshair={onPrimaryCrosshair}
                chartRef={chartControlsRef}
                onAwayFromLatestChange={setAwayFromLatest}
                onPositionLayout={setPositions}
              />
              {awayFromLatest && (
                <button
                  type="button"
                  aria-label="Scroll to latest"
                  title="Scroll to latest"
                  onClick={() => chartControlsRef.current?.scrollToLatest()}
                  style={{
                    position: 'absolute',
                    right: 72,
                    bottom: 36,
                    width: 28,
                    height: 28,
                    borderRadius: 14,
                    border: '1px solid rgba(255,255,255,0.2)',
                    background: 'rgba(30,34,45,0.9)',
                    color: '#d1d4dc',
                    cursor: 'pointer',
                    fontSize: 14,
                    lineHeight: '26px',
                    padding: 0,
                  }}
                >
                  »
                </button>
              )}
              <PositionLabels
                positions={positions}
                lastPrice={candles.length > 0 ? candles[candles.length - 1]!.close : null}
              />
              <SelectionTray selection={selection} controls={historyRef} />
              <FootprintTooltip hover={footprintHover} />
              <LiquidationHeatmapTooltip hover={liqHover} />
              <OrderMenu menu={orderMenu} onPick={onPickOrder} />
            </div>
          )}
        </div>
        {sidebarOpen && (
          <Sidebar
            layout={{ twoPane, setTwoPane, candleWidth, setCandleWidth, chartType, setChartType, priceScaleMode, setPriceScaleMode, autoscaleY, setAutoscaleY, crosshairMode, setCrosshairMode, crosshairLineStyle, setCrosshairLineStyle, axisFontSize, setAxisFontSize, badgeFontSize, setBadgeFontSize }}
            animation={{
              transitionMs,
              setTransitionMs,
              easing,
              setEasing,
              intervalTransition,
              setIntervalTransition,
              streamTransition,
              setStreamTransition,
              streamTransitionMs,
              setStreamTransitionMs,
            }}
            data={{
              assets: Object.keys(ASSETS),
              asset,
              setAsset: (a) => setAsset(a as Asset),
              timeframes: TIMEFRAMES,
              tf,
              setTf,
              useSeriesKey,
              setUseSeriesKey,
              gaps,
              setGaps,
              sparse,
              setSparse,
              listingCounts: LISTING_COUNTS,
              listingCount,
              setListingCount,
              backfill,
              setBackfill,
              loading,
              setLoading,
              onSimulateLoad,
              fetchModes: FETCH_MODES,
              fetchMode,
              setFetchMode: (m) => setFetchMode(m as FetchMode),
              controlledRange,
              setControlledRange,
              firstBarModes: FIRST_BAR_MODES,
              firstBar,
              setFirstBar: (m) => setFirstBar(m as FirstBarMode),
            }}
            streaming={{
              onAddCandle,
              onUpdateLast,
              live,
              setLive,
              intervalMs,
              setIntervalMs,
              streamMode,
              setStreamMode,
              count: candles.length,
            }}
            overlays={{ showLiquidity, setShowLiquidity, bandHeight, setBandHeight, showLiquidationHeatmap, setShowLiquidationHeatmap, liquidationPalette, setLiquidationPalette, showPriceLines, setShowPriceLines, priceLineStyle, setPriceLineStyle, priceLineCornerRadius, setPriceLineCornerRadius, showFootprints, setShowFootprints, crosshairButton, setCrosshairButton, drawMode, drawTool, toggleLineTool, toggleBoxTool, togglePencilTool, togglePathTool, toggleLongTool, toggleShortTool, history, undoDrawing, redoDrawing }}
            panels={{
              activeCount,
              openIndicators: () => setIndicatorsOpen(true),
              openColors: () => setSettingsOpen(true),
            }}
            onCollapse={() => setSidebarOpen(false)}
          />
        )}
      </div>
      {settingsOpen && (
        <SettingsModal
          theme={theme}
          onChange={setTheme}
          numericStyle={numericStyle}
          onNumericStyleChange={onNumericStyleChange}
          onClose={() => setSettingsOpen(false)}
        />
      )}
      <IndicatorsModal
        visible={indicatorsOpen}
        onClose={() => setIndicatorsOpen(false)}
        state={indicators}
        onToggle={toggleIndicator}
        rsiParams={rsiParams}
        onRsiParamsChange={patchRsi}
        macdParams={macdParams}
        onMacdParamsChange={patchMacd}
        atrParams={atrParams}
        onAtrParamsChange={patchAtr}
        maEditor={maEditor}
        emaEditor={emaEditor}
        vwapParams={vwapParams}
        onVwapParamsChange={patchVwap}
        bbParams={bbParams}
        onBbParamsChange={patchBb}
        ichimokuParams={ichimokuParams}
        onIchimokuParamsChange={patchIchimoku}
        fvgParams={fvgParams}
        onFvgParamsChange={patchFvg}
        volumeParams={volumeParams}
        onVolumeParamsChange={patchVolume}
      />
    </div>
  );
}
