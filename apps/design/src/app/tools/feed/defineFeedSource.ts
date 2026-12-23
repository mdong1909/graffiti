import type { ToolColor } from "@graffiti/shared/theme/color.ts";
import type { Icon } from "@phosphor-icons/react";

import type { PromptedServiceId } from "../../shared/access-services.ts";
import type { ConnectionId } from "../../shared/connections.ts";
import type { ServiceId } from "../../shared/services/index.generated.ts";

/** The Sources menu's headings, in order. */
export const FEED_SOURCE_GROUPS = ["Company", "Work", "Production"] as const;

export type FeedSourceGroup = (typeof FEED_SOURCE_GROUPS)[number];

/** Whose lines a loader reads: everyone's, one person's, or one team's. */
export type FeedLoaderScope = "company" | "person" | "team";

/** What the viewer connects before a loader can read its lines. */
export type FeedNeeds = {
  services: ReadonlyArray<PromptedServiceId>;
  connections: ReadonlyArray<ConnectionId>;
};

/** How a line looks: what its source is called, its icon, and its color. */
export interface SourceLook {
  /** What its source is called, worded when it's shown rather than as its module loads. */
  label: () => string;
  icon: Icon;
  color: ToolColor;
}

/**
 * One source of the company-wide feed and of people's and teams' Activity, declared once in its
 * tool's folder as the default export of `feed-source.ts` (or `<name>.feed-source.ts` when a tool
 * has more than one). Its loaders are beside it in `feed-source.server.ts`
 * (`defineFeedLoaders`). Plain data the browser and the worker both read: the Sources menu, the
 * lines' looks, and which services to prompt for all come from here.
 */
export type FeedSourceDefinition = SourceLook & {
  /** Its id, in /feed's address (`?source=`) and on each of its lines (`ActivityEvent.source`). */
  id: string;
  /** The Sources menu heading it's listed under. */
  group: FeedSourceGroup;
  /**
   * Who /feed offers it for: `everyone` only (incidents, which no one person does), only a
   * `person-or-team` (sources searched as the viewer for each person, like Jira), only a `team`
   * (things a team owns rather than anyone does, like alerts on its services), or `both`
   * (a company-wide source whose lines say who did them, narrowed to the people picked).
   */
  offered: "everyone" | "person-or-team" | "team" | "both";
  /**
   * Whose answer it is. `shared`: one answer for everyone, read on `HomeFeed`'s live shard;
   * a write that changes it calls `pushFeedSources()`. `viewer`: read as each viewer, through
   * a `scope: "viewer"` cache, and never pushed.
   */
  read: "shared" | "viewer";
  /** The service its lines are read through, which the viewer connects; prompted for when not. */
  service?: PromptedServiceId;
  /**
   * The account its lines are read with, for a source that reads through a connection (GitLab)
   * rather than an Access service; its loader answering `null` shows that connection's prompt.
   */
  connection?: ConnectionId;
  /**
   * What a scope's loader needs when it isn't `service` and `connection`, replacing them for that
   * scope: change requests are read from Jira company-wide but from the Changelog for a person or
   * team. Its loader answering `null` prompts for these.
   */
  needs?: Partial<Record<FeedLoaderScope, Partial<FeedNeeds>>>;
  /**
   * Services its lines come from that the viewer needn't connect, because Graffiti reads them as
   * itself (public GitHub, through Graffiti's GitHub App). Counted as their activity coverage in
   * docs/integrations.md; never prompted for.
   */
  reads?: ReadonlyArray<ServiceId>;
  /**
   * Looks of its own for some of its lines, by the key a line puts in `source` instead of the
   * source's id: Graffiti's events take their tool's look (`emoji`, `admin`).
   */
  looks?: Record<string, SourceLook>;
  /**
   * Folds a day's lines into one when more than one falls on it, saying how many: "12 people
   * joined {target}", a sentence for a count (`@graffiti/shared/lines/lineSentence.ts`). For sources
   * with a line per person in a crowd, like new people.
   */
  foldDay?: { sentence: (count: number) => string; target: string };
};

export function defineFeedSource(definition: FeedSourceDefinition): FeedSourceDefinition {
  return definition;
}

/** What `source`'s loader for `scope` needs the viewer to connect. */
export function feedNeeds(source: FeedSourceDefinition, scope: FeedLoaderScope): FeedNeeds {
  const own = source.needs?.[scope];
  return own
    ? { services: own.services ?? [], connections: own.connections ?? [] }
    : {
        services: source.service ? [source.service] : [],
        connections: source.connection ? [source.connection] : [],
      };
}

/**
 * Every service `source` reads in any scope: its `service` or `connection`, whatever a scope's
 * `needs` names, and what it `reads` as Graffiti. What docs/integrations.md lists as each service's activity coverage.
 */
export function feedSourceServices(source: FeedSourceDefinition): Array<ServiceId> {
  const scopes: ReadonlyArray<FeedLoaderScope> = ["company", "person", "team"];
  const found = new Set<ServiceId>(source.reads);
  for (const scope of scopes) {
    const { services, connections } = feedNeeds(source, scope);
    for (const id of [...services, ...connections]) {
      found.add(id);
    }
  }
  return [...found];
}
