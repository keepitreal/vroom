// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Candle, ChartControls, Footprint, FootprintEvent } from '@vroomchart/types';
import { FOOTPRINT_BUY, type FootprintHit } from '@vroomchart/core-wasm';

const MIN = 60_000;

// The fake badge sits at (300, 200), over the candle opening at 5 min.
const BADGE = { x: 300, y: 200 };
const HIT: FootprintHit = {
  side: FOOTPRINT_BUY,
  candleTimeMs: 5 * MIN,
  x: BADGE.x,
  y: BADGE.y,
  radius: 9,
  pane: { left: 0, top: 0, right: 740, bottom: 376 },
  indices: [0],
};

const setFootprintHover = vi.fn();

function fakeHandle() {
  const impl: Record<string, (...args: never[]) => unknown> = {
    getAxisMetrics: () => ({ yAxisWidth: 60, xAxisHeight: 24, indicatorHeight: 0 }),
    getVisibleRange: () => ({ startMs: 0, endMs: 10 * MIN }),
    hitTestFootprint: ((x: number, y: number) =>
      x === BADGE.x && y === BADGE.y ? HIT : null) as never,
    setFootprintHover: setFootprintHover as never,
  };
  return new Proxy(impl, {
    get: (target, key: string) => target[key] ?? (() => null),
  });
}

vi.mock('@vroomchart/core-wasm', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@vroomchart/core-wasm')>();
  return {
    ...actual,
    loadVroom: () => Promise.resolve({ create: () => fakeHandle() }),
  };
});

const { VroomChart } = await import('./VroomChart');

beforeAll(() => {
  HTMLElement.prototype.getBoundingClientRect = () =>
    ({ left: 0, top: 0, right: 800, bottom: 400, width: 800, height: 400, x: 0, y: 0 }) as DOMRect;
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const candles: Candle[] = Array.from({ length: 10 }, (_, i) => ({
  timeMs: i * MIN,
  open: 100,
  high: 101,
  low: 99,
  close: 100,
  volume: 1,
}));

const footprints: Footprint[] = [{ id: 'fill-1', timeMs: 5 * MIN + 30_000, side: 'buy' }];

async function mount() {
  const chartRef: { current: ChartControls | null } = { current: null };
  const onFootprint = vi.fn<(e: FootprintEvent) => void>();
  const r = render(
    <VroomChart
      candles={candles}
      footprints={footprints}
      onFootprint={onFootprint}
      width={800}
      height={400}
      chartRef={chartRef}
    />,
  );
  await act(async () => {});
  const el = r.container.querySelector('canvas')!.parentElement!;
  const hover = (x: number, y: number) =>
    act(() => {
      fireEvent.pointerMove(el, { pointerId: 1, pointerType: 'mouse', clientX: x, clientY: y });
    });
  return { chartRef, onFootprint, hover };
}

describe('dismissFootprint', () => {
  it('takes down the open badge the way leaving it does', async () => {
    const { chartRef, onFootprint, hover } = await mount();
    hover(BADGE.x, BADGE.y);
    expect(onFootprint).toHaveBeenLastCalledWith(
      expect.objectContaining({ active: true, reason: 'show', footprints }),
    );

    act(() => chartRef.current!.dismissFootprint());
    expect(setFootprintHover).toHaveBeenLastCalledWith(0, -1);
    expect(onFootprint).toHaveBeenCalledTimes(2);
    expect(onFootprint).toHaveBeenLastCalledWith({
      active: false,
      reason: 'hide',
      side: null,
      timeMs: null,
      footprints: [],
      badge: null,
      pane: null,
    });
  });

  it('does nothing when no badge is open', async () => {
    const { chartRef, onFootprint } = await mount();
    act(() => chartRef.current!.dismissFootprint());
    expect(onFootprint).not.toHaveBeenCalled();
    expect(setFootprintHover).not.toHaveBeenCalled();
  });

  it('does nothing once the pointer has already left the badge', async () => {
    const { chartRef, onFootprint, hover } = await mount();
    hover(BADGE.x, BADGE.y);
    hover(100, 100);
    expect(onFootprint).toHaveBeenLastCalledWith(expect.objectContaining({ reason: 'hide' }));
    onFootprint.mockClear();
    setFootprintHover.mockClear();

    act(() => chartRef.current!.dismissFootprint());
    expect(onFootprint).not.toHaveBeenCalled();
    expect(setFootprintHover).not.toHaveBeenCalled();
  });
});
