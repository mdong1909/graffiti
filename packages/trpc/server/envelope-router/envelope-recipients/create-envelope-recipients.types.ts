import { RecipientRole } from '@graffiti/db/enums';
import { ZRecipientAccessAuthTypesSchema, ZRecipientActionAuthTypesSchema } from '@graffiti/lib/types/document-auth';
import { ZRecipientEmailSchema, ZRecipientSigningOrderSchema } from '@graffiti/lib/types/recipient';
import { z } from 'zod';

export const ZCreateEnvelopeRecipientSchema = z.object({
  email: ZRecipientEmailSchema,
  name: z.string().max(255),
  role: z.nativeEnum(RecipientRole),
  signingOrder: ZRecipientSigningOrderSchema.optional(),
  accessAuth: z.array(ZRecipientAccessAuthTypesSchema).default([]).optional(),
  actionAuth: z.array(ZRecipientActionAuthTypesSchema).default([]).optional(),
});
