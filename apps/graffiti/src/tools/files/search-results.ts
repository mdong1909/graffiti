import { z } from "zod";

/** The most files one search shows, which leaves room under them for pages and people. */
export const FILE_SEARCH_LIMIT = 8;

/** The files a search found, as `FileSearch` carries them. */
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
