import { viewerFirst } from "@graffiti/shared/reactions.ts";
import type { ReactionGroup, Reactor } from "@graffiti/shared/reactions.ts";

import { parseShortcode } from "./emoji-name.ts";
import { normalizeProfileEmoji } from "./profile-emoji.ts";

/**
 * Reactions: emoji people put on a news story, a comment, or a line of activity. Plain data and
 * pure functions, for browser and worker. Rows live in D1 (`reactions`), one per person, emoji
 * and target; `src/server/reactions/` reads and writes them.
 */

/**
 * What a reaction is on, written as its `target`:
 *
 * - `news:<item id>`, a News story (`news:blog/<slug>`, `news:hub/<anchor>`)
 * - `comment:<comment id>`, a comment or reply in a conversation (`@graffiti/shared/conversations/conversations.ts`)
 * - `graffiti:<event id>`, one of Graffiti's public events
 * - `wiki:<page id>@<ms>`, a wiki edit, at the time of that edit, so the next edit starts fresh
 * - `jira:<key>@<ms>`, an issue opened or resolved, likewise
 */
export type ReactionTarget =
  | { kind: "news"; id: string }
  | { kind: "comment"; id: string }
  | { kind: "graffiti"; id: string }
  | { kind: "wiki"; pageId: string; at: number }
  | { kind: "jira"; key: string; at: number };

/** Longer than any target Graffiti writes. */
export const MAX_TARGET_LENGTH = 200;

const NEWS_ID = /^[a-z]+\/[\w.~-]+$/;
const COMMENT_ID = /^[0-9a-f]{20}$/;
const EVENT_ID = /^[\w:.-]+$/;
const WIKI_PAGE = /^\d{1,20}$/;
const JIRA_KEY = /^[A-Z][A-Z0-9_]{0,19}-\d{1,9}$/;
const AT = /^(0|[1-9]\d{0,15})$/;

/** The target `value` names, or `null` when it isn't one Graffiti writes. */
export function parseReactionTarget(value: string): ReactionTarget | null {
  if (value.length === 0 || value.length > MAX_TARGET_LENGTH) {
    return null;
  }
  const colon = value.indexOf(":");
  if (colon <= 0) {
    return null;
  }
  const kind = value.slice(0, colon);
  const rest = value.slice(colon + 1);
  switch (kind) {
    case "news":
      return NEWS_ID.test(rest) ? { kind, id: rest } : null;
    case "comment":
      return COMMENT_ID.test(rest) ? { kind, id: rest } : null;
    case "graffiti":
      return EVENT_ID.test(rest) ? { kind, id: rest } : null;
    case "wiki":
    case "jira": {
      const at = rest.lastIndexOf("@");
      const id = rest.slice(0, at);
      const time = rest.slice(at + 1);
      if (at <= 0 || !AT.test(time)) {
        return null;
      }
      if (kind === "wiki") {
        return WIKI_PAGE.test(id) ? { kind, pageId: id, at: Number(time) } : null;
      }
      return JIRA_KEY.test(id) ? { kind, key: id, at: Number(time) } : null;
    }
    default:
      return null;
  }
}

/** The target for a reaction on `target`, as `parseReactionTarget` reads it. */
export function reactionTargetKey(target: ReactionTarget): string {
  switch (target.kind) {
    case "wiki":
      return `wiki:${target.pageId}@${target.at}`;
    case "jira":
      return `jira:${target.key}@${target.at}`;
    default:
      return `${target.kind}:${target.id}`;
  }
}

/**
 * The target for a line of activity (`ActivityEvent`, `src/client/home/activity.ts`), or `null`
 * for lines nobody can react to: sources other than Confluence edits, Jira, News stories and
 * Graffiti's own events, and lines with no time to tell one edit from the next. A News line's id
 * is `news:<item id>`, the same target its story takes. A wiki line's id is its page's
 * fate id, `wiki:pages/<id>/`.
 */
