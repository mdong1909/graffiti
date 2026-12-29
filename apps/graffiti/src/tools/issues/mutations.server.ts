import { askGemma } from "@graffiti/server/ai/gemma.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";

import type { FateContext } from "../../server/fate/context";
import { readRecord, viewerMutation } from "../../server/fate/define";
import type { FateSelection } from "../../server/fate/define";
import { createIssue, followIssue, readIssues, updateIssue } from "./change-issue.server";
import {
  addProjectVendor,
  createProject,
  removeProjectVendor,
  setIssueProject,
  updateProject,
} from "./change-project.server";
import { commentOnIssue, deleteComment, editComment, eraseComment } from "./comments.server";
import { draftUpdates } from "./draft-updates.server";
import { issueDraftsDataView } from "./drafts.fate.server";
import {
  findIssueRecords,
  findIssuesPageRecord,
  issueDataView,
  issuesPageDataView,
} from "./fate.server";
import {
  linkFile,
  linkTender,
  linkVendor,
  unlinkFile,
  unlinkTender,
  unlinkVendor,
} from "./link-things.server";
import { findProjectRecords, projectDataView } from "./projects.fate.server";
import {
  ZAddIssueVendorSchema,
  ZCommentIssueSchema,
  ZCommentSchema,
  ZCreateIssueSchema,
  ZCreateProjectSchema,
  ZDraftIssuesSchema,
  ZEditCommentSchema,
  ZFollowIssueSchema,
  ZIssueFileSchema,
  ZIssueTenderSchema,
  ZReadAllIssuesSchema,
  ZReadIssueSchema,
  ZIssueVendorSchema,
  ZProjectVendorSchema,
  ZSetIssueProjectSchema,
  ZUpdateIssueSchema,
  ZUpdateProjectSchema,
} from "./schema";
import { shareIssue, stopSharingIssue } from "./share.server";

export const issuesMutations = {
  "issue.create": viewerMutation({
    type: "Issue",
    input: ZCreateIssueSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readIssueRecord(ctx, await createIssue(viewer.id, input), selection),
  }),

  "issue.draft": viewerMutation({
    type: "IssueDrafts",
    input: ZDraftIssuesSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readRecord(
        ctx,
        issueDraftsDataView,
        {
          id: crypto.randomUUID(),
          drafts: JSON.stringify(
            await draftUpdates({ userId: viewer.id, text: input.text, ask: askGemma }),
          ),
        },
        selection,
      ),
  }),

  "issue.update": viewerMutation({
    type: "Issue",
    input: ZUpdateIssueSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readIssueRecord(ctx, await updateIssue(viewer.id, input), selection),
  }),

  "issue.follow": viewerMutation({
    type: "Issue",
    input: ZFollowIssueSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readIssueRecord(ctx, await followIssue(viewer.id, input), selection),
  }),

  "issue.read": viewerMutation({
    type: "Issue",
    input: ZReadIssueSchema,
    resolve: async ({ ctx, viewer, input, selection }) => {
      await readIssues(viewer.id, [input.id]);

      return await readIssueRecord(ctx, input.id, selection);
    },
  }),

  "issue.readAll": viewerMutation({
    type: "IssuesPage",
    input: ZReadAllIssuesSchema,
    resolve: async ({ ctx, viewer, selection }) => {
      await readIssues(viewer.id);

      const record = await findIssuesPageRecord(ctx);

      if (!record) {
        throw notFound();
      }

      return await readRecord(ctx, issuesPageDataView, record, selection);
    },
  }),

  "issue.comment": viewerMutation({
    type: "Issue",
    input: ZCommentIssueSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readIssueRecord(ctx, await commentOnIssue(viewer.id, input), selection),
  }),

  "issue.editComment": viewerMutation({
    type: "Issue",
    input: ZEditCommentSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readIssueRecord(ctx, await editComment(viewer.id, input), selection),
  }),

  "issue.deleteComment": viewerMutation({
    type: "Issue",
    input: ZCommentSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readIssueRecord(ctx, await deleteComment(viewer.id, input.commentId), selection),
  }),

  "issue.eraseComment": viewerMutation({
    type: "Issue",
    input: ZCommentSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readIssueRecord(ctx, await eraseComment(viewer.id, input.commentId), selection),
  }),

  "issue.addFile": viewerMutation({
    type: "Issue",
    input: ZIssueFileSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readIssueRecord(ctx, await linkFile(viewer.id, input), selection),
  }),

  "issue.removeFile": viewerMutation({
    type: "Issue",
    input: ZIssueFileSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readIssueRecord(ctx, await unlinkFile(viewer.id, input), selection),
  }),

  "issue.addTender": viewerMutation({
    type: "Issue",
    input: ZIssueTenderSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readIssueRecord(ctx, await linkTender(viewer.id, input), selection),
  }),

  "issue.removeTender": viewerMutation({
    type: "Issue",
    input: ZIssueTenderSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readIssueRecord(ctx, await unlinkTender(viewer.id, input), selection),
  }),

  "issue.addVendor": viewerMutation({
    type: "Issue",
    input: ZAddIssueVendorSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readIssueRecord(ctx, await linkVendor(viewer.id, input), selection),
  }),

  "issue.removeVendor": viewerMutation({
    type: "Issue",
    input: ZIssueVendorSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readIssueRecord(ctx, await unlinkVendor(viewer.id, input), selection),
  }),

  "issue.share": viewerMutation({
    type: "Issue",
    input: ZIssueVendorSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readIssueRecord(ctx, await shareIssue(viewer.id, input), selection),
  }),

  "issue.stopSharing": viewerMutation({
    type: "Issue",
    input: ZIssueVendorSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readIssueRecord(ctx, await stopSharingIssue(viewer.id, input), selection),
  }),

  "issue.setProject": viewerMutation({
    type: "Issue",
    input: ZSetIssueProjectSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readIssueRecord(ctx, await setIssueProject(viewer.id, input), selection),
  }),

  "project.create": viewerMutation({
    type: "Project",
    input: ZCreateProjectSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readProjectRecord(ctx, await createProject(viewer.id, input), selection),
  }),

  "project.update": viewerMutation({
    type: "Project",
    input: ZUpdateProjectSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readProjectRecord(ctx, await updateProject(viewer.id, input), selection),
  }),

  "project.addVendor": viewerMutation({
    type: "Project",
    input: ZProjectVendorSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readProjectRecord(ctx, await addProjectVendor(viewer.id, input), selection),
  }),

  "project.removeVendor": viewerMutation({
    type: "Project",
    input: ZProjectVendorSchema,
    resolve: async ({ ctx, viewer, input, selection }) =>
      await readProjectRecord(ctx, await removeProjectVendor(viewer.id, input), selection),
  }),
};

const readProjectRecord = async (ctx: FateContext, id: string, selection: FateSelection) => {
  const [record] = await findProjectRecords(ctx, [id]);

  if (!record) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: "Project not found",
    });
  }

  return await readRecord(ctx, projectDataView, record, selection);
};

const readIssueRecord = async (ctx: FateContext, id: string, selection: FateSelection) => {
  const [record] = await findIssueRecords(ctx, {
    ids: [id],
    withActivity: selection.select.includes("activity"),
  });

  if (!record) {
    throw notFound();
  }

  return await readRecord(ctx, issueDataView, record, selection);
};

const notFound = () =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message: "Issue not found",
  });
