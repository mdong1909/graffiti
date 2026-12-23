import { FEED_SOURCE_GROUPS } from "./defineFeedSource.ts";
import type { FeedLoaderScope, FeedSourceDefinition, SourceLook } from "./defineFeedSource.ts";

/**
 * Every feed source the tools declare: `src/tools/<tool>/feed-source.ts`, or
 * `<name>.feed-source.ts` for a tool with several. Adding a file adds the source everywhere:
 * the Sources menu, its lines' looks, and its connect prompts. Its loaders are found the same
 * way on the server (`src/server/fate/feed-lines.ts`).
 */
const modules = import.meta.glob<FeedSourceDefinition>(
  ["../*/feed-source.ts", "../*/*.feed-source.ts"],
  { eager: true, import: "default" },
);

/** Sources in the Sources menu's order: by heading, then by label. */
export function orderFeedSources(
  sources: ReadonlyArray<FeedSourceDefinition>,
): Array<FeedSourceDefinition> {
  return [...sources].sort(
    (a, b) =>
      FEED_SOURCE_GROUPS.indexOf(a.group) - FEED_SOURCE_GROUPS.indexOf(b.group) ||
      a.label().localeCompare(b.label()),
  );
}

/**
 * Every source, by heading, then by id. Labels are worded only when shown, so this list doesn't
 * sort by them; `orderFeedSources` puts it in the Sources menu's order.
 */
export const FEED_SOURCE_LIST: ReadonlyArray<FeedSourceDefinition> = Object.values(modules).sort(
  (a, b) =>
    FEED_SOURCE_GROUPS.indexOf(a.group) - FEED_SOURCE_GROUPS.indexOf(b.group) ||
    a.id.localeCompare(b.id),
);

const BY_ID = new Map(FEED_SOURCE_LIST.map((source) => [source.id, source]));

/** The source with `id`, or null for none. */
export function feedSource(id: string): FeedSourceDefinition | null {
  return BY_ID.get(id) ?? null;
}

/** Each key a line may carry in `source` (a source's id, or one of its looks), to its source. */
const BY_LINE_KEY = new Map(
  FEED_SOURCE_LIST.flatMap((source) => [
    [source.id, source] as const,
    ...Object.keys(source.looks ?? {}).map((key) => [key, source] as const),
  ]),
);

/** The source a line belongs to, from the key in its `source`; null for one no source declares. */
export function sourceOfLine(key: string): FeedSourceDefinition | null {
  return BY_LINE_KEY.get(key) ?? null;
}

/** Every look a line can take, by its key: each source's own, and the extra ones it declares. */
export const FEED_LOOKS: ReadonlyMap<string, SourceLook> = new Map(
  FEED_SOURCE_LIST.flatMap((source) => [
    [source.id, { label: source.label, icon: source.icon, color: source.color }] as const,
    ...Object.entries(source.looks ?? {}),
  ]),
);

/**
 * The scope a `FeedLines` record was read for, from its id (`<source>@company`,
 * `<source>@person:<username>`, `<source>@team:<slug>`); null for an id of no known shape.
 */
export function feedLinesScope(id: string): FeedLoaderScope | null {
  const owner = id.slice(id.indexOf("@") + 1);
  if (owner === "company") {
    return "company";
  }
  if (owner.startsWith("person:")) {
    return "person";
  }
  return owner.startsWith("team:") ? "team" : null;
}
