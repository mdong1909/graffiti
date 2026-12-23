/**
 * Conversations: a thread of comments and replies about one subject (a profile, a team, a
 * sketch), the same in any internal Void app. This entry is plain types and functions for the
 * browser and the worker; the tables are in `/schema`, who may do what in `/policy`, reads and
 * writes in `/server`, and the event kinds in `/events`.
 *
 * A subject is `{ kind, id }`, written `<kind>:<id>`: an app registers each kind it comments
 * on, and the conversation's permissions come from that subject's own policy resource.
 */

import { numberFormats } from "../format/format.js";
import { SERVER_CLOCK } from "../time/time.ts";
import type { RegionFormats } from "../time/time.ts";

/** What a conversation is about: a kind the app registered and that thing's id. */
export interface ConversationSubject {
  kind: string;
  id: string;
}

/**
 * A passage of rendered text, kept as its words rather than as offsets into markup the app may
 * render differently later: the text, with each run of whitespace as one space, and which of the
 * text's matches of it the passage is, from 0. A comment about a passage keeps one.
 */
export interface TextQuote {
  text: string;
  occurrence: number;
}

/** Who a conversation is open to: everyone who can see the subject, or only those chosen. */
export type ConversationAudience = "everyone" | "chosen";

/**
 * A conversation's switches. Each audience is everyone (the default) or only the people and
 * teams the owner chose, held as grants on the conversation; `locked` stops new comments and
 * replies and keeps what's there in sight.
 */
export interface ConversationSettings {
  /** Who sees it: everyone who can see the subject, or only the owner and those chosen. */
  visibility: ConversationAudience;
  /** Who starts a comment. */
  commenting: ConversationAudience;
  /** Who replies to one. */
  replying: ConversationAudience;
  locked: boolean;
  /** Whether the owner is told about new comments. */
  notify: boolean;
}

/** The switches the owner changes through `configure`, as its event names them. */
export const CONVERSATION_SETTINGS_FIELDS = [
  "visibility",
  "commenting",
  "replying",
  "locked",
] as const;

export type ConversationSettingsField = (typeof CONVERSATION_SETTINGS_FIELDS)[number];

/** A conversation nobody has changed. */
export const DEFAULT_CONVERSATION_SETTINGS: ConversationSettings = {
  visibility: "everyone",
  commenting: "everyone",
  replying: "everyone",
  locked: false,
  notify: true,
};

/** How much one person may write, and how many reports hide a comment. */
export interface ConversationLimits {
  /** The longest a comment may be, in characters. */
  length: number;
  /** Comments one person may start in an hour, across every conversation. */
  commentsPerHour: number;
  /** Replies one person may write in an hour: more than comments, since a thread is a back and forth. */
  repliesPerHour: number;
  /** Open reports that hide a comment until a moderator looks. */
  reportsToHide: number;
}

export const CONVERSATION_LIMITS: ConversationLimits = {
  length: 2000,
  commentsPerHour: 5,
  repliesPerHour: 20,
  reportsToHide: 2,
};

const KIND = /^[a-z][a-z0-9-]{0,31}$/;
/** Slashes allowed, for a subject inside another, like a sketch in a collection (`void-apps/marks`). */
const ID = /^[A-Za-z0-9._@+-]+(?:\/[A-Za-z0-9._@+-]+)*$/;

/** A subject's key, `<kind>:<id>`: the conversation's id, and what its rows are stored under. */
export function conversationKey(subject: ConversationSubject): string {
  return `${subject.kind}:${subject.id}`;
}

/** The subject a key names, or `null` when it isn't one. */
export function parseConversationKey(key: string): ConversationSubject | null {
  const colon = key.indexOf(":");
  if (colon < 0) {
    return null;
  }
  const kind = key.slice(0, colon);
  const id = key.slice(colon + 1);
  return KIND.test(kind) && id.length <= 128 && ID.test(id) ? { kind, id } : null;
}

/** The id a comment or a reply carries on its page, and the hash that links to it. */
export function commentAnchor(kind: "comment" | "reply", id: string): string {
  return `${kind}-${id}`;
}

/** Comment ids are 20 lowercase hex characters. */
export function isCommentId(id: string): boolean {
  return /^[0-9a-f]{20}$/.test(id);
}

/**
 * A new comment's id. The composer picks it, so the comment it shows while saving is the one
 * the server saves, under the same id.
 */
export function newCommentId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * What's wrong with `markdown` as a comment, in a sentence for the composer, or `null`. Numbers
 * are written the reader's way when the composer passes their `region`.
 */
export function commentProblem(
  markdown: string,
  length = CONVERSATION_LIMITS.length,
  region: Pick<RegionFormats, "numbers"> = SERVER_CLOCK.region,
): string | null {
  const text = markdown.trim();
  if (text.length === 0) {
    return "Write something first.";
  }
  if (text.length > length) {
    return `Keep it under ${numberFormats(region).number(length)} characters.`;
  }
  return null;
}

/** Whether someone who wrote at `recent` (ms) may write again at `now`, `limit` an hour. */
export function underCommentLimit(
  recent: ReadonlyArray<number>,
  now: number,
  limit: number,
): boolean {
  return recent.filter((at) => now - at < 3_600_000).length < limit;
}
