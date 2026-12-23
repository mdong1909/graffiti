/*
 * What the server's demo scope (`mode.ts`), the demo page script (`pages.ts`) and the browser's
 * `useDemoMode` (`client.ts`) agree on. Plain declarations, so server and browser code share them.
 */

/** Where the demo page script (`pages.ts`) marks the page as a demo: `window.graffitiDemo`. */
export const DEMO_PAGE_FLAG = "graffitiDemo";

/** The request's demo scope, as `mode.ts` keeps it on `globalThis`. */
export interface DemoScope {
  getStore(): true | undefined;
  run<T>(store: true, run: () => T): T;
}

declare global {
  interface Window {
    // Set by the demo page script (`DEMO_PAGE_FLAG`) before anything renders.
    graffitiDemo?: true;
  }
  // One scope for every copy of `mode.ts`, so code a dev reload left holding an old copy still sees
  // the request it runs in.
  var graffitiDemoStore: DemoScope | undefined;
}
