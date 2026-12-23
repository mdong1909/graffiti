import { commentAnchor } from "@graffiti/shared/conversations/conversations.ts";
import type { ConversationAudience } from "@graffiti/shared/conversations/conversations.ts";

import type { ConversationDensity } from "./look.ts";

/** Past this many replies a thread folds, showing its latest `SHOWN_FOLDED`. */
export const FOLD_PAST = 3;
export const SHOWN_FOLDED = 2;

/**
 * How many of a thread's replies (oldest first) fold away under "Show N earlier replies": all
 * but the latest `SHOWN_FOLDED` once there are more than `FOLD_PAST`, every one in a compact
 * conversation (which folds replies to a count), and none in the margin (whose one thread is all
 * it holds), unless the reader opened the fold or the address names a reply it would hide.
 */
export function foldedReplies(
  ids: ReadonlyArray<string>,
  {
    unfolded,
    named,
    density = "comfortable",
  }: { unfolded: boolean; named: ReadonlyArray<string>; density?: ConversationDensity },
): number {
  const all = density === "compact";
  if (unfolded || density === "margin" || ids.length <= (all ? 0 : FOLD_PAST)) {
    return 0;
  }
  const hidden = all ? ids : ids.slice(0, -SHOWN_FOLDED);
  return hidden.some((id) => named.includes(commentAnchor("reply", id))) ? 0 : hidden.length;
}

/**
 * Whether the composer shows: whenever the viewer may comment, except in the margin once its one
 * comment is written, when its thread takes replies instead.
 */
export function composerShows({
  density,
  canComment,
  comments,
}: {
  density: ConversationDensity;
  canComment: boolean;
  comments: number;
}): boolean {
  return canComment && !(density === "margin" && comments > 0);
}

/** What the fold says: "3 replies" when it holds them all, "Show 3 earlier replies" otherwise. */
export function foldLabel(count: number, all: boolean): string {
  if (all) {
    return count === 1 ? "1 reply" : `${count} replies`;
  }
  return count === 1 ? "Show 1 earlier reply" : `Show ${count} earlier replies`;
}

/** Why someone who sees a conversation can't comment, said where the composer would be. */
export type ConversationClosedReason = "locked" | "comment" | "commentAndReply";

/**
 * Why the viewer can't comment, or null when they can (or the thread is theirs to open again):
 * locked first, since it stops everyone, then who was chosen.
 */
export function closedReason({
  canComment,
  canReply,
  locked,
  commenting,
  replying,
}: {
  canComment: boolean;
  canReply: boolean;
  locked: boolean;
  commenting: ConversationAudience;
  replying: ConversationAudience;
}): ConversationClosedReason | null {
  if (canComment) {
    return null;
  }
  if (locked) {
    return "locked";
  }
  if (commenting === "chosen" && replying === "chosen" && !canReply) {
    return "commentAndReply";
  }
  return commenting === "chosen" ? "comment" : null;
}

/**
 * The line for `reason`, naming the owner when there's one person to name, and saying "you"
 * when they're the one reading it (`you`).
 */
export function closedLine(
  reason: ConversationClosedReason,
  owner: string | null,
  you = false,
): string {
  const who = you ? "you" : (owner ?? "the owner");
  switch (reason) {
    case "locked":
      if (you) {
        return "You locked comments. Everything here stays.";
      }
      return owner
        ? `${owner} locked comments. Everything here stays.`
        : "Comments are locked. Everything here stays.";
    case "comment":
      return `Only people ${who} chose can comment.`;
    case "commentAndReply":
      return `Only people ${who} chose can comment or reply.`;
  }
}

/**
 * What the settings menu calls the subject and its thread in their meaning lines: "your profile"
 * and "the wall", or "this sketch" and "the comments".
 */
export interface ConversationNouns {
  subject: string;
  thread: string;
  /** Who always sees it, when that's more than one person: "the team’s leads". */
  owners?: string | undefined;
}

/** `owners` at the start of a sentence: "The team’s leads". */
function starting(owners: string): string {
  return owners.charAt(0).toUpperCase() + owners.slice(1);
}

/** What one audience's current choice means, under its control in the settings menu. */
export function audienceMeaning(
  audience: "visibility" | "commenting" | "replying",
  value: ConversationAudience,
  nouns: ConversationNouns,
): string {
  if (value === "everyone") {
    return audience === "visibility"
      ? `Anyone who can see ${nouns.subject}.`
      : `Anyone who can see ${nouns.thread}.`;
  }
  const owners = starting(nouns.owners ?? "you");
  switch (audience) {
    case "visibility":
      return `${owners} and the people you chose.`;
    case "commenting":
      return `${owners} and the people you chose who can comment.`;
    case "replying":
      return `${owners} and the people you chose who can reply.`;
  }
}

/** "2 people and 1 team chosen", or "No one chosen yet". */
export function chosenSummary(chosen: ReadonlyArray<{ kind: "person" | "team" }>): string {
  const people = chosen.filter((holder) => holder.kind === "person").length;
  const teams = chosen.length - people;
  const parts = [
    ...(people > 0 ? [`${people} ${people === 1 ? "person" : "people"}`] : []),
    ...(teams > 0 ? [`${teams} ${teams === 1 ? "team" : "teams"}`] : []),
  ];
  return parts.length === 0 ? "No one chosen yet" : `${parts.join(" and ")} chosen`;
}

/**
 * What the composer says of who sees a comment where only chosen people do: "Private to the team’s
 * leads", and once some are chosen, "The team’s leads and 3 people and teams can see this".
 * `owners` is who always sees it, "you" among them, or null with no one to name. An app's admins see
 * everything, which goes without saying.
 */
export function privateAudience(owners: string | null, count: number): string {
  if (count === 0) {
    return owners === null ? "Private" : `Private to ${owners}`;
  }
  const chosen = count === 1 ? "1 person or team" : `${count} people and teams`;
  return owners === null
    ? `${chosen} can see this`
    : `${starting(owners)} and ${chosen} can see this`;
}
