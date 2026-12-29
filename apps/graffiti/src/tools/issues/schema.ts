import { IssueStatus } from "@graffiti/shared/records/enums.ts";
import { ZVendorNameSchema } from "@graffiti/shared/vendors/inputs.ts";
import { z } from "zod";

export const MAX_ISSUE_TITLE = 255;
export const MAX_COMMENT = 5000;

/** With one update. */
export const MAX_COMMENT_FILES = 20;

const ZTitleSchema = z.string().trim().min(1).max(MAX_ISSUE_TITLE);

const ZDescriptionSchema = z.string().trim().max(5000);

export const ZCreateIssueSchema = z.object({
  title: ZTitleSchema,
  description: ZDescriptionSchema.optional(),
  /** Its vendors see it. Without one, only the estate does, and the vendor of a contractor who opens it. */
  projectId: z.string().optional(),
});

/** Only what is given changes. */
export const ZUpdateIssueSchema = z.object({
  id: z.string(),
  title: ZTitleSchema.optional(),
  description: ZDescriptionSchema.optional(),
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

/** By name: one there is, or a new one. */
export const ZAddIssueVendorSchema = z.object({
  id: z.string(),
  vendor: ZVendorNameSchema,
});

export const ZIssueVendorSchema = z.object({
  id: z.string(),
  vendorId: z.string(),
});

export const MAX_PROJECT_NAME = 100;

const ZProjectNameSchema = z.string().trim().min(1).max(MAX_PROJECT_NAME);

const ZProjectVendorIdsSchema = z.array(z.string()).max(50);

export const ZCreateProjectSchema = z.object({
  name: ZProjectNameSchema,
  vendorIds: ZProjectVendorIdsSchema,
});

/** Only what is given changes. */
export const ZUpdateProjectSchema = z.object({
  id: z.string(),
  name: ZProjectNameSchema.optional(),
  isClosed: z.boolean().optional(),
  // Not the whole list, which would put back a vendor that someone else has just taken off.
  addVendorIds: ZProjectVendorIdsSchema.default([]),
  removeVendorIds: ZProjectVendorIdsSchema.default([]),
});

export const ZSetIssueProjectSchema = z.object({
  id: z.string(),
  /** Null takes it out of the one it's in. */
  projectId: z.string().nullable(),
});

/** A long email with its replies, and what the AI can read at once with the open issues. */
export const MAX_PASTE = 20_000;

export const ZDraftIssuesSchema = z.object({
  text: z.string().trim().min(1).max(MAX_PASTE),
});

/** Whisper takes long recordings, but a slip of the thumb shouldn't leave the microphone on. */
export const MAX_UPDATE_SECONDS = 120;
export const MAX_ROUND_SECONDS = 300;

/** What the AI drafted: an update to an open issue, or a new issue. */
export const ZIssueDraftsSchema = z.array(
  z.object({
    /** Null for a new issue. */
    issueId: z.string().nullable(),
    /** A new issue's. */
    title: z.string(),
    text: z.string(),
  }),
);

export type IssueDraft = z.infer<typeof ZIssueDraftsSchema>[number];

export type CreateIssueInput = z.infer<typeof ZCreateIssueSchema>;
export type UpdateIssueInput = z.infer<typeof ZUpdateIssueSchema>;
export type CommentIssueInput = z.infer<typeof ZCommentIssueSchema>;
export type EditCommentInput = z.infer<typeof ZEditCommentSchema>;
export type IssueFileInput = z.infer<typeof ZIssueFileSchema>;
export type IssueTenderInput = z.infer<typeof ZIssueTenderSchema>;
export type AddIssueVendorInput = z.infer<typeof ZAddIssueVendorSchema>;
export type IssueVendorInput = z.infer<typeof ZIssueVendorSchema>;
export type CreateProjectInput = z.infer<typeof ZCreateProjectSchema>;
export type UpdateProjectInput = z.infer<typeof ZUpdateProjectSchema>;
export type SetIssueProjectInput = z.infer<typeof ZSetIssueProjectSchema>;
