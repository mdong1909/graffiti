import { z } from "zod";

import { DocumentMetaSchema } from "../records/rows.ts";
import { EnvelopeItemSchema } from "../records/rows.ts";
import { EnvelopeSchema } from "../records/rows.ts";
import { TeamSchema } from "../records/rows.ts";
import { ZEnvelopeContentSchema } from "./envelope-content.ts";
import { ZFieldSchema } from "./field.ts";
import { ZRecipientLiteSchema } from "./recipient.ts";

/**
 * The full envelope response schema.
 *
 * Mainly used for returning a single envelope from the API.
 */
const ZEnvelopeSchema = EnvelopeSchema.pick({
  type: true,
  status: true,
  source: true,
  templateType: true,
  id: true,
  createdAt: true,
  updatedAt: true,
  completedAt: true,
  deletedAt: true,
  title: true,
  authOptions: true,
  formValues: true,
  publicTitle: true,
  publicDescription: true,
  userId: true,
  teamId: true,
}).extend({
  documentMeta: DocumentMetaSchema.pick({
    signingOrder: true,
    distributionMethod: true,
    id: true,
    message: true,
    timezone: true,
    dateFormat: true,
    allowDictateNextSigner: true,
    language: true,
  }),
  recipients: ZRecipientLiteSchema.array(),
  fields: ZFieldSchema.array(),
  contents: ZEnvelopeContentSchema.array(),
  envelopeItems: EnvelopeItemSchema.pick({
    envelopeId: true,
    documentDataId: true,
    id: true,
    title: true,
    order: true,
  }).array(),
  team: TeamSchema.pick({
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
