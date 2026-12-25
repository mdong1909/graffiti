import { z } from "zod";

const ZDaySchema = z.iso.date().nullable();

/** Null for a day the contract doesn't have. */
const ZContractDatesSchema = z
  .object({
    startsOn: ZDaySchema,
    endsOn: ZDaySchema,
  })
  .refine(({ startsOn, endsOn }) => startsOn === null || endsOn === null || startsOn <= endsOn, {
    message: "The last day is before the first",
  });

/** Only what the person changed, since each value sent counts as theirs and the AI then leaves it alone. */
export const ZUpdateFileSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1).max(255).optional(),
  description: z.string().trim().max(2000).optional(),
  /** By name, made if there is none yet. Null when it isn't known. */
  vendor: z.string().trim().min(1).max(255).nullable().optional(),
  dates: ZContractDatesSchema.optional(),
});

/** The dates the person was shown, so they never confirm ones they didn't see. */
export const ZConfirmFileDatesSchema = z.object({
  id: z.string(),
  dates: ZContractDatesSchema,
});

export const ZFileIdSchema = z.object({
  id: z.string(),
});

export const ZCreateCategoryInputSchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().min(1).max(500),
});

export const ZUpdateCategoryInputSchema = ZCreateCategoryInputSchema.extend({
  id: z.string(),
});

/** Only the categories the person changed, by id, so the others still count as whoever's they were. */
export const ZSetFileCategoriesInputSchema = z
  .object({
    id: z.string(),
    add: z.array(z.string()).max(200),
    remove: z.array(z.string()).max(200),
  })
  .refine(({ add, remove }) => new Set([...add, ...remove]).size === add.length + remove.length, {
    message: "A category is named twice",
  });

export type CreateCategoryInput = z.infer<typeof ZCreateCategoryInputSchema>;
export type UpdateCategoryInput = z.infer<typeof ZUpdateCategoryInputSchema>;
export type SetFileCategoriesInput = z.infer<typeof ZSetFileCategoriesInputSchema>;
export type UpdateFileInput = z.infer<typeof ZUpdateFileSchema>;
export type ConfirmFileDatesInput = z.infer<typeof ZConfirmFileDatesSchema>;
