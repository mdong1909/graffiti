import type { CommentMarker } from "@graffiti/client/conversations/look.ts";
import {
  useConversationSlots,
  useConversationViews,
} from "@graffiti/client/conversations/slots.ts";
import type {
  CommentPerson,
  ConversationActions,
  ConversationSlots,
} from "@graffiti/client/conversations/slots.ts";
import type { TextQuote } from "@graffiti/shared/conversations/conversations.ts";
import type {
  CommentData,
  Conversation,
  ConversationChosen,
  ConversationData,
  ConversationGrantData,
} from "@graffiti/shared/conversations/records.ts";
import type { FateRecord } from "@nkzw/fate";
import { useId, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { FateClient, clientRoot, createClient, useFateClient, useRequest } from "react-fate";
import type { ViewRef } from "react-fate";

import { Pending } from "../loading/Pending.tsx";
import { ConversationSkeleton } from "./ConversationSkeleton.tsx";
import { ConversationsProvider } from "./ConversationsProvider.tsx";
import { ConversationThread } from "./ConversationThread.tsx";
import type { ConversationThreadProps } from "./ConversationThread.tsx";

/** A comment as plain data, for a preview: who wrote it, when, what it says, and its replies. */
export interface ConversationPreviewComment {
  /** Unique in the preview; made from its place in the list when left out. */
  id?: string | undefined;
  author: CommentPerson;
  markdown: string;
  /** The passage of the preview's `about` text it's about; ignored on a reply. */
  quote?: TextQuote | undefined;
  /** When it was written: an ISO time or milliseconds since the epoch. */
  at: string | number;
  /** What the app shows beside its byline: a vote ("Voted Landlock"), or "Asked the agent". */
  marker?: ReactNode;
  /** Its replies, oldest first. A reply's own replies are ignored, as threads are one deep. */
  replies?: ReadonlyArray<ConversationPreviewComment> | undefined;
}

/**
 * A preview's switches, who was chosen, and what its viewer may do. Anything left out is
 * read-only and open.
 */
export type ConversationPreviewState = Partial<
  Pick<
    ConversationData,
    | "visibility"
    | "commenting"
    | "replying"
    | "locked"
    | "notify"
    | "canComment"
    | "canReply"
    | "canConfigure"
    | "chosenCount"
    | "openingShows"
  > & { chosen: ReadonlyArray<ConversationChosen> }
>;

/** Every change in a preview says so, so the composer keeps its text. */
const refuse = async () => "This is a preview, so nothing is saved.";

const PREVIEW_ACTIONS: ConversationActions = {
  comment: refuse,
  edit: refuse,
  remove: refuse,
  restore: refuse,
  report: refuse,
  setNotify: refuse,
  configure: refuse,
};

/** `comment` as fate's `Comment`, read-only for its viewer. */
function commentData(
  conversation: string,
  comment: ConversationPreviewComment,
  id: string,
  parentId: string | null,
): CommentData<never> {
  return {
    id: comment.id ?? id,
    conversation,
    parentId,
    authorEmail: comment.author.email.toLowerCase(),
    authorName: comment.author.name,
    // A preview's client holds no person records.
    author: null,
    markdown: comment.markdown,
    quote: parentId === null ? (comment.quote?.text ?? null) : null,
    quoteOccurrence: parentId === null ? (comment.quote?.occurrence ?? 0) : 0,
    createdAt: new Date(comment.at).toISOString(),
    editedAt: null,
    hidden: false,
    canEdit: false,
    canDelete: false,
    canReport: false,
    reported: false,
    reports: 0,
    canRestore: false,
    moderatingAs: null,
    replies: [],
  };
}

/**
 * A preview's comments and switches as the `Conversation` fate reads: each comment's replies
 * under it, with ids from their places (`c1`, `c1-r2`) where none is given.
 */
export function previewConversation(
  id: string,
  comments: ReadonlyArray<ConversationPreviewComment>,
  { chosen = [], ...state }: ConversationPreviewState = {},
): ConversationData<never> {
  const data = comments.map((comment, index) => {
    const parent = commentData(id, comment, `c${index + 1}`, null);
    return {
      ...parent,
      replies: (comment.replies ?? []).map((reply, replyIndex) =>
        commentData(id, reply, `${parent.id}-r${replyIndex + 1}`, parent.id),
      ),
    };
  });
  return {
    id,
    visibility: "everyone",
    commenting: "everyone",
    replying: "everyone",
    locked: false,
    notify: null,
    canComment: false,
    canReply: false,
    canConfigure: false,
    chosen: chosen.map((holder): ConversationGrantData<never> => ({
      id: `${id}:${holder.kind}:${holder.id}`,
      kind: holder.kind,
      grantee: holder.id,
      name: holder.name,
      role: holder.role,
      person: null,
    })),
    chosenCount: 0,
    openingShows: 0,
    commentCount: data.reduce((total, comment) => total + 1 + comment.replies.length, 0),
    comments: data,
    ...state,
  };
}

/**
 * The plain comments' markers, by the ids `previewConversation` gave them, as the thread's
 * `marker`; undefined when none has one.
 */
export function previewMarkers(
  conversation: ConversationData<never>,
  comments: ReadonlyArray<ConversationPreviewComment>,
): CommentMarker | undefined {
  const markers = new Map<string, ReactNode>();
  conversation.comments.forEach((comment, index) => {
    const plain = comments[index];
    if (plain?.marker !== undefined) {
      markers.set(comment.id, plain.marker);
    }
    comment.replies.forEach((reply, replyIndex) => {
      const plainReply = plain?.replies?.[replyIndex];
      if (plainReply?.marker !== undefined) {
        markers.set(reply.id, plainReply.marker);
      }
    });
  });
  return markers.size === 0 ? undefined : ({ id }) => markers.get(id) ?? null;
}

/** A list field as fate's server sends it: a connection of records. */
type RecordConnection = {
  items: Array<{ cursor: string; node: FateRecord }>;
  pagination: { hasNext: boolean; hasPrevious: boolean };
};

function connection(nodes: ReadonlyArray<FateRecord & { id: string }>): RecordConnection {
  return {
    items: nodes.map((node) => ({ cursor: node.id, node })),
    pagination: { hasNext: false, hasPrevious: false },
  };
}

function commentConnection(comments: ReadonlyArray<CommentData<never>>): RecordConnection {
  return connection(
    comments.map((comment) => ({
      __typename: "Comment",
      ...comment,
      replies: commentConnection(comment.replies),
    })),
  );
}

/** A fate client of the preview's own, holding only `conversation`, with nothing to subscribe to. */
function previewClient(conversation: ConversationData<never>) {
  return createClient({
    roots: { conversation: clientRoot<Conversation, "Conversation">("Conversation") },
    transport: {
      fetchById: async (type, ids) =>
        type === "Conversation" && ids.includes(conversation.id)
          ? [
              {
                __typename: "Conversation",
                ...conversation,
                chosen: connection(
                  conversation.chosen.map((grant) => ({
                    __typename: "ConversationGrant",
                    ...grant,
                  })),
                ),
                comments: commentConnection(conversation.comments),
              },
            ]
          : [],
      subscribeById: () => () => {},
    },
    types: [
      {
        type: "Conversation",
        fields: { chosen: { listOf: "ConversationGrant" }, comments: { listOf: "Comment" } },
      },
      { type: "Comment", fields: { replies: { listOf: "Comment" } } },
      { type: "ConversationGrant" },
    ],
  });
}

/**
 * The real `ConversationThread`, drawn from plain data instead of the app's fate graph, for
 * sketches, previews, and the app's UI reference: made-up people, comments, and switches, read
 * through a fate client of its own. Nothing is fetched or saved; every change says it's a preview.
 * It takes the app's slots from the `ConversationsProvider` above it, without reactions, which
 * read the app's graph, and the app's `Body` and `Avatar` must draw without it too: it reads with
 * the package's own views, so people come with no record. `comments` and `conversation` are read
 * once, as a field's default value is.
 */
export function ConversationPreview({
  comments,
  conversation: state,
  children,
  ...thread
}: Omit<ConversationThreadProps, "conversation"> & {
  comments: ReadonlyArray<ConversationPreviewComment>;
  conversation?: ConversationPreviewState | undefined;
  /**
   * Draws something of the app's own from the preview's conversation in place of the thread,
   * such as a text whose margin holds the conversation's passages with its own
   * (`useConversationPassages`).
   */
  children?: ((conversation: ViewRef<"Conversation">) => ReactNode) | undefined;
}) {
  const id = `preview:${useId()}`;
  const [{ client, marker }] = useState(() => {
    const conversation = previewConversation(id, comments, state);
    return {
      client: previewClient(conversation),
      marker: thread.marker ?? previewMarkers(conversation, comments),
    };
  });
  const outer = useConversationSlots();
  const slots = useMemo(
    (): ConversationSlots => ({
      ...outer,
      actions: PREVIEW_ACTIONS,
      Reactions: undefined,
      commentHref: undefined,
    }),
    [outer],
  );
  return (
    <FateClient client={client}>
      <ConversationsProvider slots={slots}>
        {/* A compact or margin preview sits in a card, where a full-size skeleton would jump. */}
        <Pending
          clientOnly
          detail="none"
          fallback={
            thread.density === undefined || thread.density === "comfortable" ? (
              <ConversationSkeleton />
            ) : null
          }
        >
          <PreviewThread id={id} {...thread} marker={marker}>
            {children}
          </PreviewThread>
        </Pending>
      </ConversationsProvider>
    </FateClient>
  );
}

function PreviewThread({
  id,
  children,
  ...thread
}: Omit<ConversationThreadProps, "conversation"> & {
  id: string;
  children: ((conversation: ViewRef<"Conversation">) => ReactNode) | undefined;
}) {
  const fate = useFateClient();
  const { ConversationView } = useConversationViews();
  const request = useMemo(
    () => ({ conversation: { id, view: ConversationView } }) as const,
    [id, ConversationView],
  );
  // The request loads it; the ref comes from the preview's own client, typed as a conversation's.
  useRequest(request);
  const conversation = fate.ref("Conversation", id, ConversationView);
  return children ? (
    children(conversation)
  ) : (
    <ConversationThread conversation={conversation} {...thread} />
  );
}
