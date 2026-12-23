import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { BaseTool, ToolCopy } from "@graffiti/shell/index.ts";
import type { RouteUrl } from "void/routes";

import type { PromptedServiceId } from "../shared/access-services.ts";
import type { SearchFilterKind } from "../shared/search.ts";
import type { ServiceId } from "../shared/services/index.generated.ts";
import type { ToolCategoryId } from "./categories.ts";
import type { OutsideAppOrigin } from "./outside-apps.ts";

/**
 * A Graffiti tool: `@graffiti/shell/index.ts`'s fields, with routes typed to Graffiti's pages and the search
 * and bell sources only Graffiti has.
 */
export interface Tool extends BaseTool {
  /**
   * Where the tool opens from the sidebar, search, and its tile: its landing page, or an outside
   * app's own site (`OUTSIDE_APPS`), which opens in a new tab like any other site.
   */
  href?: RouteUrl | OutsideAppOrigin;
  /** The tool's color, a Mantine color name, for its tile, marks, header icon, and sidebar entry. */
  color: ToolColor;
  /** The section All tools lists it under (`toolCategories()`). */
  category: ToolCategoryId;
  /**
   * The services its pages read (`src/shared/services/`), `[]` for Graffiti's own data and for
   * tools that only gather other tools' sources (Feed, Search). The header shows them on every
   * page of the tool, with Connect for any the viewer hasn't connected, and its search's
   * `services` are among them.
   */
  services: ReadonlyArray<ServiceId>;
  /**
   * Adds this tool's records to the search box. The search itself lives in a
   * `search.server.ts` beside this file, exporting `defineSearchSource(...)`.
   */
  search?: ToolSearch;
  /**
   * Adds what happened to the viewer in this tool to the header's bell. The source lives in a
   * `notifications.server.ts` beside this file, exporting `defineNotificationSource(...)`.
   */
  notifications?: ToolNotifications;
}

export interface ToolSearch {
  /** The tool's records together, e.g. "People": the filter on the search page. */
  label: ToolCopy;
  /**
   * The services its search reads (`src/shared/services/`), `[]` for Graffiti's own data. What
   * docs/integrations.md lists as each service's search coverage; `search.server.ts` checking
   * access to a service it doesn't name fails a test.
   */
  services: ReadonlyArray<ServiceId>;
  /** What one result is, labeling each row in mixed results, e.g. "Person". */
  noun: ToolCopy;
  /** Shortest query worth sending to the source. Defaults to 2. */
  minQueryLength?: number;
  /**
   * What one result is, for CLIs reading `/api/search`: "service", "page". Results about a
   * person or team say so themselves; anything else defaults to "entity".
   */
  kind?: string;
  /**
   * The kinds of filter its search narrows to (`SEARCH_FILTER_KINDS`), handled in
   * `search.server.ts`: a page declaring one searches this tool, and `/api/search` refuses others.
   */
  filters?: ReadonlyArray<SearchFilterKind>;
  /**
   * A deeper search the tool's own page runs, too slow for search as you type (Chat's
   * messages). While the header's search is scoped to the tool, it's offered under the results
   * and opens `href(query)`.
   */
  pageSearch?: {
    /** What it searches, "Search messages": the row reads `Search messages for “…”`. */
    title: ToolCopy;
    subtitle?: ToolCopy;
    href: (query: string) => RouteUrl;
  };
}

export interface ToolNotifications {
  /**
   * The Access service the source reads as the viewer, if any. While it isn't connected the
   * bell asks to connect it in its dropdown and leaves the source out.
   */
  service?: PromptedServiceId;
  /** What the bell's prompt says connecting `service` brings, in place of its own prompt. */
  connectPrompt?: ToolCopy;
  /**
   * The service the source reads, which names it when it can't be read ("GitLab is down"):
   * `service` by default. Set it where the source reads a service people don't connect through
   * Access, like Code reading GitLab. Without either, the row names the tool.
   */
  reads?: ServiceId;
  /** Set when only admins ever get its items, so nobody else sees the tool listed in the Inbox. */
  adminsOnly?: boolean;
}

/** A tool with a fixed entry-point route that can appear in sidebar and search navigation. */
export interface NavTool extends Tool {
  href: RouteUrl | OutsideAppOrigin;
}

/** Identity helper that type-checks a tool descriptor in `src/tools/<slug>/tool.ts`. */
export function defineTool<T extends Tool>(tool: T): T {
  return tool;
}
