import { z } from "zod";

const SEARCH_PICK_KINDS = [
  "tag",
  "file",
  "issue",
  "equipment",
  "vendor",
  "tender",
  "map",
  "allResults",
  "allFiles",
  "page",
  "theme",
] as const;

export type SearchPickKind = (typeof SEARCH_PICK_KINDS)[number];

/** A search someone made: what they typed, how much it found and what they opened, if anything. */
export const ZLogSearchInputSchema = z.object({
  query: z.string().trim().min(1).max(1024),
  resultCount: z.number().int().min(0).max(1_000_000),
  picked: z
    .object({
      kind: z.enum(SEARCH_PICK_KINDS),
      id: z.string().min(1).max(200),
    })
    .nullable(),
});

export type TLogSearchInput = z.infer<typeof ZLogSearchInputSchema>;
