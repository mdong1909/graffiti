import "@graffiti/shared/demo/scope.ts";

/**
 * Whether this page is in demo mode, for copy that swaps the company's name or a real host for
 * made-up ones. On the server it's whether the request runs in demo mode; in the browser, the mark
 * the demo page script sets before anything renders, so both draw the same. Read here without
 * importing `mode.ts`, so the browser's bundle leaves out `node:async_hooks` (`./scope.ts` declares
 * what both read).
 */
export function useDemoMode(): boolean {
  if (typeof window === "undefined") {
    return globalThis.graffitiDemoStore?.getStore() === true;
  }
  return window.graffitiDemo === true;
}
