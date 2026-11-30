import { Picker } from '@react-native-picker/picker';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';
import {
  VroomChart,
  type Candle,
  type ChartType,
  type CrosshairEvent,
  type Footprint,
  type FootprintEvent,
  type CrosshairButtonEvent,
  type FootprintSide,
  type IntervalTransition,
  type StreamTransition,
  type MovingAverageOverlay,
  type PlotRect,
  type PriceLine,
  type PriceScaleMode,
  type CrosshairLineStyle,
  type ChartMode,
  type DrawTool,
  type Drawing,
  type DrawingDraftControls,
  type DrawingProgress,
  type DrawingSelection,
} from 'react-native-vroom-chart';

// The line-style button steps through these, then back to the mode default.
const CROSSHAIR_LINE_STYLES: readonly (CrosshairLineStyle | undefined)[] = [
  undefined,
  'dashed',
  'dotted',
  'solid',
];

import {
  DEFAULT_BOLLINGER_PARAMS,
  DEFAULT_EMA_LINE,
  DEFAULT_FVG_PARAMS,
  DEFAULT_ICHIMOKU_PARAMS,
  DEFAULT_INDICATOR_STATE,
  DEFAULT_MA_LINE,
  DEFAULT_MACD_PARAMS,
  DEFAULT_ATR_PARAMS,
  DEFAULT_RSI_PARAMS,
  DEFAULT_VWAP_PARAMS,
  enabledCount,
  IndicatorsMenu,
  type BollingerParams,
  type FVGParams,
  type IchimokuParams,
  type IndicatorId,
  type IndicatorState,
  type ATRParams,
  type MACDParams,
  type MALineParams,
  type RSIParams,
  type VWAPParams,
} from './IndicatorsMenu';

const MINUTE = 60_000;
const INTERVALS = [
  { label: '1m', ms: MINUTE },
  { label: '5m', ms: 5 * MINUTE },
  { label: '15m', ms: 15 * MINUTE },
  { label: '1h', ms: 60 * MINUTE },
  { label: '4h', ms: 240 * MINUTE },
  { label: '1d', ms: 1440 * MINUTE },
  { label: '1w', ms: 7 * 1440 * MINUTE },
] as const;

// Line-smoothing steps the footer button cycles through. 0 is straight segments,
// 1 is as round as the monotone limiter allows.
const LINE_TENSIONS: readonly number[] = [0, 0.25, 0.5, 0.75, 1];

// Hoisted so the loading state doesn't hand the chart a fresh [] each render,
// which its data effect would read as a new series every time.
const EMPTY_CANDLES: Candle[] = [];

type Interval = (typeof INTERVALS)[number];

// Spot prices every interval converges on at its right edge. The five sit in
// the magnitude bands the price axis formats differently — two decimals, two
// decimals plus a thousands separator, the sub-cent case that needs nine to
// say anything at all, and the compact M / B suffixes — so switching between
// them exercises the axis width and the label precision without waiting on
// real data.
const PRICE_SCALES = [
  { label: '100.00', spot: 100 },
  { label: '0.00005432', spot: 0.00005432 },
  { label: '56,456.56', spot: 56456.56 },
  { label: '32.19M', spot: 32192381.38 },
  { label: '34.54B', spot: 34540000000 },
] as const;

type PriceScale = (typeof PRICE_SCALES)[number];

// Recently-launched-token repro: only the newest `count` bars are real. 0 keeps
// the full mock series.
const LISTING_COUNTS = [
  { label: 'All bars', count: 0 },
  { label: '3 bars', count: 3 },
  { label: '10 bars', count: 10 },
  { label: '20 bars', count: 20 },
  { label: '50 bars', count: 50 },
] as const;

type ListingCount = (typeof LISTING_COUNTS)[number];

// With `backfill`, the rest of the series is padded with zero-price bars on the
// same grid, the way apps fill the pre-launch window so the chart frames like a
// mature one.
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

// Each interval has to look like the same asset re-bucketed, the way real data
// does. Walking *backwards* from a fixed spot is what buys that: the newest
// candle closes at the same price whatever the step, so a switch reads as a
// timeframe change and animates. Walking forwards from a fixed start (as this
// used to) ends each interval on an independent random price, which the chart
// correctly reads as a different asset and snaps to instead.
//
// Per-bar movement scales with sqrt(step) so a 1h bar covers proportionally
// more ground than a 1m one, keeping the shape plausible at every zoom, and
// with `spot` so the walk has the same shape whatever the asset's magnitude.
function mockCandles(n: number, stepMs: number, spot: number): Candle[] {
  const vol = spot * 0.04 * Math.sqrt(stepMs / MINUTE);
  const out: Candle[] = new Array(n);
  const now = Date.now();
  let close = spot;
  for (let i = n - 1; i >= 0; i--) {
    const open = close + (Math.random() - 0.5) * vol;
    out[i] = {
      timeMs: now - (n - i) * stepMs,
      open,
      high: Math.max(open, close) + Math.random() * vol * 0.5,
      low: Math.min(open, close) - Math.random() * vol * 0.5,
      close,
      volume: Math.random() * 1000,
    };
    close = open;
  }
  return out;
}

// Moves the in-progress bar the way a trade print does: the close wanders, and
// the high/low only ever widen to take it in. Keeps the timestamp, which is what
// makes this a tick rather than a new bar.
function tickLastCandle(prev: Candle[], stepMs: number): Candle[] {
  if (prev.length === 0) return prev;
  const last = prev[prev.length - 1];
  const vol = Math.abs(last.close) * 0.02 * Math.sqrt(stepMs / MINUTE);
  const close = last.close + (Math.random() - 0.5) * vol;
  return [
    ...prev.slice(0, -1),
    {
      ...last,
      close,
      high: Math.max(last.high, close),
      low: Math.min(last.low, close),
      volume: (last.volume ?? 0) + Math.random() * 50,
    },
  ];
}

// Closes the in-progress bar and opens the next one at its close, one step on.
function appendCandle(prev: Candle[], stepMs: number): Candle[] {
  if (prev.length === 0) return prev;
  const last = prev[prev.length - 1];
  const open = last.close;
  const vol = Math.abs(open) * 0.02 * Math.sqrt(stepMs / MINUTE);
  const close = open + (Math.random() - 0.5) * vol;
  return [
    ...prev,
    {
      timeMs: last.timeMs + stepMs,
      open,
      close,
      high: Math.max(open, close) + Math.random() * vol * 0.5,
      low: Math.min(open, close) - Math.random() * vol * 0.5,
      volume: Math.random() * 1000,
    },
  ];
}

