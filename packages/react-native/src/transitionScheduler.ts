/**
 * Coalesces concurrent JS-driven chart transitions (candle↔line morph, volume
 * collapse, axis collapse) onto a single `requestAnimationFrame` loop so the
 * core renders at most once per vsync instead of once per active animation.
 *
 * Each stepper receives the rAF timestamp, mutates the core, and returns
 * `true` while it has more frames to run or `false` once it has landed on its
 * final value. After all active steppers advance, `render` is called once;
 * when the last stepper finishes, `onIdle` hands off to the core's own
 * animation loop (axis-label fades, line-tip pulse).
 */
export type TransitionStep = (now: number) => boolean;

export interface TransitionScheduler {
  start(key: string, step: TransitionStep): void;
  cancel(key: string): void;
  cancelAll(): void;
  isActive(): boolean;
}

export function createTransitionScheduler(
  render: () => void,
  onIdle: () => void,
): TransitionScheduler {
  const tasks = new Map<string, TransitionStep>();
  let rafId: number | null = null;

  const tick = (now: number) => {
    rafId = null;
    if (tasks.size === 0) return;

    for (const [key, step] of Array.from(tasks)) {
      if (!step(now)) {
        tasks.delete(key);
      }
    }

    render();

    if (tasks.size > 0) {
      rafId = requestAnimationFrame(tick);
    } else {
      onIdle();
    }
  };

  return {
    start(key, step) {
      tasks.set(key, step);
      if (rafId == null) {
        rafId = requestAnimationFrame(tick);
      }
    },
    cancel(key) {
      tasks.delete(key);
      if (tasks.size === 0 && rafId != null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
    cancelAll() {
      tasks.clear();
      if (rafId != null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
    isActive() {
      return tasks.size > 0;
    },
  };
}
