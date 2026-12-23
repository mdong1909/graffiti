import { LINE_ACTOR, LINE_TARGET } from "@graffiti/shared/lines/lineSentence.ts";
import { NewspaperIcon, RssSimpleIcon } from "@phosphor-icons/react";
import { fbs } from "fbtee";

import type { PromptedServiceId } from "../../shared/access-services.ts";
import type { GraffitiEvent } from "../../shared/events.ts";
import { getCloudflareUsername } from "../../shared/user.ts";
import type { SourceLook } from "../../tools/feed/defineFeedSource.ts";
import graffitiFeedSource from "../../tools/feed/feed-source.ts";
import { FEED_LOOKS, sourceOfLine } from "../../tools/feed/feedSources.ts";
import { jiraActivityLine } from "../../tools/jira/activity.ts";
import type { JiraActivity } from "../../tools/jira/activity.ts";
import { CONCEPTS } from "../concepts.ts";
import type { PersonLike, PersonRef } from "../identity/person.ts";
import { serviceLook } from "../services/serviceLook.ts";

export type { SourceLook } from "../../tools/feed/defineFeedSource.ts";

/**
 * Every look a line can take, by the key in its `source`: each feed source's (declared with
 * `defineFeedSource` in its tool's folder), and the few lines that aren't from a feed source
 * (the homepage's mock merge requests, News's own rows).
 */
export const ACTIVITY_SOURCES: ReadonlyMap<string, SourceLook> = new Map([
  ...FEED_LOOKS,
  [
    "mr",
    {
      label: () => serviceLook("gitlab").name,
      icon: CONCEPTS.mergeRequest.icon,
      color: CONCEPTS.mergeRequest.color,
    },
  ],
  [
    "merged",
    {
      label: () => serviceLook("gitlab").name,
      icon: CONCEPTS.merged.icon,
      color: CONCEPTS.merged.color,
    },
  ],
  ["blog", { label: () => "Company blog", icon: RssSimpleIcon, color: "orange" }],
  ["internal", { label: () => "Internal news", icon: NewspaperIcon, color: "cyan" }],
]);

/** The tools whose events take their own look rather than Graffiti's. */
const GRAFFITI_TOOL_LOOKS = new Set(Object.keys(graffitiFeedSource.looks ?? {}));

/** How a line from `source` looks; Graffiti's look for a key nothing declares. */
export function lookOf(source: string): SourceLook {
  return ACTIVITY_SOURCES.get(source) ?? ACTIVITY_SOURCES.get("graffiti") ?? FALLBACK_LOOK;
}

const FALLBACK_LOOK: SourceLook = { label: () => "Graffiti", icon: NewspaperIcon, color: "plum" };

/** Something someone did, as `ActivityLine` shows it. */
export interface ActivityEvent {
  id: string;
  /** Its feed source's id, or one of that source's `looks`; picks its icon and color. */
  source: string;
  /** Who did it. */
  person: string;
  /** Their photo: a fate ref, or plain data; their initials from `person` when left out. */
  avatar?: PersonRef | PersonLike | null;
  /**
   * What they did, as one translated sentence with `{actor}` and `{target}` where who and what
   * go (`@graffiti/shared/lines/lineSentence.ts`): "{actor} edited {target}". With no `{actor}`, a
   * sentence of its own.
   */
  sentence: string;
  /**
   * The sentence without who did it, for a list of one person's own lines ("Edited {target}").
   * Without it, such a list names them.
   */
  own?: string | undefined;
  /** The page, merge request or issue. */
  target: string;
  /** Where the target opens: a Graffiti path or another service's URL. */
  href?: string | undefined;
  /** When, in ms since the epoch, shown as how long ago once the browser's clock is known. */
  at?: number | null | undefined;
  /** Only its day is known, so `at` is noon UTC on it and the line never says a time of day. */
  dayOnly?: boolean | undefined;
  /** How many events this line stands for, when a burst was folded into it (`foldBursts`). */
  count?: number;
  /** The events folded into this line after it, oldest last, for a list that can open it. */
  folded?: Array<ActivityEvent>;
  /**
   * `person` names a source rather than someone ("Workers", "P1 incident"), so the line leads
   * with the source's icon instead of a photo, and nobody's profile is linked.
   */
  bySource?: boolean;
}

/** Who a feed source's line names, by name and username or email, before fate makes a `Person`. */
export interface FeedPerson {
  name: string;
  email: string | null;
  username?: string | null | undefined;
}

