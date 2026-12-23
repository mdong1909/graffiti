import { z } from "zod";

/**
 * Every telemetry event Graffiti records, with what it means and what its `target`, `source`
 * and `value` hold. Add an event here before tracking it, so the names stay a known list and
 * queries can rely on them. Nothing here may carry typed text, such as a search query.
 */
export const TELEMETRY_EVENTS = {
  page_view:
    "A page was shown: the first page of a visit or one navigated to. A page the browser prerendered counts only once it’s shown.",
  page_time:
    "`value` is the seconds a page was visible, sent when it’s left or hidden, capped at an hour. A page seen in several stretches sends one per stretch, so SUM gives total time and SUM over page_view count gives time per view.",
  page_hydrated:
    "React hydrated a server-rendered page. `value` is the seconds from the start of the navigation until the app hydrated, the stretch its buttons didn’t work (`app:hydrated`, marked by AppProvider). A prerendered page counts from when it was shown, so it’s usually 0. Sent once per full page load, never for navigations inside the app.",
  search_open:
    "Search was opened. `target` is the box (`header`, `hero`), `source` how (`click`, `typed`, `shortcut`).",
  search_no_results:
    "A search settled with nothing found. `target` is the source it was scoped to, or `all`; never the query.",
  search_result_open:
    "A search result was opened. `target` is where it led, without its query string; `source` is the box.",
  nav_click:
    "A link was followed from a navigation area. `target` is where it led; `source` the area (`sidebar`, `tab_bar`, `mobile_menu`, `all_tools`, or the homepage section, e.g. `home-recent`).",
  tool_pin: "A tool was pinned to the sidebar. `target` is its href.",
  tool_unpin: "A tool was removed from the sidebar. `target` is its href.",
  connect_prompt_shown: "A prompt to connect an Access service was shown. `target` is the service.",
  connect_start: "Connecting an Access service started. `target` is the service.",
  connect_done: "An Access service was connected. `target` is the service.",
  connect_failed: "Connecting an Access service failed or was given up. `target` is the service.",
  cli_command:
    "A `cfi graffiti` command ran (written by the server). `target` is the command, `source` the outcome (`ok`, `error`, `unknown`).",
} as const;

export type TelemetryEventName = keyof typeof TELEMETRY_EVENTS;

const telemetryEventName = z.custom<TelemetryEventName>(
  (value) => typeof value === "string" && Object.hasOwn(TELEMETRY_EVENTS, value),
  "Unknown telemetry event",
);

/** The longest stretch `page_time` reports, so a tab left open on screen can't skew it. */
export const MAX_PAGE_TIME_SECONDS = 3600;

/** One event as the browser sends it. The server adds who sent it and when. */
export const telemetryEventSchema = z.object({
  event: telemetryEventName,
  /** The page the event happened on, without its query string. */
  path: z.string().max(512),
  /** The name of the tool that page belongs to, if any. */
  tool: z.string().max(64).optional(),
  /** What the event acted on, such as a result's destination. */
  target: z.string().max(512).optional(),
  /** Where or how it happened, such as the area a link was in. */
  source: z.string().max(64).optional(),
  /** A measurement, such as seconds on a page. */
  value: z.number().finite().min(0).max(MAX_PAGE_TIME_SECONDS).optional(),
});

export type TelemetryEvent = z.infer<typeof telemetryEventSchema>;

/** The most events one beacon may carry; the browser flushes well before this. */
export const MAX_TELEMETRY_BATCH = 50;

export const telemetryBatchSchema = z.object({
  events: z.array(telemetryEventSchema).min(1).max(MAX_TELEMETRY_BATCH),
});
