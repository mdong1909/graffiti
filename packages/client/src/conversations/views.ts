import type {
  Comment,
  Conversation,
  ConversationPerson,
} from "@graffiti/shared/conversations/records.ts";
import type { View } from "@nkzw/fate";
import { view } from "react-fate";

/**
 * What a conversation's views select of a person, a comment's author or someone chosen: the
 * app's own views for its avatar and name, spread together (`{ ...PersonAvatarView,
 * ...PersonNameView }`), so the refs the package hands its slots carry them.
 */
export type ConversationPersonSelection = View<ConversationPerson>;

/** A person by id alone, for a graph with no person records (a preview's). */
const PersonIdView = view<ConversationPerson>()({ id: true });

/**
 * The views a conversation's components read, each person selected with `person`. An app builds
 * them once and gives them to `ConversationsProvider`, and its own requests and mutations select
 * with the same ones. Without a selection, people are read by id only, for an app whose graph has
 * no person records (a preview's).
 */
export function createConversationViews(person: ConversationPersonSelection = PersonIdView) {
  /** A comment's or a reply's own fields, with what the viewer may do to it: what its card shows. */
  const CommentEntryView = view<Comment>()({
    id: true,
    conversation: true,
    parentId: true,
    authorEmail: true,
    authorName: true,
    author: person,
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
  });

  /** A comment's replies, oldest first. */
  const CommentReplyListView = { items: { node: CommentEntryView } };

  /** One comment and its replies. */
  const CommentView = view<Comment>()({
    ...CommentEntryView,
    replies: CommentReplyListView,
  });

  const CommentListView = { items: { node: CommentView } };

  /** A conversation: its switches, what the viewer may do, who was chosen, and its comments. */
  const ConversationView = view<Conversation>()({
    id: true,
    visibility: true,
    commenting: true,
    replying: true,
    locked: true,
    notify: true,
    canComment: true,
    canReply: true,
    canConfigure: true,
    chosen: {
      items: { node: { id: true, kind: true, grantee: true, name: true, role: true, person } },
    },
    chosenCount: true,
    openingShows: true,
    comments: CommentListView,
  });

  return { CommentEntryView, CommentReplyListView, CommentView, CommentListView, ConversationView };
}

/** The views a conversation's components read (`createConversationViews`). */
export type ConversationViews = ReturnType<typeof createConversationViews>;

/** People read by id only: Bastion's and every preview's views, and the default. */
export const DEFAULT_CONVERSATION_VIEWS: ConversationViews = createConversationViews();

/**
 * The passage a comment is about. It never changes once the comment is written, so a thread reads
 * it from what its list already loaded (`peekView`) to place each comment beside its passage.
 */
export const CommentPassageView = view<Comment>()({
  id: true,
  quote: true,
  quoteOccurrence: true,
});

/**
 * One conversation by its key, read with `view`: what every page asks for one with. It's asked for
 * by argument, so it comes back null for someone who can't see it. By ID, fate hands back a ref
 * whether or not there's a record, and reading one with none fails as `NOT_FOUND`, which a page
 * takes for the thing it's about being missing.
 */
export function conversationRequest<V>(key: string, view: V) {
  return { conversation: { args: { key }, view } } as const;
}

/** How many comments and replies a conversation has, for a button that opens it. */
export const ConversationCountView = view<Conversation>()({
  id: true,
  commentCount: true,
});