/** An `ActivityEvent` with only plain data, so it travels as JSON, and nothing folded yet. */
export type FeedLineWith<Who> = Omit<ActivityEvent, "avatar" | "count" | "folded"> & {
  avatar?: Who | null;
};

/**
 * A line as a feed source's loader returns it (`defineFeedLoaders`): its person as the source
 * names them, which `FeedLines.lines` turns into a `Person` record (`feedLineRecord`).
 */
export type FeedSourceLine = FeedLineWith<FeedPerson>;

/** The service a line from `source` is read through, if the viewer connects one for it. */
function serviceOf(source: string): PromptedServiceId | undefined {
  return sourceOfLine(source)?.service;
}

/**
 * Events from several sources as one list, newest first, at most `limit` long. Events without
 * a time go last, in the order they came. Events read through a service in `unconnected` are
 * left out before the list is cut, so a disconnected source doesn't leave it short, and so are
 * events from before `since`: a source that returns its last few, however old, doesn't put an
 * edit from years ago in a list of the last two weeks.
 */
export function mergeActivity(
  lists: ReadonlyArray<ReadonlyArray<ActivityEvent>>,
  limit: number,
  unconnected: ReadonlyArray<PromptedServiceId> = [],
  since?: number,
): Array<ActivityEvent> {
  return lists
    .flat()
    .filter((event) => {
      const service = serviceOf(event.source);
      return (
        (!service || !unconnected.includes(service)) &&
        (since === undefined || typeof event.at !== "number" || event.at >= since)
      );
    })
    .map((event, index) => ({ event, index }))
    .sort((a, b) => (b.event.at ?? -Infinity) - (a.event.at ?? -Infinity) || a.index - b.index)
    .slice(0, limit)
    .map(({ event }) => event);
}

/** How far back activity lists go, as their empty state says ("Nothing in the last two weeks"). */
export const ACTIVITY_WINDOW_MS = 14 * 24 * 60 * 60_000;

/** Events by one person from one source within this long of each other fold into one line. */
const BURST_MS = 60 * 60_000;

/**
 * Runs of events, newest first, by the same person from the same source within an hour of
 * each other, folded into the run's newest event with `count` saying how many it stands for
 * and `folded` holding the rest, so three renames in a row take one line. Lines by a source
 * (two incidents, two changelog entries for one product) are separate things and never fold.
 */
export function foldBursts(events: ReadonlyArray<ActivityEvent>): Array<ActivityEvent> {
  const folded: Array<ActivityEvent> = [];
  let previous: ActivityEvent | null = null;
  for (const event of events) {
    const last = folded.at(-1);
    if (
      last &&
      previous &&
      !event.bySource &&
      !last.bySource &&
      last.person === event.person &&
      last.source === event.source &&
      typeof previous.at === "number" &&
      typeof event.at === "number" &&
      previous.at - event.at <= BURST_MS
    ) {
      folded[folded.length - 1] = {
        ...last,
        count: (last.count ?? 1) + 1,
        folded: [...(last.folded ?? []), event],
      };
    } else {
      folded.push(event);
    }
    previous = event;
  }
  return folded;
}

/**
 * What a folded burst adds after its target, in words: "7 times" when every event in it did the
 * same thing to the same target ("edited Example page 7 times"), otherwise "and 6 more". Null
 * for a line that folds nothing, and for a line by a source, which says how many itself ("12
 * people joined").
 */
export function burstWords(
  event: Pick<ActivityEvent, "count" | "folded" | "sentence" | "target" | "bySource">,
): string | null {
  const count = event.count ?? 1;
  if (count < 2 || event.bySource) {
    return null;
  }
  const folded = event.folded ?? [];
  const repeated =
    folded.length === count - 1 &&
    folded.every((other) => other.sentence === event.sentence && other.target === event.target);
  return repeated ? `${count} times` : `and ${count - 1} more`;
}

/**
 * Whose profile an event's person is, from their photo's data: a person record's id, a known
 * username, or a Cloudflare address. Null for Graffiti's own jobs and people outside Cloudflare.
 */
export function activityUsername(event: Pick<ActivityEvent, "avatar" | "bySource">): string | null {
  const avatar = event.avatar;
  if (!avatar || event.bySource) {
    return null;
  }
  // Plain data has a name; a person record's id is their username.
  if ("name" in avatar) {
    return avatar.username || getCloudflareUsername(avatar.email);
  }
  return String(avatar.id);
}

/** How many events You and Your team list unless the viewer picks another count. */
export const ACTIVITY_SHOWN = 4;

