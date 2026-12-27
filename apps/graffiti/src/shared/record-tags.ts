import { z } from "zod";

export const ZTagTargetSchema = z.object({
  kind: z.enum(["Map", "Tenders"]),
  recordId: z.string().min(1).max(100),
});
export type TagTarget = z.infer<typeof ZTagTargetSchema>;
export type { TagChoice } from "@graffiti/shared/tags/vocabulary.ts";
