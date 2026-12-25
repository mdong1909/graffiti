import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { z } from "zod";

export const MAX_ISSUE_TITLE = 255;
export const MAX_COMMENT = 5000;

/** With one update. */
export const MAX_COMMENT_FILES = 20;

const ZTitleSchema = z.string().trim().min(1).max(MAX_ISSUE_TITLE);

export const ZCreateIssueSchema = z.object({
  title: ZTitleSchema,
});

/** Only what is given changes. */
export const ZUpdateIssueSchema = z.object({
  id: z.string(),
  title: ZTitleSchema.optional(),
  description: z.string().trim().max(5000).optional(),
  status: z.enum(IssueStatus).optional(),
  ownerId: z.number().int().optional(),
  /** `YYYY-MM-DD`. */
  dueOn: z.iso.date().nullable().optional(),
  categoryIds: z.array(z.string()).max(50).optional(),
});

export const ZFollowIssueSchema = z.object({
  id: z.string(),
  isFollowing: z.boolean(),
});

export const ZReadIssueSchema = z.object({
  id: z.string(),
});

export const ZReadAllIssuesSchema = z.object({});

export const ZCommentIssueSchema = z
  .object({
    id: z.string(),
    text: z.string().trim().max(MAX_COMMENT),
    fileIds: z.array(z.string()).max(MAX_COMMENT_FILES),
  })
  .refine(({ text, fileIds }) => text !== "" || fileIds.length > 0, {
    message: "An update needs words or a file",
  });

export const ZEditCommentSchema = z.object({
  commentId: z.string(),
  text: z.string().trim().min(1).max(MAX_COMMENT),
});

export const ZCommentSchema = z.object({
  commentId: z.string(),
});

export const ZIssueFileSchema = z.object({
  id: z.string(),
  fileId: z.string(),
});

export const ZIssueTenderSchema = z.object({
  id: z.string(),
  tenderId: z.string(),
});

export type UpdateIssueInput = z.infer<typeof ZUpdateIssueSchema>;
export type CommentIssueInput = z.infer<typeof ZCommentIssueSchema>;
export type EditCommentInput = z.infer<typeof ZEditCommentSchema>;
export type IssueFileInput = z.infer<typeof ZIssueFileSchema>;
export type IssueTenderInput = z.infer<typeof ZIssueTenderSchema>;
