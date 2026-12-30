import { TAG_COLORS } from "@graffiti/shared/tags/colors.ts";
import { z } from "zod";

/** Only what the person changed, since each value sent counts as theirs and the AI then leaves it alone. */
export const ZUpdateFileSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1).max(255).optional(),
  description: z.string().trim().max(2000).optional(),
  /** By name, made if there is none yet. Null when it isn't known. */
  broker: z.string().trim().min(1).max(255).nullable().optional(),
  vendor: z.string().trim().min(1).max(255).nullable().optional(),
});

export const ZSha256Schema = z.string().regex(/^[0-9a-f]{64}$/);

/** What a browser calls the files picked together: a `nanoid`. */
export const ZUploadBatchIdSchema = z.string().regex(/^[\w-]{21}$/);

export const ZFileIdSchema = z.object({
  id: z.string(),
});

export const ZCreateCategoryInputSchema = z.object({
  aliases: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
  filingRules: z.array(z.string().trim().min(1).max(240)).max(8).optional(),
  rulesEnabled: z.boolean().optional(),
  /** Left out for a new tag, it gets the one the fewest tags have. */
  color: z.enum(TAG_COLORS).optional(),
  name: z.string().trim().min(1).max(60),
  /** Left out for a new tag, the AI writes it, and its aliases unless they're given. */
  description: z.string().trim().min(1).max(500).optional(),
});

export const ZUpdateCategoryInputSchema = ZCreateCategoryInputSchema.extend({
  id: z.string(),
  description: z.string().trim().min(1).max(500),
});

/** Only the categories the person changed, by id, so the others still count as whoever's they were. */
export const ZSetFileCategoriesInputSchema = z
  .object({
    id: z.string(),
    description: z.string().trim().max(2000).optional(),
    editToken: z.uuid().optional(),
    undoToken: z.uuid().optional(),
    add: z.array(z.string()).max(200),
    remove: z.array(z.string()).max(200),
  })
  .strict()
  .refine(
    ({ undoToken, editToken, add, remove, description }) =>
      !undoToken || (!editToken && !add.length && !remove.length && description === undefined),
  )
  .refine(({ add, remove }) => new Set([...add, ...remove]).size === add.length + remove.length, {
    message: "A category is named twice",
  });

export type CreateCategoryInput = z.infer<typeof ZCreateCategoryInputSchema>;
export type UpdateCategoryInput = z.infer<typeof ZUpdateCategoryInputSchema>;
export type SetFileCategoriesInput = z.infer<typeof ZSetFileCategoriesInputSchema>;
export type UpdateFileInput = z.infer<typeof ZUpdateFileSchema>;

export const ZMergeTagsInputSchema = z.object({
  from: z.string().min(1).max(100),
  to: z.string().min(1).max(100),
  sourceVersion: z.string().max(20_000),
  targetVersion: z.string().max(20_000),
});
export type MergeTagsInput = z.infer<typeof ZMergeTagsInputSchema>;
export const ZRestoreAliasesInputSchema = z.object({
  id: z.string().min(1),
  expected: z.array(z.string().max(60)).max(12),
  aliases: z.array(z.string().trim().min(1).max(60)).max(12),
});
export type RestoreAliasesInput = z.infer<typeof ZRestoreAliasesInputSchema>;

export const ZReviewRuleInputSchema = z.object({
  id: z.string().min(1),
  token: z.string().length(128),
  approve: z.boolean(),
});
