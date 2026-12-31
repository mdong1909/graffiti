import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, eq, inArray, or } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { vendorCommentReactions, vendorComments, vendors } from "../../../db/schema/index";
import { DATABASE_NOW, takeBack } from "../../server/notifications/notify";
import { hasActivePermission } from "../../server/team/get-active-team";
import { requireVendorsTeam } from "./require-vendors-team.server";
import type { EditCommentInput, ReactToCommentInput } from "./schema";
import {
  getReactionSourceId,
  tellOfVendorComment,
  tellOfVendorCommentEdit,
  tellOfVendorCommentReaction,
} from "./tell.server";

type CommentOnVendorInput = {
  id: string;
  vendorId: string;
  /** The comment it answers. */
  parentId: string | null;
  text: string;
};

/** Comments on a vendor, or replies to a comment there. Sending the same one again changes nothing. */
export const commentOnVendor = async (
  userId: number,
  { id, vendorId, parentId, text }: CommentOnVendorInput,
) => {
  const estateId = await requireVendorsTeam(userId, "vendors.update");

  await db.transaction(async (tx) => {
    // Before anything about it is read, so a merge or another comment can't come between.
    const [vendor] = await tx
      .select()
      .from(vendors)
      .where(and(eq(vendors.id, vendorId), eq(vendors.estateId, estateId)))
      .for("no key update");

    if (!vendor) {
      throw notFound("Vendor");
    }

    if (parentId !== null) {
      const [parent] = await tx
        .select({
          parentId: vendorComments.parentId,
        })
        .from(vendorComments)
        .where(and(eq(vendorComments.id, parentId), eq(vendorComments.vendorId, vendorId)));

      // A reply is only ever to a comment, so a thread is one level deep.
      if (!parent || parent.parentId !== null) {
        throw notFound("Comment");
      }
    }

    const added = await tx
      .insert(vendorComments)
      .values({
        id,
        vendorId,
        parentId,
        authorId: userId,
        text,
        createdAt: DATABASE_NOW,
      })
      .onConflictDoNothing()
      .returning();

    if (added.length > 0) {
      await tellOfVendorComment(tx, { vendor, userId, commentId: id, text });

      return;
    }

    const [saved] = await tx.select().from(vendorComments).where(eq(vendorComments.id, id));

    if (saved?.authorId !== userId || saved.vendorId !== vendorId) {
      throw refused();
    }
  });
};

/** Changes one's own comment. */
export const editVendorComment = async (userId: number, { id, markdown }: EditCommentInput) =>
  await changeComment(userId, id, async (tx, { comment, vendor }) => {
    if (comment.authorId !== userId) {
      throw refused();
    }

    if (comment.text === markdown) {
      return;
    }

    await tx
      .update(vendorComments)
      .set({
        text: markdown,
        editedAt: DATABASE_NOW,
      })
      .where(eq(vendorComments.id, id));
    await tellOfVendorCommentEdit(tx, { vendor, userId, commentId: id, text: markdown });
  });

/** Deletes one's own comment with its replies, or anyone's with the permission for it. */
export const deleteVendorComment = async (userId: number, id: string) =>
  await changeComment(userId, id, async (tx, { comment, canModerate }) => {
    if (comment.authorId !== userId && !canModerate) {
      throw refused();
    }

    const thread = await tx
      .select({
        id: vendorComments.id,
      })
      .from(vendorComments)
      .where(or(eq(vendorComments.id, id), eq(vendorComments.parentId, id)));
    const ids = thread.map((each) => each.id);
    const reactions = await tx
      .delete(vendorCommentReactions)
      .where(inArray(vendorCommentReactions.commentId, ids))
      .returning();

    for (const sourceId of [...ids, ...reactions.map(getReactionSourceId)]) {
      await takeBack(tx, sourceId);
    }

    await tx.delete(vendorComments).where(eq(vendorComments.id, id));
  });

/** Adds the person's reaction to a comment, or takes it back. */
export const reactToVendorComment = async (
  userId: number,
  { id, emoji, isOn }: ReactToCommentInput,
) =>
  await changeComment(userId, id, async (tx, { comment, vendor }) => {
    if (!isOn) {
      await tx
        .delete(vendorCommentReactions)
        .where(
          and(
            eq(vendorCommentReactions.commentId, id),
            eq(vendorCommentReactions.userId, userId),
            eq(vendorCommentReactions.emoji, emoji),
          ),
        );
      await takeBack(tx, getReactionSourceId({ commentId: id, userId, emoji }));

      return;
    }

    const added = await tx
      .insert(vendorCommentReactions)
      .values({
        commentId: id,
        userId,
        emoji,
        createdAt: DATABASE_NOW,
      })
      .onConflictDoNothing()
      .returning();

    if (added.length > 0) {
      await tellOfVendorCommentReaction(tx, {
        vendor,
        userId,
        commentId: id,
        authorId: comment.authorId,
        emoji,
      });
    }
  });

type FoundComment = {
  comment: typeof vendorComments.$inferSelect;
  vendor: typeof vendors.$inferSelect;
  /** Whether the person may delete anyone's. */
  canModerate: boolean;
};

/** Runs a change to a comment of the person's estate, with its vendor locked, and gives the vendor's id. */
const changeComment = async (
  userId: number,
  id: string,
  change: (tx: Tx, found: FoundComment) => Promise<void>,
) => {
  const estateId = await requireVendorsTeam(userId, "vendors.update");
  const canModerate = await hasActivePermission(userId, "vendors.moderate");

  return await db.transaction(async (tx) => {
    const [vendor] = await tx
      .select()
      .from(vendors)
      .where(
        and(
          eq(vendors.estateId, estateId),
          inArray(
            vendors.id,
            tx
              .select({
                id: vendorComments.vendorId,
              })
              .from(vendorComments)
              .where(eq(vendorComments.id, id)),
          ),
        ),
      )
      .for("no key update");
    // Read under the lock, for what someone else did to it meanwhile.
    const [comment] = await tx.select().from(vendorComments).where(eq(vendorComments.id, id));

    if (!vendor || !comment) {
      throw notFound("Comment");
    }

    await change(tx, { comment, vendor, canModerate });

    return vendor.id;
  });
};

const notFound = (what: "Vendor" | "Comment") =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message: `${what} not found`,
  });

const refused = () =>
  new AppError(AppErrorCode.UNAUTHORIZED, {
    message: "Not authorized to perform this action.",
  });
