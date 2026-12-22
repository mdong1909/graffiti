import { EnvelopeType, RecipientRole } from "@graffiti/db/enums";
import { z } from "zod";

import { ZRecipientActionAuthTypesSchema } from "../document-auth";
import { ZRecipientEmailSchema, ZRecipientSigningOrderSchema } from "../recipient";

const ZSetEnvelopeRecipientSchema = z.object({
  id: z.number().optional(),
  clientId: z
    .string()
    .optional()
    .describe(
      "A temporary ID echoed back on the response so newly created recipients can be reconciled",
    ),
  email: ZRecipientEmailSchema,
  name: z.string().max(255),
  role: z.nativeEnum(RecipientRole),
  signingOrder: ZRecipientSigningOrderSchema.optional(),
  actionAuth: z.array(ZRecipientActionAuthTypesSchema).optional().default([]),
});

export const ZSetEnvelopeRecipientsRequestSchema = z.object({
  envelopeId: z.string(),
  envelopeType: z.nativeEnum(EnvelopeType),
  recipients: ZSetEnvelopeRecipientSchema.array(),
});

export type TSetEnvelopeRecipientsRequest = z.infer<typeof ZSetEnvelopeRecipientsRequestSchema>;
