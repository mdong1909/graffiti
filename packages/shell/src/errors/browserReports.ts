import { failedPartOf } from "@graffiti/client/errors/reference.ts";
import { BROWSER_ERRORS_PATH, MAX_REPORTED_FRAMES } from "@graffiti/shared/errors/browser.ts";
import type { BrowserErrorReport } from "@graffiti/shared/errors/browser.ts";
import { describeFailure } from "@graffiti/shared/errors/describe.ts";
import { matchPage } from "@void/react";

/** The most a page sends before it's loaded again. One that keeps failing has said enough. */
const MAX_REPORTS = 10;

/**
 * What the server sends the browser in place of an error of its own. The server logged what really
 * failed, or refused on purpose.
 */
const FROM_SERVER = new Set(["FateRequestError", "FateFieldError"]);

/** Where a failure happened, as its report says it. */
interface FailingPage {
  origin: string;
  page: string | null;
  build: string | null;
}

/** The lines of a stack that are in the app's own scripts, in any browser's format. */
function ownFrames(stack: string | undefined, origin: string): Array<string> {
  const root = `${origin}/`;
  return (stack ?? "")
    .split("\n")
    .flatMap((line) => {
      const at = line.indexOf(root);
      const frame = /^assets\/[\w.-]+\.js:\d+:\d+/.exec(line.slice(at + root.length))?.[0];
      return at === -1 || frame === undefined ? [] : [frame];
    })
    .slice(0, MAX_REPORTED_FRAMES);
}

/**
 * The report for `error`, or null when there's nothing to tell: the server knows already, something
 * was canceled, or it came from outside the app's own code, such as a browser extension.
 */
export function browserErrorReport(
  error: unknown,
  { origin, page, build }: FailingPage,
): BrowserErrorReport | null {
  const name = error instanceof Error ? error.name : null;
  if (name !== null && (FROM_SERVER.has(name) || name === "AbortError")) {
    return null;
  }
  const { kind, part, reference } = failedPartOf(error);
  const stack = ownFrames(error instanceof Error ? error.stack : undefined, origin);
  if (kind === "uncaught" && stack.length === 0) {
    return null;
  }
  return { kind, part, reference, message: describeFailure(error).message, page, build, stack };
}

/** Sends each failure once, and at most `MAX_REPORTS`, whatever it's given and however sending goes. */
export function createBrowserErrorReporter({
  where,
  send,
}: {
  where: () => FailingPage;
  send: (report: BrowserErrorReport) => void;
}): (error: unknown) => void {
  const sent = new Set<string>();
  return (error) => {
    try {
      const report = browserErrorReport(error, where());
      if (report === null || sent.size >= MAX_REPORTS) {
        return;
      }
      const { kind, part, message, stack } = report;
      const key = JSON.stringify([kind, part, message, stack[0]]);
      if (!sent.has(key)) {
        sent.add(key);
        send(report);
      }
    } catch {
      // A report that can't be made or sent is dropped: it must never be a failure of its own.
    }
  };
}

let listening = false;

/**
 * Starts telling the server what fails on the page, once per tab. It listens for the window's
 * `error` event, which every boundary's `reportError()` fires, and React's for a page that came
 * out different from the server's.
 */
function reportBrowserErrors(): void {
  if (listening) {
    return;
  }
  listening = true;
  const commit: unknown = import.meta.env.BUILD_COMMIT;
  const report = createBrowserErrorReporter({
    where: () => ({
      origin: window.location.origin,
      page: matchPage(window.location.pathname)?.pattern ?? null,
      build: typeof commit === "string" && commit !== "" ? commit : null,
    }),
    send: (failure) => {
      const body = new Blob([JSON.stringify(failure)], { type: "application/json" });
      navigator.sendBeacon(BROWSER_ERRORS_PATH, body);
    },
  });
  window.addEventListener("error", (event) => report(event.error));
  window.addEventListener("unhandledrejection", (event) => report(event.reason));
}

// As the app's scripts load, so it hears what fails while React first takes over the page. In
// development the console already says it to whoever is building.
if (typeof window !== "undefined" && import.meta.env.PROD) {
  reportBrowserErrors();
}