/** What people did in Jira, as events, each with its key before its title and opening in Jira. */
export function jiraEvents(
  items: ReadonlyArray<JiraActivity> | null | undefined,
): Array<FeedSourceLine> {
  return (items ?? []).map((item) => ({
    id: `jira:${item.key}`,
    source: "jira",
    person: item.person.name,
    avatar: { name: item.person.name, email: null, username: item.person.username },
    ...jiraActivityLine(item.action),
    target: `${item.key} ${item.title}`,
    href: item.url,
    at: item.at,
  }));
}

/**
 * Look keys for event kinds named for something other than their look: settings change in Admin,
 * and News's own source already has the key `news`.
 */
const GRAFFITI_EVENT_LOOK_KEYS: ReadonlyMap<string, string> = new Map([
  ["settings", "admin"],
  ["news", "news-story"],
]);

/** The look of a Graffiti tool's events: its own where the Graffiti source declares one, else Graffiti's. */
function graffitiSource(tool: string): string {
  const key = GRAFFITI_EVENT_LOOK_KEYS.get(tool) ?? tool;
  return GRAFFITI_TOOL_LOOKS.has(key) ? key : "graffiti";
}

/** What `graffitiActivity` reads of an event: its line, and who did it by name and as `Who`. */
export type GraffitiActivityEvent<Who> = Pick<
  GraffitiEvent,
  "id" | "tool" | "at" | "actorName" | "sentence" | "own" | "target" | "href"
> & { actor: Who | null };

/**
 * Events from Graffiti's own event log as activity, each marked with its tool, so they weave
 * into a feed beside the outside sources through `mergeActivity`. Each line's person is the
 * event's actor as given: as the log names them for a feed source, and as their `Person` where
 * fate returned the events.
 */
export function graffitiActivity<Who>(
  events: ReadonlyArray<GraffitiActivityEvent<Who>> | null | undefined,
): Array<FeedLineWith<Who>> {
  return (events ?? []).map((event) => ({
    id: `graffiti:${event.id}`,
    source: graffitiSource(event.tool),
    person: event.actorName ?? "Graffiti",
    avatar: event.actor,
    sentence: event.sentence,
    own: event.own ?? undefined,
    target: event.target,
    href: event.href ?? undefined,
    at: event.at,
  }));
}

/** How many events a profile's or team page's Activity feed lists. */
export const FEED_SHOWN = 10;

/** How many events the Activity panel lists. */
export const HOME_ACTIVITY_SHOWN = 8;

/** How many of the newest events the header's ticker cycles through. */
export const TICKER_SHOWN = 6;

/** A wiki page someone edited, as an activity list has it. */
export interface WikiEdit {
  id: string;
  title: string;
  updatedAt: number | null;
  editedBy?: { name: string } | null;
  editor?: PersonRef | PersonLike | null;
}

/** Wiki pages edited, as events; `by` names who edited them when the pages don't say. */
export function wikiEditEvents(
  pages: ReadonlyArray<WikiEdit>,
  by?: { name: string; avatar?: PersonRef | PersonLike | null },
): Array<ActivityEvent> {
  return pages.map((page) => ({
    id: `wiki:${page.id}`,
    source: "wiki",
    person: by?.name ?? page.editedBy?.name ?? "Someone",
    avatar: by ? (by.avatar ?? null) : (page.editor ?? null),
    sentence: fbs(
      [fbs.param("person", LINE_ACTOR), " edited ", fbs.param("page", LINE_TARGET)],
      "Activity line: someone edited a wiki page, like Ana edited Onboarding checklist",
    ),
    own: fbs(
      ["Edited ", fbs.param("page", LINE_TARGET)],
      "Activity line about editing a wiki page, in a list that already names who did it",
    ),
    target: page.title,
    href: `/wiki/${page.id}`,
    at: page.updatedAt,
  }));
}

/**
 * An activity feed: several sources' events, newest first, at most `limit` long, bursts folded.
 * Each thing appears once, at its newest. Sources behind a service in `unconnected` are left out,
 * and so is anything from before `since`, before the list is cut.
 */
export function feedActivity(
  lists: ReadonlyArray<ReadonlyArray<ActivityEvent>>,
  limit: number,
  unconnected: ReadonlyArray<PromptedServiceId> = [],
  since?: number,
): Array<ActivityEvent> {
  const seen = new Set<string>();
  return foldBursts(
    mergeActivity(lists, Number.POSITIVE_INFINITY, unconnected, since).filter((event) => {
      if (seen.has(event.id)) {
        return false;
      }
      seen.add(event.id);
      return true;
    }),
  ).slice(0, limit);
}
