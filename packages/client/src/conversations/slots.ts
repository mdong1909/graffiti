import type { ConversationAudience } from "@graffiti/shared/conversations/conversations.ts";
import type { ConversationGrantRole } from "@graffiti/shared/conversations/policy.ts";
import type { Comment, ConversationGrantChange } from "@graffiti/shared/conversations/records.ts";
import type { FileUploads } from "@graffiti/shared/upload/fileUploads.ts";
import type { ComponentType, ReactNode } from "react";
import { createContext, useContext } from "react";
import type { InsertionTarget, ViewRef } from "react-fate";

import { DEFAULT_CONVERSATION_VIEWS } from "./views.ts";
import type { ConversationViews } from "./views.ts";

/** Someone a conversation names (who wrote a comment, who was chosen), as the app's slots take them. */
export interface CommentPerson {
  email: string;
  name: string;
  /**
   * Their record in the app's graph, selected with the app's person views
   * (`createConversationViews`), for the app's components to read; null or left out for someone
   * it has none for, a comment still being saved, and in a preview.
   */
  record?: ViewRef<string> | null | undefined;
}

/** Someone the owner chose, as the settings menu and Choose people read them. */
export interface ConversationGrantee {
  kind: "person" | "team";
  /** A lowercase email or a team slug. */
  grantee: string;
  name: string;
  role: ConversationGrantRole;
  /** Their record in the app's graph; null for a team and for someone the app has none for. */
  person: ViewRef<string> | null;
}

/** What the app's editor gets: Markdown in and out, and the images it uploads. */
export interface CommentEditorProps {
  defaultValue: string;
  onChange: (markdown: string) => void;
  /** ⌘↵: sends. */
  onSubmit: () => void;
  uploads: FileUploads;
  placeholder?: string | undefined;
  minHeight: number;
  autoFocus?: boolean | undefined;
}

/**
 * A comment as it shows while it's being saved, put in its list by the app's mutation: its author
 * named by `authorEmail` and `authorName` alone until the server answers.
 */
export type PendingComment = Omit<Comment, "__typename" | "author"> & { author: null };

/** What a change to a conversation's switches says; anything left out stays as it is. */
export interface ConversationChange {
  visibility?: ConversationAudience | undefined;
  commenting?: ConversationAudience | undefined;
  replying?: ConversationAudience | undefined;
  locked?: boolean | undefined;
  grants?: ReadonlyArray<ConversationGrantChange> | undefined;
}

/**
 * The app's `conversation.*` mutations. Each resolves to why it was refused, or null once it's
 * saved; one that can't reach the server throws.
 */
export interface ConversationActions {
  /**
   * Writes `comment` (a reply when it has a `parentId`), put `into` its list at `position` until
   * the server answers.
   */
  comment: (options: {
    comment: PendingComment;
    into: InsertionTarget<"Comment">;
    position: "before" | "after";
  }) => Promise<string | null>;
  edit: (id: string, markdown: string) => Promise<string | null>;
  remove: (id: string) => Promise<string | null>;
  restore: (id: string) => Promise<string | null>;
  report: (id: string, reason: string) => Promise<string | null>;
  setNotify: (conversation: string, notify: boolean) => Promise<string | null>;
  configure: (conversation: string, change: ConversationChange) => Promise<string | null>;
}

/** What the app's Choose people dialog gets. */
export interface ChoosePeopleProps {
  conversation: { id: string; chosen: ReadonlyArray<ConversationGrantee> };
  /** What the conversation is called: "Tomás’s wall". */
  name: string;
  opened: boolean;
  onClose: () => void;
}

/**
 * What the app draws in a conversation: its editor, people, Markdown, and reactions, how it
 * links to a comment, and who's reading. Given once, by `ConversationsProvider`.
 */
export interface ConversationSlots {
  actions: ConversationActions;
  /** Who's signed in, or null: their face goes beside the composer. */
  viewer: CommentPerson | null;
  /** The rich editor, with the app's `@` mentions and `:` emoji. */
  Editor: ComponentType<CommentEditorProps>;
  /** A comment's text, as the app draws Markdown. */
  Body: ComponentType<{ markdown: string }>;
  /** Someone's face, linked to their profile unless `linked` is false. */
  Avatar: ComponentType<{ person: CommentPerson; size: number; linked?: boolean | undefined }>;
  /**
   * Who wrote it and when: their name, the time linking to `#<anchor>`, "edited" when it changed,
   * and `children` after (a Hidden badge).
   */
  Byline: ComponentType<{
    person: CommentPerson;
    at: number;
    anchor: string;
    verb: string;
    edited: boolean;
    children?: ReactNode;
  }>;
  /** A team's mark, for teams the owner chose. */
  TeamMark?: ComponentType<{ team: { name: string; slug: string }; size: number }> | undefined;
  /**
   * Choose people: the app's Manage access, opened from the settings menu, with the ladder's three
   * roles (`CONVERSATION_GRANT_ROLES`), giving and taking them through `actions.configure`.
   */
  ChoosePeople?: ComponentType<ChoosePeopleProps> | undefined;
  /** Reactions on a comment, by target (`comment:<id>`), with the add button after. */
  Reactions?: ComponentType<{ target: string; size: "sm" | "xs" }> | undefined;
  /** A button for an action only moderators take, saying in `audit` what's recorded. */
  ModeratorButton?:
    | ComponentType<{
        audit: string;
        loading?: boolean | undefined;
        loadingLabel?: string | undefined;
        onClick: () => void;
        children: ReactNode;
      }>
    | undefined;
  /** Formatting help beside the composer's send button. */
  hints?: ReactNode | undefined;
  /** The Markdown a reply starts with to answer someone: a mention of them. */
  mention?: ((person: CommentPerson) => string) | undefined;
  /** The link to a comment, for Copy link. */
  commentHref?:
    | ((comment: { conversation: string; id: string; parentId: string | null }) => string)
    | undefined;
}

export const ConversationSlotsContext = createContext<ConversationSlots | null>(null);

export const ConversationViewsContext = createContext<ConversationViews>(
  DEFAULT_CONVERSATION_VIEWS,
);

/** The views the app gave `ConversationsProvider`, or the package's own. */
export function useConversationViews(): ConversationViews {
  return useContext(ConversationViewsContext);
}

/** The app's slots. Throws outside a `ConversationsProvider`. */
export function useConversationSlots(): ConversationSlots {
  const slots = useContext(ConversationSlotsContext);
  if (!slots) {
    throw new Error("Wrap conversations in a ConversationsProvider.");
  }
  return slots;
}
