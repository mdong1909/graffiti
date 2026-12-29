import { CHANGE_ISSUES, hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import {
  events,
  files,
  issueComments,
  issueCommentTexts,
  issueFiles,
  issueFollowers,
  issues,
} from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { RECORDING_TIME } from "../../server/events/recording-time";
import { takeBack } from "../../server/notifications/notify";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { dropCommentReactions } from "../feed/comment-reactions.server";
import { dropIssueComment } from "../feed/post-activity.server";
import { isAttachableFile } from "../files/visible-files.server";
import { lockIssue } from "./change-issue.server";
import { PROGRESS_KINDS } from "./events";
import { markRead } from "./insert-issue.server";
import { findLinkedEvents } from "./linked-events.server";
import { saveReferences } from "./references.server";
import { requireIssuesMembership } from "./require-issues-team.server";
import type { CommentIssueInput, EditCommentInput } from "./schema";
import { tellOfEdit } from "./tell.server";
import { isVisibleIssue } from "./visible-issues.server";

/** Adds an update to an issue: words, files the estate already has, or both. */
export const commentOnIssue = async (userId: number, { id, text, fileIds }: CommentIssueInput) => {
  const member = await requireIssuesMembership(userId, CHANGE_ISSUES);
  const { estateId } = member;
  const now = new Date();

  await db.transaction(async (tx) => {
    const issue = await lockIssue(tx, member, id);

    await assertAttachable(tx, member, fileIds);

    const [comment] = await tx
      .insert(issueComments)
      .values({
        issueId: id,
        authorId: userId,
        createdAt: now,
      })
      .returning({
        id: issueComments.id,
      });

    await tx.insert(issueCommentTexts).values({
      commentId: comment.id,
      text,
      createdAt: now,
    });
    await saveReferences(tx, { estateId, issueId: id, commentId: comment.id, text });

    if (fileIds.length > 0) {
      await tx
        .insert(issueFiles)
        .values(
          [...new Set(fileIds)].map((fileId) => ({
            issueId: id,
            fileId,
            commentId: comment.id,
            createdAt: RECORDING_TIME,
          })),
        )
        .onConflictDoNothing();
    }

    await tx
      .update(issues)
      .set({
        lastUpdateAt: now,
      })
      .where(eq(issues.id, id));
    await markRead(tx, userId, [id], now);

    // So they hear the replies. The owner does anyway.
    if (issue.ownerId !== userId) {
      await tx
        .insert(issueFollowers)
        .values({
          issueId: id,
          userId,
        })
        .onConflictDoNothing();
    }

    await recordEvent(tx, {
      kind: "issues.commented",
      estateId,
      actor: {
        userId,
      },
      thingId: id,
      data: {
        title: issue.title,
        commentId: comment.id,
      },
    });
  });

  return id;
};

/** Changes one's own comment. What it said before is kept for an admin. */
export const editComment = async (userId: number, { commentId, text }: EditCommentInput) =>
  await changeComment(userId, commentId, async (tx, { comment, issue }) => {
    if (comment.authorId !== userId) {
      throw refused();
    }

    if (comment.deletedAt) {
      throw notFound();
    }

    const now = new Date();

    await tx.insert(issueCommentTexts).values({
      commentId,
      text,
      createdAt: now,
    });
    await tx
      .update(issueComments)
      .set({
        editedAt: now,
      })
      .where(eq(issueComments.id, commentId));
    await saveReferences(tx, { estateId: issue.estateId, issueId: issue.id, commentId, text });
    await tellOfEdit(tx, { id: commentId, authorId: userId, issue, text });
  });

/** Deletes one's own comment, or anyone's with `issues.erase`. A line stays in its place. */
export const deleteComment = async (userId: number, commentId: string) =>
  await changeComment(userId, commentId, async (tx, { comment, issue, canErase }) => {
    if (comment.authorId !== userId && !canErase) {
      throw refused();
    }

    if (comment.deletedAt) {
      return;
    }

    await tx
      .update(issueComments)
      .set({
        deletedAt: new Date(),
        deletedById: userId,
      })
      .where(eq(issueComments.id, commentId));
    await saveReferences(tx, { estateId: issue.estateId, issueId: issue.id, commentId, text: "" });
    await takeBack(tx, commentId);
    await dropCommentReactions(tx, commentId);
    await dropIssueComment(tx, { issueId: comment.issueId, commentId });
    await resetLastUpdate(tx, comment.issueId);
  });

/** Removes every text a comment has had, for good, and deletes it if it wasn't. */
export const eraseComment = async (userId: number, commentId: string) =>
  await changeComment(userId, commentId, async (tx, { comment, issue, canErase }) => {
    if (!canErase) {
      throw refused();
    }

    const now = new Date();

    await tx
      .update(issueCommentTexts)
      .set({
        text: "",
      })
      .where(eq(issueCommentTexts.commentId, commentId));
    await tx
      .update(issueComments)
      .set({
        deletedAt: comment.deletedAt ?? now,
        deletedById: comment.deletedById ?? userId,
        erasedAt: comment.erasedAt ?? now,
        erasedById: comment.erasedById ?? userId,
      })
      .where(eq(issueComments.id, commentId));
    await saveReferences(tx, { estateId: issue.estateId, issueId: issue.id, commentId, text: "" });
    await takeBack(tx, commentId);
    await dropCommentReactions(tx, commentId);
    await dropIssueComment(tx, { issueId: comment.issueId, commentId });
    await resetLastUpdate(tx, comment.issueId);
  });

type FoundComment = {
  comment: typeof issueComments.$inferSelect;
  issue: typeof issues.$inferSelect;
  /** Whether the person may erase anyone's. */
  canErase: boolean;
};

/** Runs a change to a comment on an issue the person may see, with its issue locked, and gives the issue's id. */
const changeComment = async (
  userId: number,
  commentId: string,
  change: (tx: Tx, found: FoundComment) => Promise<void>,
) => {
  const membership = await requireIssuesMembership(userId, CHANGE_ISSUES);
  const canErase = hasPermission(membership, "issues.erase");

  return await db.transaction(async (tx) => {
    const [found] = await tx
      .select({
        issueId: issueComments.issueId,
      })
      .from(issueComments)
      .innerJoin(issues, eq(issues.id, issueComments.issueId))
      .where(and(eq(issueComments.id, commentId), isVisibleIssue(membership)));

    if (!found) {
      throw notFound();
    }

    const issue = await lockIssue(tx, membership, found.issueId);

    // Read again under the lock, for what someone else did to it meanwhile.
    const [comment] = await tx.select().from(issueComments).where(eq(issueComments.id, commentId));

    await change(tx, { comment, issue, canErase });

    return found.issueId;
  });
};

/** Back to the last update that's left, so a deleted comment doesn't keep an issue from going quiet. */
const resetLastUpdate = async (tx: Tx, issueId: string) => {
  const [comment] = await tx
    .select({
      at: issueComments.createdAt,
    })
    .from(issueComments)
    .where(and(eq(issueComments.issueId, issueId), isNull(issueComments.deletedAt)))
    .orderBy(desc(issueComments.createdAt))
    .limit(1);
  const [progress] = await tx
    .select({
      at: events.createdAt,
    })
    .from(events)
    .where(and(eq(events.thingId, issueId), inArray(events.kind, [...PROGRESS_KINDS])))
    .orderBy(desc(events.createdAt))
    .limit(1);
  const [issue] = await tx
    .select({
      estateId: issues.estateId,
      createdAt: issues.createdAt,
    })
    .from(issues)
    .where(eq(issues.id, issueId));

  const linked = await findLinkedEvents(tx, issue.estateId, [issueId]);

  const last = [comment?.at, progress?.at, linked.at(-1)?.event.createdAt, issue.createdAt]
    .filter((at) => at !== undefined)
    .reduce((latest, at) => (at > latest ? at : latest));

  await tx
    .update(issues)
    .set({
      lastUpdateAt: last,
    })
    .where(eq(issues.id, issueId));
};

const assertAttachable = async (
  tx: Tx,
  member: ActiveMembership,
  fileIds: ReadonlyArray<string>,
) => {
  if (fileIds.length === 0) {
    return;
  }

  const found = await tx
    .select({
      id: files.id,
    })
    .from(files)
    .where(and(inArray(files.id, [...fileIds]), isAttachableFile(member)));

  if (found.length !== new Set(fileIds).size) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "File not found",
    });
  }
};

const notFound = () =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message: "Comment not found",
  });

const refused = () =>
  new AppError(AppErrorCode.UNAUTHORIZED, {
    message: "Not authorized to perform this action.",
  });