export function activityReactionTarget(event: {
  id: string;
  at?: number | string | null | undefined;
}): string | null {
  const colon = event.id.indexOf(":");
  const source = event.id.slice(0, colon);
  const id = event.id.slice(colon + 1);
  const at = typeof event.at === "number" ? Math.trunc(event.at) : null;
  let key: string | null = null;
  if (source === "graffiti") {
    key = `graffiti:${id}`;
  } else if (source === "news") {
    key = `news:${id}`;
  } else if (source === "jira" && at !== null) {
    key = `jira:${id}@${at}`;
  } else if (source === "wiki" && at !== null) {
    const page = /^pages\/(\d+)\/$/.exec(id)?.[1];
    key = page ? `wiki:${page}@${at}` : null;
  }
  return key && parseReactionTarget(key) ? key : null;
}

/**
 * The emoji to store for `input`: one real emoji as Unicode recommends it (as a profile emoji is
 * stored), or a company emoji's `:name:`, which the server checks exists. `null` for anything else.
 */
export function normalizeReactionEmoji(input: string): string | null {
  const shortcode = parseShortcode(input.trim());
  return shortcode ? `:${shortcode}:` : normalizeProfileEmoji(input);
}

/** Different emoji one person may put on one thing. */
export const MAX_EMOJI_PER_PERSON = 10;

/** Different emoji one thing may gather, so a row of chips stays a row. */
export const MAX_EMOJI_PER_TARGET = 30;

/** One stored reaction. */
export type ReactionRow = { emoji: string; username: string; name: string; at: number };

// The shapes the chips draw, and the helpers for them, are `@graffiti/shared/reactions.ts`'s.

/**
 * Rows folded into one group per emoji, in the order each emoji was first used, people in the
 * order they reacted. Lowercase usernames compare equal.
 */
export function groupReactions(
  rows: ReadonlyArray<ReactionRow>,
  viewer: string | null,
): Array<ReactionGroup> {
  const me = viewer?.toLowerCase() ?? null;
  const groups = new Map<string, ReactionGroup & { first: number }>();
  for (const row of [...rows].sort((a, b) => a.at - b.at || a.username.localeCompare(b.username))) {
    const group = groups.get(row.emoji) ?? {
      emoji: row.emoji,
      count: 0,
      mine: false,
      people: [],
      first: row.at,
    };
    group.count++;
    group.people.push({ username: row.username, name: row.name });
    group.mine ||= row.username.toLowerCase() === me;
    groups.set(row.emoji, group);
  }
  return [...groups.values()].map(({ first: _, ...group }) => group);
}

/**
 * Whether `username` may add `emoji` to a target holding `rows`: refused once they've used
 * `MAX_EMOJI_PER_PERSON` different emoji on it, or it holds `MAX_EMOJI_PER_TARGET` and this
 * would be another. Adding one already there for someone else is always fine under the first.
 */
export function canAddReaction(
  rows: ReadonlyArray<Pick<ReactionRow, "emoji" | "username">>,
  username: string,
  emoji: string,
): boolean {
  const me = username.toLowerCase();
  const mine = new Set(
    rows.flatMap((row) => (row.username.toLowerCase() === me ? [row.emoji] : [])),
  );
  if (mine.has(emoji)) {
    return true;
  }
  if (mine.size >= MAX_EMOJI_PER_PERSON) {
    return false;
  }
  const all = new Set(rows.map((row) => row.emoji));
  return all.has(emoji) || all.size < MAX_EMOJI_PER_TARGET;
}

/** Everyone who reacted at all, once each, the viewer first and then in the order they first did. */
export function reactorsOf(
  groups: ReadonlyArray<ReactionGroup>,
  viewer: string | null,
): Array<Reactor> {
  const people = new Map<string, Reactor>();
  for (const group of groups) {
    for (const person of group.people) {
      const key = person.username.toLowerCase();
      if (!people.has(key)) {
        people.set(key, person);
      }
    }
  }
  return viewerFirst([...people.values()], viewer);
}
