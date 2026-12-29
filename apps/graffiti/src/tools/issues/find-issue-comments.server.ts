import { isPhotoType } from "@graffiti/shared/files/file-types.ts";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";

import { db } from "../../../db/client";
import {
  estateMembers,
  files,
  issueComments,
  issueFiles,
  issues,
  users,
  vendors,
} from "../../../db/schema/index";
import type { ActiveMembership } from "../../server/team/get-active-team";
import { findPreviewIds } from "../files/find-preview-ids.server";
import { isVisibleFile } from "../files/visible-files.server";
import { findCommentTexts } from "./comment-texts.server";
import { isVisibleIssue } from "./visible-issues.server";

/** What people said about the issues a member can see as it reads now, the earliest first. Deleted comments are left out. */
export const findIssueComments = async (
  member: ActiveMembership,
  issueIds: ReadonlyArray<string>,
) => {
  if (issueIds.length === 0) {
    return [];
  }

  const rows = await db
    .select({
      comment: issueComments,
      authorName: users.name,
      authorEmail: users.email,
      authorImageId: users.avatarImageId,
      authorVendor: vendors.name,
    })
    .from(issueComments)
    .innerJoin(issues, eq(issues.id, issueComments.issueId))
    .innerJoin(users, eq(users.id, issueComments.authorId))
    .leftJoin(
      estateMembers,
      and(
        eq(estateMembers.userId, issueComments.authorId),
        eq(estateMembers.estateId, issues.estateId),
      ),
    )
    .leftJoin(vendors, eq(vendors.id, estateMembers.vendorId))
    .where(
      and(
        isVisibleIssue(member),
        inArray(issueComments.issueId, [...issueIds]),
        isNull(issueComments.deletedAt),
      ),
    )
    .orderBy(asc(issueComments.createdAt), asc(issueComments.id));
  const ids = rows.map(({ comment }) => comment.id);
  const [texts, attached] = await Promise.all([
    findCommentTexts(ids),
    db
      .select({
        id: files.id,
        commentId: issueFiles.commentId,
        name: files.name,
        contentType: files.contentType,
      })
      .from(issueFiles)
      .innerJoin(files, eq(files.id, issueFiles.fileId))
      .where(
        and(inArray(issueFiles.commentId, ids), isNull(files.deletedAt), isVisibleFile(member)),
      )
      .orderBy(asc(files.name)),
  ]);

  const photos = attached.filter(({ contentType }) => isPhotoType(contentType));
  const previewIds = await findPreviewIds(photos.map(({ id }) => id));

  return rows.map(({ comment, authorName, authorEmail, ...author }) => ({
    id: comment.id,
    issueId: comment.issueId,
    authorId: comment.authorId,
    authorName: authorName || authorEmail,
    ...author,
    text: texts.get(comment.id)?.at(-1) ?? "",
    fileNames: attached.flatMap(({ commentId, name }) => (commentId === comment.id ? name : [])),
    photos: photos.flatMap(({ id, commentId, name }) => {
      const previewId = previewIds.get(id);

      return commentId === comment.id && previewId ? { id, name, previewId } : [];
    }),
    at: comment.createdAt.getTime(),
  }));
};
