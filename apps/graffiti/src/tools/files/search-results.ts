import { z } from "zod";

/** The files a search found. */
export const ZFoundFilesSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    about: z.string(),
    isPhoto: z.boolean(),
    status: z
      .object({
        label: z.string(),
        tone: z.enum(["positive", "neutral", "info", "danger"]),
      })
      .nullable(),
    href: z.string(),
  }),
);

export type FoundFile = z.infer<typeof ZFoundFilesSchema>[number];
