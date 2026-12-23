/**
 * Connecting several services one after another, where each stands on its own: one that fails,
 * hangs, or throws is recorded and the next one starts. No browser APIs, so the order of things
 * is tested without a popup (`createAccessConnect`'s `connectAccessServices` drives it).
 */

/** How one service's sign-in ended. */
export type ConnectAttemptOutcome = { ok: true } | { ok: false; message: string };

/** A service that didn't connect, and why, in words for the person. */
export interface ConnectFailure<Id extends string> {
  service: Id;
  message: string;
}

/** What a run connected and what it didn't, each in the order it was tried. */
export interface ConnectRun<Id extends string> {
  connected: Array<Id>;
  failed: Array<ConnectFailure<Id>>;
}

/** Where a run is: told as each service starts and as it ends. */
export type ConnectStep<Id extends string> =
  | { service: Id; state: "connecting" }
  | { service: Id; state: "connected" }
  | { service: Id; state: "failed"; message: string };

export interface ConnectInTurnOptions<Id extends string> {
  services: ReadonlyArray<Id>;
  /**
   * Signs in to one service. `signal` aborts when its time is up, so the attempt can stop
   * polling; whatever it returns after that is ignored.
   */
  attempt: (service: Id, signal: AbortSignal) => Promise<ConnectAttemptOutcome>;
  /** How long one service may take before the run gives up on it and moves on. */
  timeoutMs: number;
  /** What to tell the person about a service that ran out of time. */
  timedOut: (service: Id) => string;
  /**
   * Checked before each service starts: a reason when the rest can't be tried (the sign-in window
   * was closed, and a new one can only open from a click), or null to go on.
   */
  stopped?: (() => string | null) | undefined;
  onStep?: ((step: ConnectStep<Id>) => void) | undefined;
}

/**
 * Tries each of `services` in turn and returns what connected and what didn't. A failure, a
 * thrown error, or an attempt that outlasts `timeoutMs` fails that service alone. Once `stopped`
 * gives a reason, every service not yet tried fails with it.
 */
export async function connectInTurn<Id extends string>({
  services,
  attempt,
  timeoutMs,
  timedOut,
  stopped,
  onStep,
}: ConnectInTurnOptions<Id>): Promise<ConnectRun<Id>> {
  const run: ConnectRun<Id> = { connected: [], failed: [] };
  const fail = (service: Id, message: string) => {
    run.failed.push({ service, message });
    onStep?.({ service, state: "failed", message });
  };
  for (const service of services) {
    const reason = stopped?.() ?? null;
    if (reason !== null) {
      fail(service, reason);
      continue;
    }
    onStep?.({ service, state: "connecting" });
    const outcome = await attemptWithin(service, attempt, timeoutMs, timedOut);
    if (outcome.ok) {
      run.connected.push(service);
      onStep?.({ service, state: "connected" });
    } else {
      fail(service, outcome.message);
    }
  }
  return run;
}

/** One attempt, failed rather than thrown, and given up on once `timeoutMs` passes. */
async function attemptWithin<Id extends string>(
  service: Id,
  attempt: ConnectInTurnOptions<Id>["attempt"],
  timeoutMs: number,
  timedOut: (service: Id) => string,
): Promise<ConnectAttemptOutcome> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<ConnectAttemptOutcome>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve({ ok: false, message: timedOut(service) });
    }, timeoutMs);
  });
  const tried = attempt(service, controller.signal).catch(
    (error: unknown): ConnectAttemptOutcome => ({
      ok: false,
      message: error instanceof Error ? error.message : String(error),
    }),
  );
  try {
    return await Promise.race([tried, expired]);
  } finally {
    clearTimeout(timer);
  }
}
