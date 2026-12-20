import { RecipientSchema } from '@graffiti/db/zod';
import { z } from 'zod';

// Common schemas between envelope routes.

export const ZRecipientWithSigningUrlSchema = RecipientSchema.pick({
  id: true,
  name: true,
  email: true,
  token: true,
  role: true,
  signingOrder: true,
}).extend({
  signingUrl: z.string().describe('The URL which the recipient uses to sign the document.'),
});
