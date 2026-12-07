import { describe, expect, it } from 'vitest';
import type { PositionDrawing } from '@vroomchart/types';
import { DRAW_PART_STOP, DRAW_PART_TARGET } from '@vroomchart/core-wasm';

import {
  POSITION_DEFAULT_REWARD_PX,
  POSITION_DEFAULT_RISK_PX,
  POSITION_DEFAULT_WIDTH_PX,
  isPositionHandle,
  makeDefaultPosition,
  resizePosition,
  translatePosition,
} from './position';

// 1px = 1ms horizontally, and price = 1000 - y vertically.
const coordAt = (x: number, y: number) => ({ timeMs: x, price: 1000 - y });

const long: PositionDrawing = {
  id: 'p',
  type: 'position',
  side: 'long',
  points: [
    { timeMs: 100, price: 500 },
    { timeMs: 200, price: 500 },
  ],
  targets: [520, 540],
  stops: [490, 480],
};

describe('makeDefaultPosition', () => {
  it('puts a long target above the click and the stop below', () => {
    const p = makeDefaultPosition('long', coordAt, 10, 500)!;
    expect(p.points).toEqual([
      { timeMs: 10, price: 500 },
      { timeMs: 10 + POSITION_DEFAULT_WIDTH_PX, price: 500 },
    ]);
    expect(p.targets).toEqual([500 + POSITION_DEFAULT_REWARD_PX]);
    expect(p.stops).toEqual([500 - POSITION_DEFAULT_RISK_PX]);
  });

  it('mirrors the levels for a short', () => {
    const p = makeDefaultPosition('short', coordAt, 10, 500)!;
    expect(p.targets).toEqual([500 - POSITION_DEFAULT_REWARD_PX]);
    expect(p.stops).toEqual([500 + POSITION_DEFAULT_RISK_PX]);
  });

  it('returns null when the chart cannot map pixels', () => {
    expect(makeDefaultPosition('long', () => null, 0, 0)).toBeNull();
  });
});

describe('resizePosition', () => {
  it('moves a target and keeps it between its neighbours', () => {
    expect(resizePosition(long, DRAW_PART_TARGET + 0, { timeMs: 0, price: 530 }).targets).toEqual([
      530, 540,
    ]);
    // Past the outer target: clamps to it.
    expect(resizePosition(long, DRAW_PART_TARGET + 0, { timeMs: 0, price: 600 }).targets).toEqual([
      540, 540,
    ]);
    // Below the entry: clamps to the entry.
    expect(resizePosition(long, DRAW_PART_TARGET + 0, { timeMs: 0, price: 400 }).targets).toEqual([
      500, 540,
    ]);
    // The outer target can't come inside the inner one.
    expect(resizePosition(long, DRAW_PART_TARGET + 1, { timeMs: 0, price: 510 }).targets).toEqual([
      520, 520,
    ]);
  });

  it('keeps stops on the loss side', () => {
    expect(resizePosition(long, DRAW_PART_STOP + 1, { timeMs: 0, price: 450 }).stops).toEqual([
      490, 450,
    ]);
    expect(resizePosition(long, DRAW_PART_STOP + 0, { timeMs: 0, price: 510 }).stops).toEqual([
      500, 480,
    ]);
  });

  it('mirrors the clamping for a short', () => {
    const short: PositionDrawing = { ...long, side: 'short', targets: [480], stops: [520] };
    expect(resizePosition(short, DRAW_PART_TARGET, { timeMs: 0, price: 510 }).targets).toEqual([500]);
    expect(resizePosition(short, DRAW_PART_TARGET, { timeMs: 0, price: 450 }).targets).toEqual([450]);
    expect(resizePosition(short, DRAW_PART_STOP, { timeMs: 0, price: 490 }).stops).toEqual([500]);
  });

  it('moves the entry and start time, clamped between the nearest levels', () => {
    const r = resizePosition(long, 0, { timeMs: 50, price: 510 });
    expect(r.points).toEqual([
      { timeMs: 50, price: 510 },
      { timeMs: 200, price: 510 },
    ]);
    expect(resizePosition(long, 0, { timeMs: 50, price: 700 }).points[0].price).toBe(520);
    expect(resizePosition(long, 0, { timeMs: 50, price: 0 }).points[0].price).toBe(490);
    expect(resizePosition(long, 0, { timeMs: 900, price: 500 }).points[0].timeMs).toBe(199);
  });

  it('moves the end time, kept after the start', () => {
    expect(resizePosition(long, 1, { timeMs: 300, price: 0 }).points).toEqual([
      { timeMs: 100, price: 500 },
      { timeMs: 300, price: 500 },
    ]);
    expect(resizePosition(long, 1, { timeMs: 0, price: 0 }).points[1].timeMs).toBe(101);
  });

  it('ignores unknown parts and out-of-range levels', () => {
    expect(resizePosition(long, 7, { timeMs: 0, price: 0 })).toBe(long);
    expect(resizePosition(long, DRAW_PART_TARGET + 5, { timeMs: 0, price: 0 })).toBe(long);
  });
});

describe('translatePosition', () => {
  it('shifts the entry line and every level', () => {
    const t = translatePosition(long, 10, -5);
    expect(t.points).toEqual([
      { timeMs: 110, price: 495 },
      { timeMs: 210, price: 495 },
    ]);
    expect(t.targets).toEqual([515, 535]);
    expect(t.stops).toEqual([485, 475]);
  });
});

describe('isPositionHandle', () => {
  it('treats the entry ends and levels as handles, not the body', () => {
    expect(isPositionHandle(0)).toBe(true);
    expect(isPositionHandle(1)).toBe(true);
    expect(isPositionHandle(DRAW_PART_TARGET)).toBe(true);
    expect(isPositionHandle(DRAW_PART_STOP + 2)).toBe(true);
    expect(isPositionHandle(7)).toBe(false);
  });
});
