import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import type { CommentData } from "@graffiti/shared/conversations/records.ts";
import type { GivenReaction } from "@graffiti/shared/reactions.ts";
import { and, asc, eq, inArray } from "drizzle-orm";

import { db } from "../../../db/client";
import { users, vendorCommentReactions, vendorComments, vendors } from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { formatConversationKey } from "./paths";

type CommentReader = ActiveMembership & {
  userId: number;
};

/** Who wrote a comment, for their picture. */
export type CommentAuthorRecord = {
  id: string;
  avatarImageId: string | null;
};

export type CommentRecord = CommentData<CommentAuthorRecord>;

/** The comments on some of the estate's vendors, each with its replies, all of them the earliest first. */
export const findVendorComments = async (
  reader: CommentReader,
  vendorIds: ReadonlyArray<string>,
): Promise<Array<CommentRecord>> => {
  const rows = await db
    .select({
      comment: vendorComments,
      authorName: users.name,
      authorEmail: users.email,
      avatarImageId: users.avatarImageId,
    })
    .from(vendorComments)
    .innerJoin(vendors, eq(vendors.id, vendorComments.vendorId))
    .innerJoin(users, eq(users.id, vendorComments.authorId))
    .where(
      and(eq(vendors.estateId, reader.estateId), inArray(vendorComments.vendorId, [...vendorIds])),
    )
    .orderBy(asc(vendorComments.createdAt), asc(vendorComments.id));

  const canComment = hasPermission(reader, "vendors.update");
  const canModerate = hasPermission(reader, "vendors.moderate");

  const all = rows.map(({ comment, authorName, authorEmail, avatarImageId }): CommentRecord => {
    const isOwn = comment.authorId === reader.userId;

    return {
      id: comment.id,
      conversation: formatConversationKey(comment.vendorId),
      parentId: comment.parentId,
      authorEmail: authorEmail.toLowerCase(),
      authorName: authorName || authorEmail,
      author: {
        id: String(comment.authorId),
        avatarImageId,
      },
      markdown: comment.text,
      createdAt: comment.createdAt.toISOString(),
      editedAt: comment.editedAt?.toISOString() ?? null,
      canEdit: canComment && isOwn,
      canDelete: canComment && (isOwn || canModerate),
      replies: [],
      ...NOT_USED,
    };
  });

  return all
    .filter(({ parentId }) => parentId === null)
    .map((comment) => ({
      ...comment,
      replies: all.filter(({ parentId }) => parentId === comment.id),
    }));
};

/** The vendors some comments of the estate are about. */
export const findVendorIdsOfComments = async (estateId: number, ids: ReadonlyArray<string>) => {
  const rows = await db
    .selectDistinct({
      vendorId: vendorComments.vendorId,
    })
    .from(vendorComments)
    .innerJoin(vendors, eq(vendors.id, vendorComments.vendorId))
    .where(and(eq(vendors.estateId, estateId), inArray(vendorComments.id, [...ids])));

  return rows.map(({ vendorId }) => vendorId);
};

export type CommentReaction = GivenReaction & {
  commentId: string;
};

/** The reactions to a vendor's comments, the earliest first. */
export const findCommentReactions = async (vendorId: string): Promise<Array<CommentReaction>> => {
  const rows = await db
    .select({
      commentId: vendorCommentReactions.commentId,
      emoji: vendorCommentReactions.emoji,
      userId: vendorCommentReactions.userId,
      name: users.name,
      email: users.email,
    })
    .from(vendorCommentReactions)
    .innerJoin(vendorComments, eq(vendorComments.id, vendorCommentReactions.commentId))
    .innerJoin(users, eq(users.id, vendorCommentReactions.userId))
    .where(eq(vendorComments.vendorId, vendorId))
    .orderBy(asc(vendorCommentReactions.createdAt), asc(vendorCommentReactions.userId));

  return rows.map(({ name, email, ...reaction }) => ({ ...reaction, name: name || email }));
};

/** What a conversation can do that the estate has no use for: comments on a passage, and reporting one. */
const NOT_USED = {
  quote: null,
  quoteOccurrence: 0,
  hidden: false,
  canReport: false,
  reported: false,
  reports: 0,
  canRestore: false,
  moderatingAs: null,
};
