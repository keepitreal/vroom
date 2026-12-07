import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTransitionScheduler } from './transitionScheduler';

describe('createTransitionScheduler', () => {
  let queued: Map<number, (now: number) => void>;
  let nextId: number;

  const flushFrame = (now: number) => {
    const entries = Array.from(queued.entries());
    queued.clear();
    for (const [, cb] of entries) cb(now);
  };

  beforeEach(() => {
    queued = new Map();
    nextId = 1;
    vi.stubGlobal('requestAnimationFrame', (cb: (now: number) => void) => {
      const id = nextId++;
      queued.set(id, cb);
      return id;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      queued.delete(id);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('coalesces multiple concurrent transitions into one render per frame', () => {
    const render = vi.fn();
    const onIdle = vi.fn();
    const scheduler = createTransitionScheduler(render, onIdle);

    const log: string[] = [];
    scheduler.start('morph', (now) => {
      log.push(`morph@${now}`);
      return now < 300;
    });
    scheduler.start('volume', (now) => {
      log.push(`volume@${now}`);
      return now < 300;
    });
    scheduler.start('axis', (now) => {
      log.push(`axis@${now}`);
      return now < 300;
    });

    expect(queued.size).toBe(1);
    expect(scheduler.isActive()).toBe(true);

    flushFrame(100);
    expect(log).toEqual(['morph@100', 'volume@100', 'axis@100']);
    expect(render).toHaveBeenCalledTimes(1);
    expect(onIdle).not.toHaveBeenCalled();
    expect(queued.size).toBe(1);

    flushFrame(300);
    expect(render).toHaveBeenCalledTimes(2);
    expect(onIdle).toHaveBeenCalledTimes(1);
    expect(scheduler.isActive()).toBe(false);
    expect(queued.size).toBe(0);
  });

  it('cancels the rAF when the last active transition is cancelled', () => {
    const render = vi.fn();
    const onIdle = vi.fn();
    const scheduler = createTransitionScheduler(render, onIdle);

    scheduler.start('morph', () => true);
    scheduler.start('volume', () => true);
    expect(queued.size).toBe(1);

    scheduler.cancel('morph');
    expect(queued.size).toBe(1);
    expect(scheduler.isActive()).toBe(true);

    scheduler.cancel('volume');
    expect(queued.size).toBe(0);
    expect(scheduler.isActive()).toBe(false);
  });

  it('cancels all transitions on cancelAll', () => {
    const render = vi.fn();
    const onIdle = vi.fn();
    const scheduler = createTransitionScheduler(render, onIdle);

    scheduler.start('morph', () => true);
    scheduler.start('axis', () => true);
    scheduler.cancelAll();

    expect(queued.size).toBe(0);
    expect(scheduler.isActive()).toBe(false);
    flushFrame(100);
    expect(render).not.toHaveBeenCalled();
    expect(onIdle).not.toHaveBeenCalled();
  });
});
