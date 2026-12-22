type Directives = Record<string, ReadonlyArray<string> | undefined>;

// PDF.js (the document viewer) starts its worker with `new Worker(url)`. `'strict-dynamic'` does
// not reach worker creation in every browser, and without `worker-src` the browser falls back to
// `script-src`, which blocks it. `blob:` covers libraries that inline their workers.
const WORKER_SOURCES = ["'self'", "blob:"] as const;

// Turnstile's check runs in a frame from here, which `default-src 'self'` would block.
const TURNSTILE_FRAME_SOURCES = ["'self'", "https://challenges.cloudflare.com"] as const;

type AppDirectivesOptions = {
  hasTurnstile: boolean;
};

/**
 * Void's baseline policy plus what Graffiti's pages need on top of it.
 */
export const withAppDirectives = (
  directives: Directives | undefined,
  { hasTurnstile }: AppDirectivesOptions,
): Directives => ({
  ...directives,
  workerSrc: [...WORKER_SOURCES],
  ...(hasTurnstile && {
    frameSrc: [...TURNSTILE_FRAME_SOURCES],
  }),
});
