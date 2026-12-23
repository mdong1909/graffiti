import { searchedSources as searchedOf } from "@graffiti/shared/shell/search/index.ts";
import { toolColorVars } from "@graffiti/shared/theme/color.ts";
import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import {
  compareTools,
  pageTool,
  searchTools as matchTools,
  toolSlug,
} from "@graffiti/shell/index.ts";
import type { ComingSoon, SidebarPosition, ToolCopy } from "@graffiti/shell/index.ts";
import { AppWindowIcon, SwatchesIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import type { SearchFilterKind } from "../shared/search.ts";
import { defineTool } from "./define.ts";
import type { NavTool, Tool } from "./define.ts";
import { OUTSIDE_APPS, isOutsideAppOrigin } from "./outside-apps.ts";
import type { OutsideApp } from "./outside-apps.ts";

export { defineTool, toolColorVars };
export type { ComingSoon, NavTool, SidebarPosition, Tool, ToolColor };

/**
 * An outside app as a tool: listed wherever tools are, its link opening the app's own site. It
 * has no page in Graffiti, so it never matches the page being shown or a recent visit.
 */
function outsideAppTool(app: OutsideApp): NavTool {
  if (!isOutsideAppOrigin(app.origin)) {
    throw new Error(`A Void app's tool links to its https origin: ${app.origin}`);
  }
  return defineTool({
    // Its name and sentence are the product's own, never translated.
    name: () => app.name,
    description: () => app.description,
    href: app.origin,
    icon: AppWindowIcon,
    color: app.color,
    category: "work",
    services: [],
  });
}

/** Every tool by its slug: a folder under `src/tools/`, or an outside app's id. */
const toolsBySlug = {
  ...Object.fromEntries(
    Object.entries(import.meta.glob<Tool>("./*/tool.ts", { eager: true, import: "default" })).map(
      ([path, tool]) => [toolSlug(path), tool],
    ),
  ),
  ...Object.fromEntries(OUTSIDE_APPS.map((app) => [app.id, outsideAppTool(app)])),
} satisfies Record<string, Tool>;

/**
 * Every tool, sorted by name in the reader's language: each `src/tools/<slug>/tool.ts`, and each
 * outside app (`OUTSIDE_APPS`). To register a new tool, add a `tool.ts` exporting
 * `defineTool(...)` inside its folder under `src/tools/`. It words each name, so call it when a
 * list is shown, never as a module loads.
 */
export function tools(): Array<Tool> {
  return Object.values(toolsBySlug).sort(compareTools);
}

/** The tool in `src/tools/<slug>/`, by its folder name, or the outside app with that id. */
export function toolForSlug(slug: string): Tool | null {
  return toolsBySlug[slug] ?? null;
}

/**
 * What marks a notification's source (`Notification.source`): the tool in `src/tools/<source>/`,
 * or the outside app it came from.
 */
export function notificationSource(source: string): Pick<Tool, "name" | "icon" | "color"> | null {
  return toolForSlug(source);
}

/** Tools that have a fixed landing route and appear in the sidebar and quick-jump search. */
export function navTools(): Array<NavTool> {
  return tools().filter((tool): tool is NavTool => tool.href !== undefined);
}

/** Non-tool site destinations that still appear in search and page navigation. */
export const PLAYGROUND_NAV: NavTool = defineTool({
  name: () => "Graffiti UI",
  description: () => "Graffiti’s shared components and theme in every state.",
  href: "/ui",
  icon: SwatchesIcon,
  color: "plum",
  category: "knowledge",
  services: [],
  keywords: ["playground", "theme", "mantine", "components", "colors", "ui", "design"],
  sidebar: "hidden",
});

/** Site pages that aren't tools but still show in search, the header, and recent visits. */
export const SITE_PAGES: Array<NavTool> = [PLAYGROUND_NAV];

/**
 * The tool or site page at `href`. It looks without sorting, so nothing is worded: for checks
 * that run as a module loads, or often.
 */
export function navToolAt(href: string): NavTool | undefined {
  return [...Object.values(toolsBySlug), ...SITE_PAGES].find(
    (tool): tool is NavTool => tool.href === href,
  );
}

/** The folder names of the tools that set `setting`, alphabetically, wording nothing. */
export function toolSlugsWith(setting: "search" | "notifications"): Array<string> {
  return Object.entries(toolsBySlug)
    .flatMap(([slug, tool]) => (tool[setting] ? [slug] : []))
    .sort();
}

export function searchItems(): Array<NavTool> {
  return [...navTools(), ...SITE_PAGES];
}

/**
 * Tools and site pages whose name, description or keywords contain `query`. When it is blank, every
 * tool but those hidden from the sidebar, which only turn up when searched for.
 */
export function searchTools(query: string): Array<NavTool> {
  return matchTools(searchItems(), query);
}

/** A tool whose records the search box looks up on the server via `/api/search/<id>`. */
export interface RemoteSearchSource {
  /** The tool's folder name under `src/tools/`. */
  id: string;
  label: ToolCopy;
  noun: ToolCopy;
  icon: Icon;
  minQueryLength: number;
  /** What one result is, for `/api/search`; see `ToolSearch.kind`. */
  kind: string;
  /** The tool it searches, whose pages scope search to it. */
  tool: Tool;
  /** The kinds of filter it narrows to. */
  filters: ReadonlyArray<SearchFilterKind>;
}

/** Tools that set `search`, in the order their groups appear below the tool matches. */
export function remoteSearchSources(): Array<RemoteSearchSource> {
  return Object.entries(toolsBySlug)
    .flatMap(([slug, tool]) =>
      tool.search
        ? [
            {
              id: slug,
              label: tool.search.label,
              noun: tool.search.noun,
              icon: tool.icon,
              minQueryLength: tool.search.minQueryLength ?? 2,
              kind: tool.search.kind ?? "entity",
              tool,
              filters: tool.search.filters ?? [],
            },
          ]
        : [],
    )
    .sort((a, b) => a.label().localeCompare(b.label()));
}

/** A tool whose notification source the bell reads through `Viewer.notifications`. */
export interface NotificationSourceTool {
  /** The tool's folder name under `src/tools/`, which its items name as their `source`. */
  id: string;
  tool: Tool & { notifications: NonNullable<Tool["notifications"]> };
}

/** Tools that set `notifications`, by name. */
export function notificationSources(): Array<NotificationSourceTool> {
  return Object.entries(toolsBySlug)
    .flatMap(([slug, tool]) =>
      tool.notifications
        ? [
            {
              id: slug,
              tool: { ...tool, notifications: tool.notifications },
            },
          ]
        : [],
    )
    .sort((a, b) => a.tool.name().localeCompare(b.tool.name()));
}

/** Tools shown in the bottom section of the sidebar. */
export function sidebarBottomTools(): Array<NavTool> {
  return searchItems().filter((tool) => tool.sidebar === "bottom");
}

/**
 * The tool or site page a page belongs to, or null on the homepage and pages of no tool. Pass the
 * page Void matched: `useShownPage()` in the chrome, `useRouter().page`, or `matchPage(href)`
 * (from `@void/react` in the browser, from `void` on the server) for any other address.
 */
export function toolForPage(page: { pattern: string } | null): Tool | null {
  return page ? pageTool([...tools(), ...SITE_PAGES], page.pattern) : null;
}

/** The search source with this id, e.g. from the search page's `?in=`. */
export function getRemoteSearchSource(id: string | null | undefined): RemoteSearchSource | null {
  return remoteSearchSources().find((source) => source.id === id) ?? null;
}

/**
 * The sources a search runs on: the scope's source, every source taking its filter's kind when
 * it has no source of its own, or every source without a scope.
 */
export function searchedSources(
  scope: { source: string | null; filter: { kind: SearchFilterKind } | null } | null,
): Array<RemoteSearchSource> {
  return searchedOf(remoteSearchSources(), scope);
}

/**
 * The search source a page belongs to, which search is scoped to there: the wiki on a wiki
 * page, people on a profile. On the search page, whichever it is filtered to.
 */
export function getPageSearchSource({
  url,
  page,
}: {
  url: URL;
  page: { pattern: string } | null;
}): RemoteSearchSource | null {
  if (url.pathname === "/search") {
    return getRemoteSearchSource(url.searchParams.get("in"));
  }
  const tool = toolForPage(page);
  return remoteSearchSources().find((source) => source.tool === tool) ?? null;
}

/** Accessible name for every search box; deliberately generic so adding sources never changes it. */
export const SEARCH_LABEL = "Search Graffiti";

export const SEARCH_PLACEHOLDER = `${SEARCH_LABEL}…`;
