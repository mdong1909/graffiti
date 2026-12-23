/**
 * Who may do what in a conversation, as two `@graffiti/shared/policy/policy.ts` resources an app adds to its
 * `Policy.app([...])`: `Conversation` (one per subject, its id the subject's key) and `Comment`.
 * A conversation's parent is its subject, so who owns and who reads it come from the subject's
 * own resource, as each kind maps them; who was chosen is grants on the conversation.
 */

import { Policy } from "../policy/policy.ts";
import { parseConversationKey } from "./conversations.ts";
import type { ConversationSettings, ConversationSubject } from "./conversations.ts";

/**
 * A kind of subject the app comments on, and which of its resource's roles carry down: `owners`
 * own its conversations (change who may see, comment, and reply; lock it), `readers` read them
 * while they're open to everyone, and `moderators`, if any, restore and delete comments, as
 * admins do everywhere.
 */
export interface ConversationKind<Context> {
  kind: string;
  subject: Policy.Resource<unknown, string, string, Context>;
  owners: ReadonlyArray<string>;
  readers: ReadonlyArray<string>;
  moderators?: ReadonlyArray<string> | undefined;
}

/** A conversation as the policy reads it: its subject and switches (the defaults when unset). */
export interface ConversationRecord {
  key: string;
  subject: ConversationSubject;
  settings: ConversationSettings;
}

/** A comment as the policy reads it. Deleted comments aren't loaded, so they read as missing. */
export interface CommentRecord {
  id: string;
  /** Its conversation's key. */
  subject: string;
  /** Lowercase. */
  authorEmail: string;
  hidden: boolean;
}

/** The fate and policy type names, and the type grants on a conversation are stored under. */
export const CONVERSATION_TYPE = "Conversation";
export const COMMENT_TYPE = "Comment";

/**
 * The roles a grant on a conversation can give, from least to most: `viewer` sees it while its
 * visibility is chosen, `replier` also replies while replying is chosen, `commenter` also starts
 * comments. One grant per person or team per record, so each holds one rung.
 */
export const CONVERSATION_GRANT_ROLES = ["viewer", "replier", "commenter"] as const;

export type ConversationGrantRole = (typeof CONVERSATION_GRANT_ROLES)[number];

/** Each kind's subject roles mapped onto one conversation role. */
function onto<Role extends string>(roles: ReadonlyArray<string>, role: Role): Record<string, Role> {
  return Object.fromEntries(roles.map((subjectRole) => [subjectRole, role]));
}

/** A conversation's subject id, for the parent entries of `kind`: null for other kinds. */
function subjectOf(kind: string) {
  return (record: ConversationRecord) => (record.subject.kind === kind ? record.subject.id : null);
}

/** Whoever sees the conversation sees its comments, as `reader`. */
const SEEING = {
  reader: "reader",
  viewer: "reader",
  replier: "reader",
  commenter: "reader",
} as const;

/**
 * The `Conversation` and `Comment` resources for `kinds`, loading records with `load`
 * (`/server`'s `conversationRecords` and `commentRecords`). A key whose kind isn't registered
 * reads as missing, so nothing is readable on a subject the app didn't declare.
 *
 * - Chosen people hold a rung (`CONVERSATION_GRANT_ROLES`): while an audience is chosen, only
 *   that rung or a higher one acts. A grant left while it's everyone adds nothing new.
 * - `anyoneComments` and `anyoneReplies` give acting, never seeing: checks pair them with `view`.
 * - Locking leaves every grant counting as `viewer` and owners without `speaker`, so nobody
 *   writes until it's unlocked, and those chosen still see it.
 */
export function conversationPolicy<Context>({
  kinds,
  load,
}: {
  kinds: ReadonlyArray<ConversationKind<Context>>;
  load: {
    conversations: (
      keys: ReadonlyArray<string>,
      context: Context,
    ) => Promise<ReadonlyMap<string, ConversationRecord>>;
    comments: (
      ids: ReadonlyArray<string>,
      context: Context,
    ) => Promise<ReadonlyMap<string, CommentRecord>>;
  };
}) {
  const registered = new Set(kinds.map(({ kind }) => kind));
  if (registered.size !== kinds.length) {
    throw new Error("A conversation kind is registered twice.");
  }

  async function loadConversations(
    keys: ReadonlyArray<string>,
    context: Context,
  ): Promise<ReadonlyMap<string, ConversationRecord>> {
    const known = keys.filter((key) => registered.has(parseConversationKey(key)?.kind ?? ""));
    return known.length === 0 ? new Map() : await load.conversations(known, context);
  }

  const conversation = Policy.resource(CONVERSATION_TYPE, {
    actions: ["view", "comment", "reply", "configure", "setNotify"],
    roles: {
      viewer: ["view"],
      replier: ["view", "reply"],
      commenter: ["view", "comment", "reply"],
      anyoneComments: ["comment"],
      anyoneReplies: ["reply"],
      reader: ["view"],
      owner: ["view", "configure", "setNotify"],
      speaker: ["comment", "reply"],
      moderator: ["view"],
    },
    load: loadConversations,
    grantable: [...CONVERSATION_GRANT_ROLES],
    grantRole: (record, granted) =>
      record.settings.locked && granted !== "viewer" ? "viewer" : granted,
    rules: {
      anyoneComments: (_who, { settings }) =>
        settings.commenting === "everyone" && !settings.locked,
      anyoneReplies: (_who, { settings }) => settings.replying === "everyone" && !settings.locked,
    },
    appRoles: { admin: "moderator" },
    parents: kinds.flatMap(({ kind, subject, owners, readers, moderators = [] }) => {
      const id = subjectOf(kind);
      // Owners and moderators come from separate entries, so one subject role can be both.
      return [
        { type: subject.type, id, inherit: onto(owners, "owner") },
        { type: subject.type, id, inherit: onto(moderators, "moderator") },
        {
          type: subject.type,
          id: (record: ConversationRecord) => (record.settings.locked ? null : id(record)),
          inherit: onto(owners, "speaker"),
        },
        {
          type: subject.type,
          id: (record: ConversationRecord) =>
            record.settings.visibility === "everyone" ? id(record) : null,
          inherit: onto(readers, "reader"),
        },
      ];
    }),
  });

  // Hidden comments aside: those only their author, the owner, and moderators see, until a
  // moderator restores them.
  const comment = Policy.resource(COMMENT_TYPE, {
    actions: ["view", "report", "edit", "delete", "restore"],
    roles: {
      reader: ["view", "report"],
      author: ["view", "edit", "delete"],
      owner: ["view", "delete"],
      moderator: ["view", "delete", "restore"],
    },
    load: load.comments,
    rules: { author: (who, record) => record.authorEmail === who.email.trim().toLowerCase() },
    ruleOnly: ["edit"],
    parents: [
      {
        type: CONVERSATION_TYPE,
        id: (record) => record.subject,
        inherit: { owner: "owner", moderator: "moderator" },
      },
      {
        type: CONVERSATION_TYPE,
        id: (record) => (record.hidden ? null : record.subject),
        inherit: SEEING,
      },
    ],
  });

  return { conversation, comment };
}

export type ConversationResources<Context> = ReturnType<typeof conversationPolicy<Context>>;
