/**
 * Coalesce fast state updates (progress ticks, job snapshots) into one call
 * per animation frame so the main thread is never flooded with re-renders.
 */
export interface RafBatcher<T> {
  push: (value: T) => void;
  flush: () => void;
  cancel: () => void;
}

export function createRafBatcher<T>(onFlush: (value: T) => void): RafBatcher<T> {
  let latest: T | undefined;
  let pending = false;
  let frame = 0;

  const run = () => {
    frame = 0;
    if (!pending) return;
    pending = false;
    const value = latest as T;
    latest = undefined;
    onFlush(value);
  };

  return {
    push(value: T) {
      latest = value;
      pending = true;
      if (!frame && typeof window !== "undefined") {
        frame = window.requestAnimationFrame(run);
      }
    },
    flush() {
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      run();
    },
    cancel() {
      if (frame) {
        window.cancelAnimationFrame(frame);
        frame = 0;
      }
      pending = false;
      latest = undefined;
    },
  };
}
