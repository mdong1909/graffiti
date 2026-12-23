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
  /** The name of one of the estate's areas of work. */
  area: z.string().optional(),
  dates: ZContractDatesSchema.optional(),
});

/** The dates the person was shown, so they never confirm ones they didn't see. */
export const ZConfirmFileDatesSchema = z.object({
  id: z.string(),
  dates: ZContractDatesSchema,
});

export const ZEndFileSchema = z.object({
  id: z.string(),
});

export type UpdateFileInput = z.infer<typeof ZUpdateFileSchema>;
export type ConfirmFileDatesInput = z.infer<typeof ZConfirmFileDatesSchema>;
