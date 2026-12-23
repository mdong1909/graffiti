import type { ReactNode } from "react";
import { createContext, useContext } from "react";

/**
 * How tightly a conversation is drawn: `comfortable` as a page's section; `compact` inside a
 * card (a request's discussion), with smaller faces, replies folded to a count, actions shown on
 * hover or focus, and a one-line composer until it's focused; or `margin`, beside the passage it's
 * about (`CommentMargin`), at compact's sizes with one comment, every reply shown, and the reply
 * box at its foot.
 */
export type ConversationDensity = "comfortable" | "compact" | "margin";

/** Whether `density` draws at compact's sizes: 20px faces and actions on hover. */
export function isCompact(density: ConversationDensity): boolean {
  return density !== "comfortable";
}

/** What the app's marker beside a comment's byline gets to decide what to show. */
export interface CommentMarkerSource {
  id: string;
  /** The comment a reply answers; null for a comment. */
  parentId: string | null;
  /** Lowercase. */
  authorEmail: string;
}

/**
 * Something the app shows beside a comment's byline, from its own data: a vote ("Voted Landlock
 * and seccomp") or where it came from ("Asked the agent"). Null shows nothing.
 */
export type CommentMarker = (comment: CommentMarkerSource) => ReactNode;

interface ThreadLook {
  density: ConversationDensity;
  marker: CommentMarker | undefined;
}

const ThreadLookContext = createContext<ThreadLook>({ density: "comfortable", marker: undefined });

/** Set by `ConversationThread` for the comments, replies, and composer under it. */
export const ThreadLookProvider = ThreadLookContext;

/** The density and marker of the conversation this is drawn in. */
export function useThreadLook(): ThreadLook {
  return useContext(ThreadLookContext);
}
