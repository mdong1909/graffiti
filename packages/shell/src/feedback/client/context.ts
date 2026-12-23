import type { FeedbackBuild, FeedbackPage } from "@graffiti/shared/feedback/feedback.ts";

/**
 * What the composer sends besides the message, gathered in the browser as people use the app:
 * the pages they opened before this one and the errors the console logged. Kept in this tab's
 * memory only, and only what `feedbackContextSchema` lists.
 */

const TRAIL_KEEP = 4;
const CONSOLE_KEEP = 5;
const MESSAGE_LIMIT = 500;

/** The page's own title, through the app's `own` (which drops "· Graffiti" and an unread count). */
export function pageTitle(
  title: string,
  own: (documentTitle: string) => string = (documentTitle) => documentTitle,
): string {
  return own(title) || "Untitled page";
}

/**
 * A short trail of pages, newest last, that keeps one entry per visit: a page opened again
 * moves to the end, so the trail reads as a path rather than a log of reloads.
 */
export function withPage(
  trail: ReadonlyArray<FeedbackPage>,
  page: FeedbackPage,
  keep = TRAIL_KEEP,
): Array<FeedbackPage> {
  const last = trail.at(-1);
  if (last?.path === page.path) {
    return [...trail.slice(0, -1), page];
  }
  return [...trail, page].slice(-keep);
}

/** The pages before the one feedback is sent from, oldest first, at most three. */
export function trailBefore(trail: ReadonlyArray<FeedbackPage>, path: string): Array<FeedbackPage> {
  const before = trail.at(-1)?.path === path ? trail.slice(0, -1) : trail;
  return before.slice(-3);
}

/** One console error as a line: the first 500 characters of its parts. */
export function consoleLine(parts: ReadonlyArray<unknown>): string {
  const text = withSubstitutions(parts).map(partText).join(" ").replaceAll(/\s+/g, " ").trim();
  return text.length > MESSAGE_LIMIT ? `${text.slice(0, MESSAGE_LIMIT - 1)}…` : text;
}

function partText(part: unknown): string {
  return typeof part === "string"
    ? part
    : part instanceof Error
      ? `${part.name}: ${part.message}`
      : safeJson(part);
}

/**
 * Fills a format string's `%s`, `%o`, and friends from the parts after it, as the console
 * does, and drops `%c` with its style. React logs its errors this way.
 */
function withSubstitutions(parts: ReadonlyArray<unknown>): ReadonlyArray<unknown> {
  const [format, ...rest] = parts;
  if (typeof format !== "string" || !/%[sdifoOc]/.test(format)) {
    return parts;
  }
  let next = 0;
  const filled = format.replaceAll(/%([sdifoOc%])/g, (match, letter: string) => {
    if (letter === "%") {
      return "%";
    }
    if (next >= rest.length) {
      return match;
    }
    const value = rest[next++];
    return letter === "c" ? "" : partText(value);
  });
  return [filled, ...rest.slice(next)];
}

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

let trail: Array<FeedbackPage> = [];
let consoleErrors: Array<string> = [];
let listening = false;

/** Notes the page now showing, for the trail. Called by the shell on each navigation. */
export function notePage(page: FeedbackPage) {
  trail = withPage(trail, page);
}

/** The trail before `path`. */
export function recentPages(path: string): Array<FeedbackPage> {
  return trailBefore(trail, path);
}

function noteError(line: string) {
  if (line && consoleErrors.at(-1) !== line) {
    consoleErrors = [...consoleErrors, line].slice(-CONSOLE_KEEP);
  }
}

/** The last console errors this tab logged, newest last. */
export function recentConsoleErrors(): Array<string> {
  return consoleErrors;
}

/**
 * Starts keeping the console's errors, once per tab: what `console.error` logs and what the page
 * throws without catching. The original `console.error` still runs.
 */
export function listenForErrors() {
  if (listening || typeof window === "undefined") {
    return;
  }
  listening = true;
  const target = globalThis.console;
  const original = target.error.bind(target);
  target.error = (...parts: Array<unknown>) => {
    noteError(consoleLine(parts));
    original(...parts);
  };
  window.addEventListener("error", (event) =>
    noteError(consoleLine([event.error ?? event.message])),
  );
  window.addEventListener("unhandledrejection", (event) =>
    noteError(consoleLine(["Unhandled rejection:", event.reason])),
  );
}

/** The build this tab runs, from the build's stamp (`vite.config.ts`); null in a build without one. */
export function currentBuild(): FeedbackBuild | null {
  const commit: unknown = import.meta.env.BUILD_COMMIT;
  const builtAt: unknown = import.meta.env.BUILD_TIME;
  return typeof commit === "string" && commit
    ? { commit, builtAt: typeof builtAt === "number" ? builtAt : null }
    : null;
}
