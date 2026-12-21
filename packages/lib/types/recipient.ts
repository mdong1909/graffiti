import { RecipientSchema } from '@graffiti/db/zod';
import { z } from 'zod';

import { zEmail } from '../utils/zod';

/**
 * A lite version of the recipient response schema without relations.
 */
export const ZRecipientLiteSchema = RecipientSchema.pick({
  envelopeId: true,
  role: true,
  readStatus: true,
  signingStatus: true,
  sendStatus: true,
  id: true,
  email: true,
  name: true,
  token: true,
  documentDeletedAt: true,
  expired: true, // !: deprecated Not in use. To be removed in a future migration.
  expiresAt: true,
  expirationNotifiedAt: true,
  signedAt: true,
  authOptions: true,
  signingOrder: true,
  rejectionReason: true,
}).extend({
  // Backwards compatibility.
  documentId: z.number().nullish(),
  templateId: z.number().nullish(),
});

export const ZEnvelopeRecipientLiteSchema = ZRecipientLiteSchema.omit({
  documentId: true,
  templateId: true,
});

export type TRecipientLite = z.infer<typeof ZRecipientLiteSchema>;
export type TEnvelopeRecipientLite = z.infer<typeof ZEnvelopeRecipientLiteSchema>;

export const ZRecipientEmailSchema = z.union([z.literal(''), zEmail('Invalid email').trim().toLowerCase().max(254)]);

/**
 * Signing order for a recipient, for use in request schemas.
 *
 * Response schemas intentionally do not use this: existing rows may hold values
 * that predate the constraint, and reads must not fail because of it.
 */
export const ZRecipientSigningOrderSchema = z
  .number()
  .int('Signing order must be an integer')
  .min(0, 'Signing order must be equal to or greater than 0');
