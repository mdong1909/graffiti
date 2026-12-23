import type { FateRecord } from "@nkzw/fate";

import type { Policy } from "../policy/policy.ts";
import type { ConversationAudience } from "./conversations.ts";
import type { ConversationGrantRole } from "./policy.ts";

/*
 * Conversations' records as fate sends them: each type's data, the fields its data view selects,
 * and the entities the browser's views read (`Comment`, `Conversation`). The server's data views
 * (`./fate.ts`) are built from the same field lists, and `records.test.ts` checks their entities
 * match these, so browser code types its views without importing server code.
 */

/** How the viewer moderates a comment: as an app admin, as one of the subject's own moderators. */
export type CommentModerator = "admin" | "subject";

/**
 * A comment or a reply as the viewer sees it, with what they may do to it. `Person` is the app's
 * own record for a person (`ConversationReadOptions.person`).
 */
export type CommentData<Person extends FateRecord = FateRecord> = {
  id: string;
  /** Its conversation's key. */
  conversation: string;
  /** The comment a reply answers; null for a comment. */
  parentId: string | null;
  /** Lowercase, kept beside `author` to tell the viewer's own comments apart and to mention them. */
  authorEmail: string;
  /** The name it was written under, for anyone the app has no record for and while it's saving. */
  authorName: string;
  /** Who wrote it, as the app's person record; null for someone the app has none for. */
  author: Person | null;
  markdown: string;
  /**
   * The passage of its subject's text a comment is about (`TextQuote.text`), drawn beside it;
   * null for a comment about the whole subject, and for every reply, which keeps its comment's.
   */
  quote: string | null;
  /** Which of the text's matches of `quote` it is, from 0; 0 without one. */
  quoteOccurrence: number;
  /** ISO times. */
  createdAt: string;
  editedAt: string | null;
  /** Hidden until a moderator looks; only its author, the owner, and moderators see it. */
  hidden: boolean;
  canEdit: boolean;
  canDelete: boolean;
  /** The viewer may report it: not theirs, and not reported by them already. */
  canReport: boolean;
  /** The viewer reported it and nobody has dismissed the report yet. */
  reported: boolean;
  /** Open reports, for moderators; 0 for everyone else. */
  reports: number;
  /** The viewer may show it again, when it's hidden. */
  canRestore: boolean;
  /** How the viewer moderates it, or null when they don't. */
  moderatingAs: CommentModerator | null;
  /** A comment's replies, oldest first, as the viewer sees them; none for a reply. */
  replies: Array<CommentData<Person>>;
};

/** Someone the owner chose, and the rung they hold (`CONVERSATION_GRANT_ROLES`), as the app lists them. */
export type ConversationChosen = {
  kind: "person" | "team";
  /** A lowercase email or a team slug. */
  id: string;
  name: string;
  role: ConversationGrantRole;
};

/** Someone the owner chose, as the owner's menu reads them. Only reachable through its conversation. */
export type ConversationGrantData<Person extends FateRecord = FateRecord> = {
  /** `<conversation key>:<kind>:<grantee>`. */
  id: string;
  kind: "person" | "team";
  /** A lowercase email or a team slug. */
  grantee: string;
  name: string;
  role: ConversationGrantRole;
  /** The person, as the app's person record; null for a team and for someone the app has none for. */
  person: Person | null;
};

/** A conversation as the viewer sees it: its switches, what they may do, and its comments. */
export type ConversationData<Person extends FateRecord = FateRecord> = {
  /** Its key, `<kind>:<id>`. */
  id: string;
  visibility: ConversationAudience;
  commenting: ConversationAudience;
  replying: ConversationAudience;
  locked: boolean;
  /** Whether the owner is told about new comments; null for anyone who can't change it. */
  notify: boolean | null;
  /** The viewer sees it and may start a comment. */
  canComment: boolean;
  /** The viewer sees it and may reply to a comment. */
  canReply: boolean;
  /** The viewer owns it: may change who sees, comments, and replies, and lock it. */
  canConfigure: boolean;
  /** Who the owner chose, oldest first, for the owner; empty for anyone else. */
  chosen: Array<ConversationGrantData<Person>>;
  /** How many people and teams were chosen, while only they see it; 0 otherwise. */
  chosenCount: number;
  /** How many comments and replies the viewer sees, for a count beside a button that opens it. */
  commentCount: number;
  /**
   * How many comments and replies everyone who sees its subject could read if its owner opened it,
   * for its owner while only people they chose see it; 0 otherwise.
   */
  openingShows: number;
  /** Newest first, without their replies. */
  comments: Array<CommentData<Person>>;
};

/**
 * A person record in the app's graph, as the package's views see it. The package hands it to the
 * app's slots, which read it with the app's own views (`createConversationViews`).
 */
export type ConversationPerson = { __typename: string; id: string };

/** A change to who was chosen: a role on the ladder, or null to take it away. */
export interface ConversationGrantChange {
  grantee: Policy.Grantee;
  role: ConversationGrantRole | null;
}

export const commentFields = {
  id: true,
  conversation: true,
  parentId: true,
  authorEmail: true,
  authorName: true,
  markdown: true,
  quote: true,
  quoteOccurrence: true,
  createdAt: true,
  editedAt: true,
  hidden: true,
  canEdit: true,
  canDelete: true,
  canReport: true,
  reported: true,
  reports: true,
  canRestore: true,
  moderatingAs: true,
} as const;

export const grantFields = {
  id: true,
  kind: true,
  grantee: true,
  name: true,
  role: true,
} as const;

export const conversationFields = {
  id: true,
  visibility: true,
  commenting: true,
  replying: true,
  locked: true,
  notify: true,
  canComment: true,
  canReply: true,
  canConfigure: true,
  chosenCount: true,
  commentCount: true,
  openingShows: true,
} as const;

/** The fields of `Data` a data view selects with `true`. */
type SelectedFields<Data, Fields> = { [Key in keyof Fields & keyof Data]: Data[Key] };

/** A comment or a reply as the browser reads it, its author the app's person record. */
export type Comment = SelectedFields<CommentData, typeof commentFields> & {
  __typename: "Comment";
  author: ConversationPerson | null;
  replies: Array<Comment>;
};

/** Someone chosen for a conversation, as the browser reads them. */
export type ConversationGrant = SelectedFields<ConversationGrantData, typeof grantFields> & {
  __typename: "ConversationGrant";
  person: ConversationPerson | null;
};

/** A conversation as the browser reads it. */
export type Conversation = SelectedFields<ConversationData, typeof conversationFields> & {
  __typename: "Conversation";
  chosen: Array<ConversationGrant>;
  comments: Array<Comment>;
};
