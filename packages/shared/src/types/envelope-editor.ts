import { z } from "zod";

import { DocumentMetaSchema } from "../records/rows.ts";
import { EnvelopeItemSchema } from "../records/rows.ts";
import { EnvelopeSchema } from "../records/rows.ts";
import { EstateSchema } from "../records/rows.ts";
import { ZFieldSchema } from "./field.ts";
import { ZRecipientLiteSchema } from "./recipient.ts";

/**
 * A subset of the full envelope response schema used for the envelope editor.
 *
 * Internal usage only.
 */
export const ZEditorEnvelopeSchema = EnvelopeSchema.pick({
  status: true,
  id: true,
  completedAt: true,
  deletedAt: true,
  title: true,
  authOptions: true,
  userId: true,
  estateId: true,
}).extend({
  documentMeta: DocumentMetaSchema.pick({
    signingOrder: true,
    distributionMethod: true,
    id: true,
    message: true,
    timezone: true,
    dateFormat: true,
  }),
  recipients: ZRecipientLiteSchema.array(),
  fields: ZFieldSchema.array(),
  envelopeItems: EnvelopeItemSchema.pick({
    envelopeId: true,
    id: true,
    title: true,
    documentDataId: true,
  }).array(),
  team: EstateSchema.pick({
    id: true,
  }),
  user: z.object({
    id: z.number(),
    name: z.string(),
    email: z.string(),
  }),
});

export type TEditorEnvelope = z.infer<typeof ZEditorEnvelopeSchema>;
