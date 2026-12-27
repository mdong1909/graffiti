import { z } from "zod";

import { DocumentMetaSchema } from "../records/rows.ts";
import { EnvelopeItemSchema } from "../records/rows.ts";
import { EnvelopeSchema } from "../records/rows.ts";
import { EstateSchema } from "../records/rows.ts";
import { ZFieldSchema } from "./field.ts";
import { ZRecipientLiteSchema } from "./recipient.ts";

/**
 * The full envelope response schema.
 *
 * Mainly used for returning a single envelope from the API.
 */
const ZEnvelopeSchema = EnvelopeSchema.pick({
  status: true,
  id: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
  deletedAt: true,
  title: true,
  authOptions: true,
  formValues: true,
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
    documentDataId: true,
    id: true,
    title: true,
  }).array(),
  team: EstateSchema.pick({
    id: true,
    url: true,
  }),
  user: z.object({
    id: z.number(),
    name: z.string(),
    email: z.string(),
  }),
});

export type TEnvelope = z.infer<typeof ZEnvelopeSchema>;
