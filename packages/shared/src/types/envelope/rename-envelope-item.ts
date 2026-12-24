import { z } from "zod";

import { ZDocumentTitleSchema } from "./envelope-schema.ts";

export const ZRenameEnvelopeItemRequestSchema = z.object({
  envelopeId: z.string(),
  envelopeItemId: z.string(),
  title: ZDocumentTitleSchema,
});

export type TRenameEnvelopeItemRequest = z.infer<typeof ZRenameEnvelopeItemRequestSchema>;
