import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import {
  commentFields,
  conversationFields,
  grantFields,
} from "@graffiti/shared/conversations/records.ts";
import type {
  ConversationData,
  ConversationGrantData,
} from "@graffiti/shared/conversations/records.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";
import { and, eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { vendors } from "../../../db/schema/index";
import type { FateContext } from "../../server/fate/context";
import { fateType } from "../../server/fate/define";
import {
  findCommentReactions,
  findVendorComments,
  findVendorIdsOfComments,
} from "./find-comments.server";
import type { CommentAuthorRecord, CommentReaction, CommentRecord } from "./find-comments.server";
import { findVendorReaders } from "./find-vendor-readers.server";
import type { VendorReader } from "./find-vendor-readers.server";
import { parseVendorConversation } from "./paths";

const commentAuthorDataView = dataView<CommentAuthorRecord>("CommentAuthor")({
  id: true,
  avatarImageId: true,
});

export type CommentAuthor = Entity<typeof commentAuthorDataView, "CommentAuthor">;

const replyDataView = dataView<CommentRecord>("Comment")({
  ...commentFields,
  author: commentAuthorDataView,
});

export const commentDataView = dataView<CommentRecord>("Comment")({
  ...commentFields,
  author: commentAuthorDataView,
  replies: list(replyDataView),
});

export type Comment = Entity<
  typeof replyDataView,
  "Comment",
  { author: CommentAuthor | null; replies: Array<Comment> }
>;

const grantDataView = dataView<ConversationGrantData<CommentAuthorRecord>>("ConversationGrant")({
  ...grantFields,
  person: commentAuthorDataView,
});

export type ConversationGrant = Entity<
  typeof grantDataView,
  "ConversationGrant",
  { person: CommentAuthor | null }
>;

/** What people said about a vendor, with what the shared thread doesn't know of. */
type ConversationRecord = ConversationData<CommentAuthorRecord> & {
  /** To every comment and reply. */
  reactions: Array<CommentReaction>;
  /** Whoever a comment can tag. */
  people: Array<VendorReader>;
};

export const conversationDataView = dataView<ConversationRecord>("Conversation")({
  ...conversationFields,
  reactions: true,
  people: true,
  chosen: list(grantDataView),
  comments: list(commentDataView),
});

export type Conversation = Entity<
  typeof conversationDataView,
  "Conversation",
  { chosen: Array<ConversationGrant>; comments: Array<Comment> }
>;

/** One vendor's, or null when the viewer's estate has no such vendor. */
export const findConversation = async (
  ctx: FateContext,
  key: string,
): Promise<ConversationRecord | null> => {
  const membership = await ctx.getMembership();
  const vendorId = parseVendorConversation(key);

  if (!ctx.viewer || !membership || vendorId === null) {
    return null;
  }

  const { estateId } = membership;
  const [vendor] = await db
    .select({
      id: vendors.id,
    })
    .from(vendors)
    .where(and(eq(vendors.id, vendorId), eq(vendors.estateId, estateId)));

  if (!vendor) {
    return null;
  }

  const [comments, reactions, people] = await Promise.all([
    findVendorComments({ ...membership, userId: ctx.viewer.id }, [vendorId]),
    findCommentReactions(vendorId),
    findVendorReaders(db, estateId),
  ]);
  const canComment = hasPermission(membership, "vendors.update");

  return {
    id: key,
    canComment,
    canReply: canComment,
    commentCount: comments.reduce((total, { replies }) => total + 1 + replies.length, 0),
    comments: comments.toReversed(),
    reactions,
    people,
    ...OPEN_TO_STAFF,
  };
};

/** Comments and replies by their ids. */
export const findComments = async (ctx: FateContext, ids: ReadonlyArray<string>) => {
  const membership = await ctx.getMembership();

  if (!ctx.viewer || !membership) {
    return [];
  }

  const comments = await findVendorComments(
    { ...membership, userId: ctx.viewer.id },
    await findVendorIdsOfComments(membership.estateId, ids),
  );

  return comments
    .flatMap((comment) => [comment, ...comment.replies])
    .filter(({ id }) => ids.includes(id));
};

export const commentType = fateType<CommentRecord>({
  view: commentDataView,
  byIds: async ({ ctx, ids }) => await findComments(ctx, ids),
});

export const conversationType = fateType<ConversationRecord>({
  view: conversationDataView,
  byIds: async ({ ctx, ids }) => {
    const found = await Promise.all(ids.map(async (id) => await findConversation(ctx, id)));

    return found.filter((conversation) => conversation !== null);
  },
  root: {
    name: "conversation",
    id: async (ctx, args) => {
      const conversation =
        typeof args?.key === "string" ? await findConversation(ctx, args.key) : null;

      return conversation?.id ?? null;
    },
  },
});

/** Only ever read with their comment. */
export const commentAuthorType = fateType<CommentAuthorRecord>({
  view: commentAuthorDataView,
  byIds: async () => await Promise.resolve([]),
});

/** There are none, but the shared thread asks for them. */
export const conversationGrantType = fateType<ConversationGrantData<CommentAuthorRecord>>({
  view: grantDataView,
  byIds: async () => await Promise.resolve([]),
});

/** Nobody owns a vendor's comments, so they can't be locked or kept to a few people. */
const OPEN_TO_STAFF = {
  visibility: "everyone",
  commenting: "everyone",
  replying: "everyone",
  locked: false,
  notify: null,
  canConfigure: false,
  chosen: [],
  chosenCount: 0,
  openingShows: 0,
} satisfies Partial<ConversationRecord>;

export default [conversationType, commentType, commentAuthorType, conversationGrantType];
