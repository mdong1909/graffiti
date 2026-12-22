import { ZPageImageMetaSchema } from "@graffiti/shared/ai/page-images.ts";
import { z } from "zod";

export const ZDetectRecipientsRequestSchema = z.object({
  envelopeId: z.string().min(1).describe("The ID of the envelope to detect recipients from."),
  teamId: z.number().describe("The ID of the team the envelope belongs to."),
  pages: z
    .array(ZPageImageMetaSchema)
    .min(1)
    .describe("Describes the page images sent alongside this payload, in order."),
});

export type TDetectRecipientsRequest = z.infer<typeof ZDetectRecipientsRequestSchema>;
