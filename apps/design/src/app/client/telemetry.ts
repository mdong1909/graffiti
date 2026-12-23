import { matchPage } from "@void/react";

import { MAX_PAGE_TIME_SECONDS, MAX_TELEMETRY_BATCH } from "../shared/telemetry.ts";
import type { TelemetryEvent, TelemetryEventName } from "../shared/telemetry.ts";
import { toolForPage } from "../tools/registry.ts";
import { pageShownAt } from "./pageShown.ts";

/** How long events wait to be sent together, unless the page is hidden first. */
const FLUSH_DELAY_MS = 5000;

/** What an event acted on, and where or how. See `TELEMETRY_EVENTS` for each event's. */
interface TrackProps {
  target?: string;
  source?: string;
  value?: number;
}

const queue: Array<TelemetryEvent> = [];
let timer: ReturnType<typeof setTimeout> | null = null;
let started = false;

/** The page being shown, and how long it has been visible since it was last reported. */
let page: { path: string; visibleMs: number; visibleSince: number | null } | null = null;

function flush() {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
  while (queue.length > 0) {
    const events = queue.splice(0, MAX_TELEMETRY_BATCH);
    const body = new Blob([JSON.stringify({ events })], { type: "application/json" });
    // A beacon outlives the page, so events from the moment someone leaves still arrive.
    navigator.sendBeacon("/api/t", body);
  }
}

function enqueue(event: TelemetryEventName, path: string, props: TrackProps) {
  queue.push({ event, path, tool: toolForPage(matchPage(path))?.name(), ...props });
  if (queue.length >= MAX_TELEMETRY_BATCH) {
    flush();
  } else {
    timer ??= setTimeout(flush, FLUSH_DELAY_MS);
  }
}

/** A link's destination as recorded: its path on Graffiti, or its site and path elsewhere. */
export function telemetryTarget(url: URL): string {
  return url.origin === window.location.origin ? url.pathname : url.origin + url.pathname;
}

/** Reports the current page's visible time since it was last reported, if any. */
function reportPageTime() {
  if (!page) {
    return;
  }
  if (page.visibleSince !== null) {
    page.visibleMs += performance.now() - page.visibleSince;
    page.visibleSince = document.visibilityState === "visible" ? performance.now() : null;
  }
  const seconds = Math.min(MAX_PAGE_TIME_SECONDS, Math.round(page.visibleMs / 1000));
  page.visibleMs = 0;
  if (seconds > 0) {
    enqueue("page_time", page.path, { value: seconds });
  }
}

function start() {
  if (started) {
    return;
  }
  started = true;
  // Hidden is the last moment a page is sure to see, on phones especially: report the time the
  // page was on screen and send what's queued. Showing it again starts the clock again.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      reportPageTime();
      if (page) {
        page.visibleSince = null;
      }
      flush();
    } else if (page) {
      page.visibleSince = performance.now();
    }
  });
  window.addEventListener("pagehide", flush);
  // How long the server's page was shown before it responded: `AppProvider` marks the moment
  // React hydrated it, once per full page load. Buffered, since it comes before this runs. A
  // prerendered page counts from when it was shown, which is usually after it hydrated.
  if (typeof PerformanceObserver === "function") {
    const observer = new PerformanceObserver((list) => {
      const mark = list.getEntriesByName("app:hydrated")[0];
      if (mark) {
        observer.disconnect();
        const waited = Math.max(0, mark.startTime - pageShownAt());
        const seconds = Math.min(MAX_PAGE_TIME_SECONDS, Math.round(waited / 100) / 10);
        enqueue("page_hydrated", window.location.pathname, { value: seconds });
      }
    });
    observer.observe({ type: "mark", buffered: true });
  }
  // Links followed from a navigation area, which marks itself with `data-nav-source`.
  document.addEventListener(
    "click",
    (event) => {
      const path = event.composedPath();
      const links = document.querySelectorAll<HTMLAnchorElement>("[data-nav-source] a[href]");
      const link = [...links].find((candidate) => path.includes(candidate));
      const area = link?.closest<HTMLElement>("[data-nav-source]");
      if (link && area?.dataset.navSource) {
        enqueue("nav_click", window.location.pathname, {
          target: telemetryTarget(new URL(link.href)),
          source: area.dataset.navSource,
        });
      }
    },
    true,
  );
}

function canTrack() {
  return typeof window !== "undefined" && typeof navigator.sendBeacon === "function";
}

/**
 * Records that `path` is now shown: its `page_view`, and the previous page's `page_time`.
 * The Shell calls it on every navigation, once the page is shown (`usePageShown`).
 */
export function trackPage(path: string) {
  if (!canTrack()) {
    return;
  }
  start();
  reportPageTime();
  page = {
    path,
    visibleMs: 0,
    visibleSince: document.visibilityState === "visible" ? performance.now() : null,
  };
  enqueue("page_view", path, {});
}

/**
 * Records a telemetry event on the current page. `event` must be listed in
 * `src/shared/telemetry.ts`. Events are batched and sent with a beacon; on the server this
 * does nothing.
 */
export function trackTelemetryEvent(event: TelemetryEventName, props: TrackProps = {}) {
  if (!canTrack()) {
    return;
  }
  start();
  enqueue(event, window.location.pathname, props);
}
