/**
 * Runs once the browser has nothing better to do. Safari has no `requestIdleCallback`, so there
 * it's a moment later. Returns the cancel.
 */
export function whenIdle(run: () => void): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(run, { timeout: 2000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 100);
  return () => window.clearTimeout(id);
}
