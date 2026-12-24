/**
 * Run async work over a list with a bounded concurrency limit.
 * A failure in one worker item never stops the other items.
 */
export async function runConcurrent<T>(
  items: readonly T[],
  worker: (item: T, index: number) => Promise<void>,
  concurrency: number
): Promise<void> {
  if (!items.length) return;
  let nextIndex = 0;
  const workers = Math.max(1, Math.min(Math.floor(concurrency) || 1, items.length));
  await Promise.all(
    Array.from({ length: workers }, async () => {
      for (;;) {
        const index = nextIndex++;
        if (index >= items.length) return;
        try {
          await worker(items[index], index);
        } catch {
          // The worker records its own per-item error. Keep the pool alive.
        }
      }
    })
  );
}