// A price line plus the label prefix its `text` is built from, so a drag can
// rebuild the caption around the new price.
type DemoPriceLine = PriceLine & { label: string };

// Mirrors the axis rule (five significant digits, floored at two decimals) so a
// caption on a sub-cent asset doesn't collapse to "0.00".
const priceLineText = (label: string, price: number) => {
  const r = Math.abs(price);
  const decimals =
    r > 0 && Number.isFinite(r)
      ? Math.min(12, Math.max(2, 4 - Math.floor(Math.log10(r))))
      : 2;
  return `${label} @ ${price.toFixed(decimals)}`;
};

// Sample order/position lines around the latest close: a draggable resting limit
// buy below spot (with a size pill and a cancel button), the take-profit it pairs
// with above, and a fixed liquidation level that can't be moved or dismissed.
// Each takes a different lineStyle (the take-profit leaves it unset for the
// dotted default) so all three render at once.
function mockPriceLines(candles: Candle[]): DemoPriceLine[] {
  if (candles.length === 0) return [];
  // Spread the samples across the range of the candles that are roughly on
  // screen. Off-range lines are culled, so anchoring to the visible range keeps
  // all three in view no matter where the random walk wandered.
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

// A footprint plus the extras this app wants in its tooltip. The library only
// reads id/timeMs/side/price and hands the whole object back on tap, so a host can
// hang whatever it likes off it.
type DemoFootprint = Footprint & { size: number };

// Sample fills, using *raw* trade times rather than bar-open times — the point
// being that vroom buckets each one onto whichever candle's window contains it.
//
// Offsets are wall-clock minutes before the newest bar's close, never bars back.
// That distinction is the whole test: the same nine executions go to the chart at
// every interval, so widening the resolution has to merge them. At 1m they sit on
// six bars; 5m folds the opening pair into one badge; 15m is down to three bars;
// and from 1h up the entire set collapses onto the newest bar as a single stacked
// buy/sell pair. Offsets measured in bars would scale with the interval instead,
// leaving the badges the same distance apart at 1m and 1w and testing nothing.
//
// Deliberately includes three buys inside one 1m bar (which must collapse to a
// single badge even at the finest resolution) and a bar holding both a buy and a
// sell (two stacked badges).
function mockFootprints(candles: Candle[]): DemoFootprint[] {
  if (candles.length < 60) return [];
  const newest = candles.length - 1;
  const stepMs =
    candles.length > 1 ? candles[1].timeMs - candles[0].timeMs : MINUTE;
  // The series' right edge. mockCandles walks back from ~now, so every offset
  // below lands inside the series whatever the step.
  const endMs = candles[newest].timeMs + stepMs;

  const out: DemoFootprint[] = [];
  let n = 0;
  // Fractional minutes so nothing lands exactly on a bar boundary at any
  // interval. `price` comes off the bar the fill fell in, purely so the host
  // tooltip has a plausible number to show.
  const add = (minsAgo: number, side: FootprintSide, size: number) => {
    const timeMs = Math.round(endMs - minsAgo * MINUTE);
    const i = Math.floor((timeMs - candles[0].timeMs) / stepMs);
    const bar = candles[Math.min(Math.max(i, 0), newest)];
    out.push({ id: `fp-${n++}`, timeMs, side, price: bar.close, size });
  };

  // Two entries a couple of minutes apart: separate badges at 1m, one badge
  // reading "1.5 in 2 fills" from 5m up.
  add(38.7, 'buy', 1);
  add(36.4, 'buy', 0.5);
  // The exit that closes them.
  add(30.3, 'sell', 1.5);
  // A position scaled into inside a single 1m bar: three fills, one badge, at
  // every interval.
  add(22.8, 'buy', 0.5);
  add(22.5, 'buy', 0.75);
  add(22.2, 'buy', 0.25);
  add(12.6, 'sell', 1.5);
  // Both sides on one bar — two stacked badges, buy lower because its last fill
  // came first.
  add(4.7, 'buy', 2);
  add(4.3, 'sell', 2);
  return out;
}

// The tooltip the *host* renders for a tapped footprint — vroom draws no overlay
// of its own, it just says which badge was tapped, which trades are on that bar,
// where the badge is, and how much room the plot has. Parked beside the badge
// rather than above it so the tooltip never covers the bar it describes.
function FootprintTooltip({
  hover,
}: {
  hover: {
    side: FootprintSide | 'both';
    trades: DemoFootprint[];
    badge: { x: number; y: number; radius: number };
    pane: PlotRect;
  } | null;
}) {
  if (!hover) return null;
  const { side, trades, badge, pane } = hover;
  // The tapped badge's own side, or a row per side for a combined badge.
  const sides: FootprintSide[] = side === 'both' ? ['buy', 'sell'] : [side];
  const rows = sides
    .map((s) => ({ s, mine: trades.filter((t) => t.side === s) }))
    .filter((r) => r.mine.length > 0);
  if (rows.length === 0) return null;
  const width = 190;
  return (
    <View
      pointerEvents="none"
      style={[
        styles.fpTooltip,
        {
          width,
          // To the badge's right, vertically centered on it. A badge close to the
          // right edge would push the tooltip past the plot, so that case flips to
          // the left side instead. `pane` comes from the event, so this measures
          // the candle area rather than the screen — the price axis isn't room.
          left:
            badge.x + badge.radius + 8 + width > pane.right
              ? Math.max(pane.left + 8, badge.x - badge.radius - 8 - width)
              : badge.x + badge.radius + 8,
          top: Math.max(pane.top + 8, badge.y - 30),
        },
      ]}
    >
      {rows.map(({ s, mine }) => {
        const total = mine.reduce((sum, t) => sum + t.size, 0);
        const latest = mine[mine.length - 1];
        return (
          <View key={s}>
            <View style={styles.fpTooltipHeader}>
              <Text
                style={[
                  styles.fpTooltipBadge,
                  { backgroundColor: s === 'buy' ? '#26a69a' : '#ef5350' },
                ]}
              >
                {s === 'buy' ? 'Buy' : 'Sell'}
              </Text>
              <Text style={styles.fpTooltipTime}>
                {new Date(latest.timeMs).toLocaleTimeString()}
              </Text>
            </View>
            <Text style={styles.fpTooltipBody}>
              {total}
              {mine.length > 1 ? ` in ${mine.length} fills` : ''} at{' '}
              {latest.price?.toFixed(2) ?? '—'}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

// The order-entry menu the *host* renders when the crosshair's plus button is
// tapped — vroom only reports the price and where the button sits. Parked
// directly left of the button, vertically centered on it.
const ORDER_MENU_W = 170;
const ORDER_MENU_H = 72;

function OrderMenu({
  menu,
  onPick,
}: {
  menu: { price: number; button: { left: number; top: number; bottom: number } } | null;
  onPick: (side: 'buy' | 'sell', price: number) => void;
}) {
  if (!menu) return null;
  const { price, button } = menu;
  return (
    <View
      style={[
        styles.fpTooltip,
        {
          width: ORDER_MENU_W,
          left: button.left - 6 - ORDER_MENU_W,
          top: (button.top + button.bottom) / 2 - ORDER_MENU_H / 2,
        },
      ]}
    >
      <Pressable onPress={() => onPick('buy', price)} style={{ paddingVertical: 6 }}>
        <Text style={[styles.fpTooltipBody, { color: '#26a69a' }]}>
          Buy limit @ {price.toFixed(2)}
        </Text>
      </Pressable>
      <Pressable onPress={() => onPick('sell', price)} style={{ paddingVertical: 6 }}>
        <Text style={[styles.fpTooltipBody, { color: '#ef5350' }]}>
          Sell limit @ {price.toFixed(2)}
        </Text>
      </Pressable>
    </View>
  );
}

function fmtVol(v: number): string {
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}m`;
  if (v >= 1_000) return `${(v / 1_000).toFixed(1)}k`;
  return v.toFixed(0);
}

function Field({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  return (
    <View style={styles.ohlcvField}>
      <Text style={styles.ohlcvLabel}>{label}</Text>
      <Text style={[styles.ohlcvValue, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

// Native picker: a compact trigger that opens the OS picker wheel in a bottom
// modal. Options are matched by label, which is also what the wheel displays.
function Select<T extends { label: string }>({
  value,
  options,
  onChange,
}: {
  value: T;
  options: readonly T[];
  onChange: (option: T) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable style={styles.selectTrigger} onPress={() => setOpen(true)}>
        <Text style={styles.selectValue}>{value.label}</Text>
        <Text style={styles.selectCaret}>▾</Text>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          style={styles.pickerBackdrop}
          onPress={() => setOpen(false)}
        />
        <View style={styles.pickerSheet}>
          <View style={styles.pickerBar}>
            <Pressable onPress={() => setOpen(false)} hitSlop={8}>
              <Text style={styles.pickerDone}>Done</Text>
            </Pressable>
          </View>
          <Picker
            selectedValue={value.label}
            onValueChange={(label) => {
              const next = options.find((it) => it.label === label);
              if (next) onChange(next);
            }}
            itemStyle={styles.pickerItem}
          >
            {options.map((it) => (
              <Picker.Item
                key={it.label}
                label={it.label}
                value={it.label}
                color="#c9d1d9"
              />
            ))}
          </Picker>
        </View>
      </Modal>
    </>
  );
}

export default function App() {
  const [selected, setSelected] = useState<Interval>(INTERVALS[0]);
  const [scale, setScale] = useState<PriceScale>(PRICE_SCALES[0]);
  const [listing, setListing] = useState<ListingCount>(LISTING_COUNTS[0]);
  const [backfill, setBackfill] = useState(false);
  // State rather than a memo so the streaming controls below can push new bars
  // into it. Re-seeded whenever the interval, asset or listing shape changes,
  // which is what the memo used to do.
  const [candles, setCandles] = useState<Candle[]>(() =>
    mockCandles(1000, INTERVALS[0].ms, PRICE_SCALES[0].spot),
  );
  useEffect(() => {
    setCandles(
      newListing(
        mockCandles(1000, selected.ms, scale.spot),
        listing.count,
        backfill,
        selected.ms,
      ),
    );
  }, [selected, scale, listing, backfill]);
  const toggleBackfill = useCallback(() => {
    setBackfill((v) => !v);
    Haptics.selectionAsync().catch(() => {});
  }, []);

  const [streamTransition, setStreamTransition] =
    useState<StreamTransition>('transform');
  const [live, setLive] = useState(false);
  // Which of the two the live loop (and the manual button) produces: a tick
  // reshapes the last bar in place, an append translates the series left.
  const [streamMode, setStreamMode] = useState<'tick' | 'append'>('tick');
  const stepMs = selected.ms;
  const pushUpdate = useCallback(() => {
    setCandles((c) =>
      streamMode === 'append' ? appendCandle(c, stepMs) : tickLastCandle(c, stepMs),
    );
  }, [streamMode, stepMs]);
  useEffect(() => {
    if (!live) return;
    const id = setInterval(pushUpdate, 700);
    return () => clearInterval(id);
  }, [live, pushUpdate]);
  const onPushUpdate = useCallback(() => {
    pushUpdate();
    Haptics.selectionAsync().catch(() => {});
  }, [pushUpdate]);
  const toggleLive = useCallback(() => {
    setLive((v) => !v);
    Haptics.selectionAsync().catch(() => {});
  }, []);
  const toggleStreamMode = useCallback(() => {
    setStreamMode((m) => (m === 'append' ? 'tick' : 'append'));
    Haptics.selectionAsync().catch(() => {});
  }, []);
  const toggleStreamTransition = useCallback(() => {
    setStreamTransition((t) => (t === 'transform' ? 'none' : 'transform'));
    Haptics.selectionAsync().catch(() => {});
  }, []);

  const [chartType, setChartType] = useState<ChartType>('candles');
  const [loading, setLoading] = useState(false);
  const [intervalTransition, setIntervalTransition] =
    useState<IntervalTransition>('transform');
  const toggleIntervalTransition = useCallback(() => {
    setIntervalTransition((t) => (t === 'fade' ? 'transform' : 'fade'));
    Haptics.selectionAsync().catch(() => {});
  }, []);
  const toggleChartType = useCallback(() => {
    setChartType((t) => (t === 'candles' ? 'line' : 'candles'));
    Haptics.selectionAsync().catch(() => {});
  }, []);
  const [priceScaleMode, setPriceScaleMode] = useState<PriceScaleMode>('linear');
  const togglePriceScaleMode = useCallback(() => {
    setPriceScaleMode((m) => (m === 'linear' ? 'log' : 'linear'));
    Haptics.selectionAsync().catch(() => {});
  }, []);
  const [autoscaleY, setAutoscaleY] = useState(false);
  const toggleAutoscaleY = useCallback(() => {
    setAutoscaleY((on) => !on);
    Haptics.selectionAsync().catch(() => {});
  }, []);

  // Line-chart corner smoothing, stepped rather than continuous so the render at
  // each value is easy to compare against the last.
  const [lineTension, setLineTension] = useState(0.5);
  const cycleLineTension = useCallback(() => {
    setLineTension((t) => LINE_TENSIONS[(LINE_TENSIONS.indexOf(t) + 1) % LINE_TENSIONS.length]);
    Haptics.selectionAsync().catch(() => {});
  }, []);

  // Off to match the library default — it holds the render loop open, so it's
  // worth seeing the chart both ways here.
  const [lineTipPulse, setLineTipPulse] = useState(false);

  // Active = motion forced off, whatever the OS setting says.
  const [reduceMotion, setReduceMotion] = useState(false);
  const toggleReduceMotion = useCallback(() => {
    setReduceMotion((p) => !p);
    Haptics.selectionAsync().catch(() => {});
  }, []);
  const toggleLineTipPulse = useCallback(() => {
    setLineTipPulse((p) => !p);
    Haptics.selectionAsync().catch(() => {});
  }, []);

  // Both default on, matching the library. Hiding one collapses its strip and
  // hands the space to the plot, which is the part worth eyeballing on a phone.
  const [showYAxis, setShowYAxis] = useState(true);
  const toggleYAxis = useCallback(() => {
    setShowYAxis((p) => !p);
    Haptics.selectionAsync().catch(() => {});
  }, []);
  const [showXAxis, setShowXAxis] = useState(true);
  const toggleXAxis = useCallback(() => {
    setShowXAxis((p) => !p);
    Haptics.selectionAsync().catch(() => {});
  }, []);

  // Sparkline preset: the simple crosshair and no axes, toggled together.
  const [spark, setSpark] = useState(false);
  const toggleSpark = useCallback(() => {
    setSpark(!spark);
    setShowYAxis(spark);
    setShowXAxis(spark);
    Haptics.selectionAsync().catch(() => {});
  }, [spark]);
  // Undefined = the mode's default style.
  const [crosshairLineStyle, setCrosshairLineStyle] = useState<CrosshairLineStyle | undefined>();

  // Drawings, held here the way a real host would: the chart hands new and
  // edited shapes back, and nothing sticks until this state says so.
  const [drawMode, setDrawMode] = useState<ChartMode>('pan');
  const [drawTool, setDrawTool] = useState<NonNullable<DrawTool>>('line');
  const [drawings, setDrawings] = useState<Drawing[]>([]);
  const [drawProgress, setDrawProgress] = useState<DrawingProgress | null>(null);
  const [drawSelection, setDrawSelection] = useState<DrawingSelection | null>(null);
  const drawingRef = useRef<DrawingDraftControls | null>(null);
  const pickDrawTool = useCallback((t: NonNullable<DrawTool>) => {
    setDrawTool(t);
    setDrawMode('draw');
    Haptics.selectionAsync().catch(() => {});
  }, []);
  const onDrawingComplete = useCallback((d: Drawing) => setDrawings((prev) => [...prev, d]), []);
  const onDrawingChange = useCallback(
    (d: Drawing) => setDrawings((prev) => prev.map((x) => (x.id === d.id ? d : x))),
    [],
  );
  const deleteSelectedDrawing = useCallback(() => {
    const id = drawSelection?.drawing.id;
    if (id) setDrawings((prev) => prev.filter((x) => x.id !== id));
  }, [drawSelection]);
  const drawHint = !drawProgress
    ? null
    : drawProgress.tool === 'pencil'
      ? 'Drag to draw'
      : drawProgress.pointsPlaced === 0
        ? 'Move the cursor to the first point, then tap'
        : drawProgress.tool === 'path'
          ? 'Move the cursor to the next point, then tap · Done to finish'
          : 'Move the cursor to the second point, then tap';
  const cycleCrosshairLineStyle = useCallback(() => {
    setCrosshairLineStyle((s) => CROSSHAIR_LINE_STYLES[(CROSSHAIR_LINE_STYLES.indexOf(s) + 1) % CROSSHAIR_LINE_STYLES.length]);
    Haptics.selectionAsync().catch(() => {});
  }, []);

  // A new object each render would re-push the whole theme every frame.
  const theme = useMemo(
    // The 1.5 default stroke reads thin on a phone held at arm's length.
    () => ({ lineWidth: 2.5, lineTension, lineTipPulse, showYAxis, showXAxis }),
    [lineTension, lineTipPulse, showYAxis, showXAxis],
  );

  // OHLCV readout: the candle under the crosshair while it's active, otherwise
  // the latest candle. Updated live via VroomChart's onCrosshair callback.
  const [hover, setHover] = useState<Candle | null>(null);
  const shown = hover ?? candles[candles.length - 1] ?? null;
  const bull = shown ? shown.close >= shown.open : true;

  // The chart only *reports* crosshair events — the app decides on haptics.
  // Impact when it appears, a light selection tick each time it crosses into a
  // new candle ('move' fires once per candle, not per drag frame).
  const handleCrosshair = useCallback((e: CrosshairEvent) => {
    setHover(e.active ? e.candle : null);
    if (e.reason === 'show') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    } else if (e.reason === 'move') {
      Haptics.selectionAsync().catch(() => {});
    }
  }, []);

  // Price lines are a controlled prop, so the app owns the array: a drag reports
  // a candidate price and the × reports a cancellation, and this state is what
  // decides whether either actually happens. Re-seeded per interval, since the
  // mock series (and therefore spot) changes with it.
  const [showPriceLines, setShowPriceLines] = useState(false);
  const [priceLines, setPriceLines] = useState<DemoPriceLine[]>([]);
  const togglePriceLines = useCallback(() => {
    setShowPriceLines((on) => {
      if (!on) setPriceLines(mockPriceLines(candles));
      return !on;
    });
  }, [candles]);
  // Footprints. The chart draws the badges and reports which one was tapped; the
  // tooltip is entirely this app's — that split is the whole point of the API.
  const [showFootprints, setShowFootprints] = useState(false);
  // Re-derived from whatever series is loaded rather than seeded once at toggle
  // time: this bench regenerates its mock candles on every interval and price-scale
  // change, so fills pinned to the old bars would fall outside the new series and
  // vanish. The offsets inside are wall-clock, so the executions themselves don't
  // move when the interval does — only which bar they land on.
  const footprints = useMemo(() => mockFootprints(candles), [candles]);
  const [footprintHover, setFootprintHover] = useState<{
    side: FootprintSide | 'both';
    trades: DemoFootprint[];
    badge: { x: number; y: number; radius: number };
    pane: PlotRect;
  } | null>(null);
  // A new series moves every badge, so a tooltip left over from the old one would
  // point at nothing.
  useEffect(() => {
    setFootprintHover(null);
  }, [candles]);
  const toggleFootprints = useCallback(() => {
    setShowFootprints((on) => {
      if (on) setFootprintHover(null);
      return !on;
    });
    Haptics.selectionAsync().catch(() => {});
  }, []);
  const onFootprint = useCallback((e: FootprintEvent) => {
    if (!e.active || !e.badge || !e.pane || e.side == null) {
      setFootprintHover(null);
      return;
    }
    Haptics.selectionAsync().catch(() => {});
    setFootprintHover({
      side: e.side,
      trades: e.footprints as DemoFootprint[],
      badge: e.badge,
      pane: e.pane,
    });
  }, []);

  // Crosshair plus button: long-press for the crosshair, tap the + for an
  // order menu. Orders placed from it are kept apart from the sample lines so
  // they survive toggling those off.
  const [showCrosshairButton, setShowCrosshairButton] = useState(false);
  const [orders, setOrders] = useState<DemoPriceLine[]>([]);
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
    if (e.reason === 'open') Haptics.selectionAsync().catch(() => {});
    setOrderMenu({ price: e.price, button: e.button, close: e.close });
  }, []);
  const orderSeq = useRef(0);
  const onPickOrder = useCallback(
    (side: 'buy' | 'sell', price: number) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      const label = side === 'buy' ? 'Buy Limit' : 'Sell Limit';
      setOrders((prev) => [
        ...prev,
        {
          id: `order-${++orderSeq.current}`,
          label,
          price,
          text: priceLineText(label, price),
          quantity: '1.00',
          color: side === 'buy' ? '#26a69a' : '#ef5350',
          draggable: true,
          lineStyle: 'dashed',
        },
      ]);
      orderMenu?.close();
    },
    [orderMenu],
  );
  const allPriceLines = useMemo(
    () => [...(showPriceLines ? priceLines : []), ...orders],
    [showPriceLines, priceLines, orders],
  );

  const onPriceLineDragEnd = useCallback((id: string, price: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    const move = (prev: DemoPriceLine[]) =>
      prev.map((l) =>
        l.id === id ? { ...l, price, text: priceLineText(l.label, price) } : l,
      );
    setPriceLines(move);
    setOrders(move);
  }, []);
  const onPriceLineClose = useCallback((id: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    setPriceLines((prev) => prev.filter((l) => l.id !== id));
    setOrders((prev) => prev.filter((l) => l.id !== id));
  }, []);

  // Indicator enable/config state lives here so it can later drive the chart;
  // the menu only owns its own list↔detail navigation.
  const [menuOpen, setMenuOpen] = useState(false);
  const [indicators, setIndicators] = useState<IndicatorState>(
    DEFAULT_INDICATOR_STATE,
  );
  const [rsiParams, setRsiParams] = useState<RSIParams>(DEFAULT_RSI_PARAMS);
  const patchRsi = useCallback(
    (patch: Partial<RSIParams>) =>
      setRsiParams((prev) => ({ ...prev, ...patch })),
    [],
  );
  const [macdParams, setMacdParams] = useState<MACDParams>(DEFAULT_MACD_PARAMS);
  const patchMacd = useCallback(
    (patch: Partial<MACDParams>) =>
      setMacdParams((prev) => ({ ...prev, ...patch })),
    [],
  );
  const [atrParams, setAtrParams] = useState<ATRParams>(DEFAULT_ATR_PARAMS);
  const patchAtr = useCallback(
    (patch: Partial<ATRParams>) =>
      setAtrParams((prev) => ({ ...prev, ...patch })),
    [],
  );

  // Moving-average overlay lines (ribbons). Each list is edited in its detail
  // screen and combined into the `movingAverages` prop below.
  const [maLines, setMaLines] = useState<MALineParams[]>([DEFAULT_MA_LINE]);
  const [emaLines, setEmaLines] = useState<MALineParams[]>([DEFAULT_EMA_LINE]);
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

  const [vwapParams, setVwapParams] = useState<VWAPParams>(DEFAULT_VWAP_PARAMS);
  const patchVwap = useCallback(
    (patch: Partial<VWAPParams>) =>
      setVwapParams((prev) => ({ ...prev, ...patch })),
    [],
  );

  const [bbParams, setBbParams] = useState<BollingerParams>(
    DEFAULT_BOLLINGER_PARAMS,
  );
  const patchBb = useCallback(
    (patch: Partial<BollingerParams>) =>
      setBbParams((prev) => ({ ...prev, ...patch })),
    [],
  );

  const [ichimokuParams, setIchimokuParams] = useState<IchimokuParams>(
    DEFAULT_ICHIMOKU_PARAMS,
  );
  const patchIchimoku = useCallback(
    (patch: Partial<IchimokuParams>) =>
      setIchimokuParams((prev) => ({ ...prev, ...patch })),
    [],
  );

  const [fvgParams, setFvgParams] = useState<FVGParams>(DEFAULT_FVG_PARAMS);
  const patchFvg = useCallback(
    (patch: Partial<FVGParams>) =>
      setFvgParams((prev) => ({ ...prev, ...patch })),
    [],
  );

  const toggleIndicator = useCallback((id: IndicatorId, enabled: boolean) => {
    setIndicators((prev) => ({ ...prev, [id]: { ...prev[id], enabled } }));
    // Seed one default line when enabling an empty MA/EMA group.
    if (enabled && id === 'ma') {
      setMaLines((p) => (p.length ? p : [DEFAULT_MA_LINE]));
    }
    if (enabled && id === 'ema') {
      setEmaLines((p) => (p.length ? p : [DEFAULT_EMA_LINE]));
    }
  }, []);
  const activeCount = enabledCount(indicators);

  const movingAverages: MovingAverageOverlay[] = [
    ...(indicators.ma.enabled
      ? maLines.map(
          (l): MovingAverageOverlay => ({
            maType: 'sma',
            period: l.period,
            source: l.source,
            color: l.color,
            width: l.width,
          }),
        )
      : []),
    ...(indicators.ema.enabled
      ? emaLines.map(
          (l): MovingAverageOverlay => ({
            maType: 'ema',
            period: l.period,
            source: l.source,
            color: l.color,
            width: l.width,
          }),
        )
      : []),
  ];

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={styles.root}>
        <SafeAreaView style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.title}>Vroom Test Bench</Text>
          </View>

          <View style={styles.ohlcv}>
            {shown ? (
              <>
                <Field label="O" value={shown.open.toFixed(2)} />
                <Field label="H" value={shown.high.toFixed(2)} />
                <Field label="L" value={shown.low.toFixed(2)} />
                <Field
                  label="C"
                  value={shown.close.toFixed(2)}
                  color={bull ? '#3fb950' : '#f85149'}
                />
                <Field label="V" value={fmtVol(shown.volume)} />
              </>
            ) : null}
          </View>

          {/* Wrapped so the footprint tooltip can be absolutely positioned over
              the chart — RN Views are position:relative by default, so the
              wrapper is the tooltip's coordinate space. */}
          <View style={styles.chartWrap}>
          {/* Not keyed on the interval: the chart detects the switch itself and
              animates into the new data, which a remount would prevent. */}

          {/* `candles` is withheld while loading, as a real fetch would: the
              line is for a chart that has no data, and passing both would
              (correctly) leave the real series up instead. */}
          <VroomChart
            candles={loading ? EMPTY_CANDLES : candles}
            loading={loading}
            // Changes only with the listing shape, so a switch there resets
            // the view while interval / scale switches still animate.
            seriesKey={`listing-${listing.count}-${backfill ? 'zeros' : 'bare'}`}
            chartType={chartType}
            priceScaleMode={priceScaleMode}
            autoscaleY={autoscaleY}
            crosshair={{
              mode: spark ? 'simple' : 'advanced',
              lineStyle: crosshairLineStyle,
              hour12: spark,
              badgeColor: spark ? '#2962ff' : undefined,
              simple: { height: 0.9 },
              button: { enabled: showCrosshairButton },
            }}
            intervalTransition={intervalTransition}
            streamTransition={streamTransition}
            reduceMotion={reduceMotion}
            theme={theme}
            style={styles.chart}
            onCrosshair={handleCrosshair}
            rsi={{ enabled: indicators.rsi.enabled, ...rsiParams }}
            macd={{ enabled: indicators.macd.enabled, ...macdParams }}
            atr={{ enabled: indicators.atr.enabled, ...atrParams }}
            movingAverages={movingAverages}
            vwap={{
              enabled: indicators.vwap.enabled,
              resetMinutes: vwapParams.resetHour * 60,
              color: vwapParams.color,
              width: vwapParams.width,
            }}
            bollingerBands={{
              enabled: indicators.bb.enabled,
              period: bbParams.period,
              stdDev: bbParams.stdDev,
              source: bbParams.source,
              maType: bbParams.maType,
              upperColor: bbParams.upperColor,
              upperWidth: bbParams.width,
              middleColor: bbParams.middleColor,
              middleWidth: bbParams.width,
              lowerColor: bbParams.lowerColor,
              lowerWidth: bbParams.width,
              fillVisible: bbParams.fillVisible,
              fillOpacity: bbParams.fillOpacity,
            }}
            ichimoku={{
              enabled: indicators.ichimoku.enabled,
              tenkanPeriod: ichimokuParams.tenkanPeriod,
              kijunPeriod: ichimokuParams.kijunPeriod,
              senkouBPeriod: ichimokuParams.senkouBPeriod,
              displacement: ichimokuParams.displacement,
              tenkanColor: ichimokuParams.tenkanColor,
              tenkanWidth: ichimokuParams.width,
              tenkanVisible: ichimokuParams.tenkanVisible,
              kijunColor: ichimokuParams.kijunColor,
              kijunWidth: ichimokuParams.width,
              kijunVisible: ichimokuParams.kijunVisible,
              senkouAColor: ichimokuParams.senkouAColor,
              senkouAWidth: ichimokuParams.width,
              senkouAVisible: ichimokuParams.senkouAVisible,
              senkouBColor: ichimokuParams.senkouBColor,
              senkouBWidth: ichimokuParams.width,
              senkouBVisible: ichimokuParams.senkouBVisible,
              chikouColor: ichimokuParams.chikouColor,
              chikouWidth: ichimokuParams.width,
              chikouVisible: ichimokuParams.chikouVisible,
              cloudVisible: ichimokuParams.cloudVisible,
              bullishCloudColor: ichimokuParams.bullishCloudColor,
              bearishCloudColor: ichimokuParams.bearishCloudColor,
              cloudOpacity: ichimokuParams.cloudOpacity,
            }}
            fairValueGaps={{
              enabled: indicators.fvg.enabled,
              maxBarsBack: fvgParams.maxBarsBack,
              waitForClose: fvgParams.waitForClose,
              fillType: fvgParams.fillType,
              deleteAfterFill: fvgParams.deleteAfterFill,
              extendBoxes: fvgParams.extendBoxes,
              boxLength: fvgParams.boxLength,
              bullishColor: fvgParams.bullishColor,
              bearishColor: fvgParams.bearishColor,
              opacity: fvgParams.opacity,
              borderVisible: fvgParams.borderVisible,
              borderStyle: fvgParams.borderStyle,
              borderWidth: fvgParams.borderWidth,
              showLabels: fvgParams.showLabels,
              labelDistance: fvgParams.labelDistance,
              showInverse: fvgParams.showInverse,
              inverseBullishColor: fvgParams.inverseBullishColor,
              inverseBearishColor: fvgParams.inverseBearishColor,
            }}
            priceLines={allPriceLines.length > 0 ? allPriceLines : undefined}
            onPriceLineDragEnd={onPriceLineDragEnd}
            onPriceLineClose={onPriceLineClose}
            footprints={showFootprints ? footprints : undefined}
            onFootprint={onFootprint}
            onCrosshairButton={onCrosshairButton}
            mode={drawMode}
            tool={drawTool}
            drawings={drawings}
            onDrawingComplete={onDrawingComplete}
            onDrawingChange={onDrawingChange}
            onSelectionChange={setDrawSelection}
            onModeChange={setDrawMode}
            onDrawingProgress={setDrawProgress}
            drawingRef={drawingRef}
          />
          {drawHint ? (
            <View pointerEvents="none" style={styles.drawHint}>
              <Text style={styles.drawHintText}>{drawHint}</Text>
            </View>
          ) : null}
          <FootprintTooltip hover={footprintHover} />
          <OrderMenu menu={orderMenu} onPick={onPickOrder} />
          </View>

          <View style={styles.footer}>
            <View style={styles.footerRow}>
              {(['line', 'box', 'path', 'pencil'] as const).map((t) => (
                <Pressable
                  key={t}
                  style={[styles.fnBtn, drawMode === 'draw' && drawTool === t && styles.fnBtnActive]}
                  onPress={() => pickDrawTool(t)}
                  accessibilityLabel={`Draw ${t}`}
                >
                  <Text style={styles.fnSymbol}>{t}</Text>
                </Pressable>
              ))}
              {/* Always rendered, so the chart keeps its height as these
                  switch between placing and editing. */}
              <Pressable
                style={styles.fnBtn}
                accessibilityLabel={drawMode === 'draw' ? 'Undo point' : 'Lock drawing'}
                onPress={() => {
                  if (drawMode === 'draw') drawingRef.current?.undoPoint();
                  else if (drawSelection)
                    onDrawingChange({ ...drawSelection.drawing, locked: !drawSelection.drawing.locked });
                }}
              >
                <Text style={styles.fnSymbol}>
                  {drawMode === 'draw' ? '↶' : drawSelection?.drawing.locked ? 'unlock' : 'lock'}
                </Text>
              </Pressable>
              <Pressable
                style={styles.fnBtn}
                accessibilityLabel={drawMode === 'draw' ? 'Finish drawing' : 'Delete drawing'}
                onPress={() => (drawMode === 'draw' ? drawingRef.current?.finish() : deleteSelectedDrawing())}
              >
                <Text style={styles.fnSymbol}>{drawMode === 'draw' ? '✓' : '✕'}</Text>
              </Pressable>
            </View>
            <View style={styles.footerRow}>
              <Select
                value={selected}
                options={INTERVALS}
                onChange={setSelected}
              />

              {/* Jumps the mock series between price magnitudes so the axis
                  precision and its width can be checked against each. */}
              <Select value={scale} options={PRICE_SCALES} onChange={setScale} />

              {/* New-listing repro: keep only the newest bars, optionally with
                  the pre-launch window zero-filled the way apps backfill it. */}
              <Select
                value={listing}
                options={LISTING_COUNTS}
                onChange={setListing}
              />
              {listing.count > 0 && (
                <Pressable
                  style={[styles.fnBtn, backfill && styles.fnBtnActive]}
                  onPress={toggleBackfill}
                  accessibilityLabel="Backfill the pre-launch history with zero-price candles."
                >
                  <Text
                    style={[
                      styles.fnSymbol,
                      styles.fnNumber,
                      backfill && styles.fnSymbolActive,
                    ]}
                  >
                    0-fill
                  </Text>
                </Pressable>
              )}

              <Pressable
                style={[
                  styles.fnBtn,
                  intervalTransition === 'fade' && styles.fnBtnActive,
                ]}
                onPress={toggleIntervalTransition}
                accessibilityLabel="Interval switch animation. Fade out then in, or transform columns."
              >
                <Text
                  style={[
                    styles.fnSymbol,
                    styles.fnNumber,
                    intervalTransition === 'fade' && styles.fnSymbolActive,
                  ]}
                >
                  {intervalTransition === 'fade' ? 'Fade' : 'Xf'}
                </Text>
              </Pressable>

              {/* Live updates. Three buttons: what a push does, one push, and
                  whether they arrive on their own — enough to watch a tick ease
                  in place and a series translate left without a feed. */}
              <Pressable
                style={[styles.fnBtn, streamMode === 'append' && styles.fnBtnActive]}
                onPress={toggleStreamMode}
                accessibilityLabel="Live update kind. Tick reshapes the last bar; append adds a new one."
              >
                <Text
                  style={[
                    styles.fnSymbol,
                    styles.fnNumber,
                    streamMode === 'append' && styles.fnSymbolActive,
                  ]}
                >
                  {streamMode === 'append' ? 'Add' : 'Tick'}
                </Text>
              </Pressable>

              <Pressable
                style={styles.fnBtn}
                onPress={onPushUpdate}
                accessibilityLabel="Push one live update."
              >
                <Text style={[styles.fnSymbol, styles.fnNumber]}>+1</Text>
              </Pressable>

              <Pressable
                style={[styles.fnBtn, live && styles.fnBtnActive]}
                onPress={toggleLive}
                accessibilityLabel="Stream live updates on a timer."
              >
                <Text
                  style={[
                    styles.fnSymbol,
                    styles.fnNumber,
                    live && styles.fnSymbolActive,
                  ]}
                >
                  Live
                </Text>
              </Pressable>

              {/* The animation itself, so its absence is one tap away when
                  something looks wrong and you need to see the raw jump. */}
              <Pressable
                style={[
                  styles.fnBtn,
                  streamTransition === 'transform' && styles.fnBtnActive,
                ]}
                onPress={toggleStreamTransition}
                accessibilityLabel="Animate live updates, or apply them instantly."
              >
                <Text
                  style={[
                    styles.fnSymbol,
                    styles.fnNumber,
                    streamTransition === 'transform' && styles.fnSymbolActive,
                  ]}
                >
                  Anim
                </Text>
              </Pressable>

              {/* Loading line. A press holds it up so the wave can be
                  watched; a second press delivers the data, which is the half
                  that exercises the hand-off morph. */}
              <Pressable
                style={[styles.fnBtn, loading && styles.fnBtnActive]}
                onPress={() => setLoading((v) => !v)}
              >
                <Text
                  style={[styles.fnSymbol, loading && styles.fnSymbolActive]}
                >
                  ⋯
                </Text>
              </Pressable>

              {/* Shows the mode it's in, not the one it switches to, and lights
                  up on `line` because that's the non-default. */}
              <Pressable
                style={[
                  styles.fnBtn,
                  chartType === 'line' && styles.fnBtnActive,
                ]}
                onPress={toggleChartType}
              >
                <Text
                  style={[
                    styles.fnSymbol,
                    chartType === 'line' && styles.fnSymbolActive,
                  ]}
                >
                  {chartType === 'line' ? '∿' : '▮'}
                </Text>
              </Pressable>

              <Pressable
                style={[
                  styles.fnBtn,
                  priceScaleMode === 'log' && styles.fnBtnActive,
                ]}
                onPress={togglePriceScaleMode}
              >
                <Text
                  style={[
                    styles.fnSymbol,
                    styles.fnNumber,
                    priceScaleMode === 'log' && styles.fnSymbolActive,
                  ]}
                >
                  {priceScaleMode === 'log' ? 'LOG' : 'LIN'}
                </Text>
              </Pressable>

              <Pressable
                style={[styles.fnBtn, autoscaleY && styles.fnBtnActive]}
                onPress={toggleAutoscaleY}
              >
                <Text
                  style={[
                    styles.fnSymbol,
                    styles.fnNumber,
                    autoscaleY && styles.fnSymbolActive,
                  ]}
                >
                  AUTO
                </Text>
              </Pressable>

              {/* Only meaningful on the line, so it rides along with that mode
                  rather than sitting dead next to the candles. */}
              {chartType === 'line' && (
                <Pressable
                  style={[styles.fnBtn, lineTension > 0 && styles.fnBtnActive]}
                  onPress={cycleLineTension}
                >
                  <Text
                    style={[
                      styles.fnSymbol,
                      styles.fnNumber,
                      lineTension > 0 && styles.fnSymbolActive,
                    ]}
                  >
                    {lineTension.toFixed(2)}
                  </Text>
                </Pressable>
              )}

              {chartType === 'line' && (
                <Pressable
                  style={[styles.fnBtn, lineTipPulse && styles.fnBtnActive]}
                  onPress={toggleLineTipPulse}
                >
                  <Text
                    style={[styles.fnSymbol, lineTipPulse && styles.fnSymbolActive]}
                  >
                    ◎
                  </Text>
                </Pressable>
              )}

              {/* Axis show/hide. Active state is "hidden" here, since that's
                  the state you're deliberately putting the chart into. */}
              <Pressable
                style={[styles.fnBtn, !showYAxis && styles.fnBtnActive]}
                onPress={toggleYAxis}
              >
                <Text
                  style={[styles.fnSymbol, !showYAxis && styles.fnSymbolActive]}
                >
                  ⇥
                </Text>
              </Pressable>

              <Pressable
                style={[styles.fnBtn, !showXAxis && styles.fnBtnActive]}
                onPress={toggleXAxis}
              >
                <Text
                  style={[styles.fnSymbol, !showXAxis && styles.fnSymbolActive]}
                >
                  ⇩
                </Text>
              </Pressable>

              <Pressable
                testID="reduce-motion-toggle"
                style={[styles.fnBtn, reduceMotion && styles.fnBtnActive]}
                onPress={toggleReduceMotion}
                accessibilityLabel="Reduce motion: turn every chart animation off."
              >
                <Text
                  style={[
                    styles.fnSymbol,
                    styles.fnNumber,
                    reduceMotion && styles.fnSymbolActive,
                  ]}
                >
                  Still
                </Text>
              </Pressable>

              <Pressable
                style={[styles.fnBtn, spark && styles.fnBtnActive]}
                onPress={toggleSpark}
              >
                <Text
                  style={[
                    styles.fnSymbol,
                    styles.fnNumber,
                    spark && styles.fnSymbolActive,
                  ]}
                >
                  SPARK
                </Text>
              </Pressable>

              <Pressable
                style={[styles.fnBtn, crosshairLineStyle != null && styles.fnBtnActive]}
                onPress={cycleCrosshairLineStyle}
              >
                <Text
                  style={[
                    styles.fnSymbol,
                    styles.fnNumber,
                    crosshairLineStyle != null && styles.fnSymbolActive,
                  ]}
                >
                  {crosshairLineStyle?.toUpperCase() ?? 'LINE'}
                </Text>
              </Pressable>

              <Pressable
                style={[styles.fnBtn, showPriceLines && styles.fnBtnActive]}
                onPress={togglePriceLines}
              >
                <Text
                  style={[
                    styles.fnSymbol,
                    showPriceLines && styles.fnSymbolActive,
                  ]}
                >
                  ⊞
                </Text>
              </Pressable>

              <Pressable
                style={[styles.fnBtn, showFootprints && styles.fnBtnActive]}
                onPress={toggleFootprints}
                accessibilityLabel="Footprints. Mark sample entries and exits above the bars they filled in; tap a badge for its trades."
              >
                <Text
                  style={[styles.fnSymbol, showFootprints && styles.fnSymbolActive]}
                >
                  ⊕
                </Text>
              </Pressable>

              <Pressable
                style={[styles.fnBtn, showCrosshairButton && styles.fnBtnActive]}
                onPress={() => setShowCrosshairButton((on) => !on)}
                accessibilityLabel="Crosshair plus button. Long-press for the crosshair, then tap the + beside the price badge to place a limit order."
              >
                <Text
                  style={[styles.fnSymbol, showCrosshairButton && styles.fnSymbolActive]}
                >
                  +
                </Text>
              </Pressable>

              <Pressable
                style={styles.fnBtn}
                onPress={() => setMenuOpen(true)}
              >
                <Text
                  style={[
                    styles.fnSymbol,
                    activeCount > 0 && styles.fnSymbolActive,
                  ]}
                >
                  ƒ
                </Text>
                {activeCount > 0 ? (
                  <Text style={styles.fnCount}>{activeCount}</Text>
                ) : null}
              </Pressable>
            </View>
          </View>
        </SafeAreaView>

        <IndicatorsMenu
          visible={menuOpen}
          onClose={() => setMenuOpen(false)}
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
        />

        <StatusBar style="light" />
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  drawHint: {
    position: 'absolute',
    top: 8,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  drawHintText: { color: '#fff', fontSize: 13 },
  root: { flex: 1, backgroundColor: '#0d1117' },
  container: { flex: 1, backgroundColor: '#0d1117' },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 6 },
  title: { color: '#c9d1d9', fontSize: 18, fontWeight: '600' },
  ohlcv: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingBottom: 10,
    minHeight: 22,
  },
  ohlcvField: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginRight: 14,
  },
  ohlcvLabel: { color: '#8b949e', fontSize: 12, marginRight: 4 },
  ohlcvValue: {
    color: '#c9d1d9',
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  chartWrap: { flex: 1 },
  chart: { flex: 1 },
  fpTooltip: {
    position: 'absolute',
    backgroundColor: 'rgba(22,27,34,0.95)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#30363d',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  fpTooltipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  fpTooltipBadge: {
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 1,
    color: '#08121a',
    fontSize: 12,
    fontWeight: '700',
    overflow: 'hidden',
  },
  fpTooltipTime: { color: '#8b949e', fontSize: 12 },
  fpTooltipBody: { color: '#c9d1d9', fontSize: 13, fontWeight: '600' },
  footer: {
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#21262d',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    // Wraps so the two selects plus the function buttons still fit once a wide
    // price label ("0.00005432") is in the row.
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 12,
  },
  selectTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 8,
    backgroundColor: '#161b22',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#30363d',
  },
  selectValue: {
    color: '#c9d1d9',
    fontSize: 15,
    fontWeight: '600',
    marginRight: 6,
  },
  selectCaret: { color: '#8b949e', fontSize: 12 },
  fnBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 48,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#161b22',
  },
  fnSymbol: {
    color: '#8b949e',
    fontSize: 18,
    fontWeight: '600',
    fontStyle: 'italic',
    textAlign: 'center',
    includeFontPadding: false,
  },
  // Numbers want the tabular, upright treatment the glyphs don't.
  fnNumber: { fontSize: 13, fontStyle: 'normal', fontVariant: ['tabular-nums'] },
  fnBtnActive: { backgroundColor: '#1f2a1f' },
  fnSymbolActive: { color: '#3fb950' },
  fnCount: {
    color: '#3fb950',
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 3,
  },
  pickerBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  pickerSheet: {
    backgroundColor: '#161b22',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#30363d',
  },
  pickerBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#21262d',
  },
  pickerDone: { color: '#58a6ff', fontSize: 16, fontWeight: '600' },
  pickerItem: { color: '#c9d1d9', fontSize: 18 },
});
