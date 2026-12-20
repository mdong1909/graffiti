import { EnvelopeContentSchema } from '@graffiti/db/zod';

/**
 * Note: Any changes here will cause backwards incompatible changes to the API.
 */
export const ZEnvelopeContentSchema = EnvelopeContentSchema.pick({
  id: true,
  envelopeId: true,
  envelopeItemId: true,
  contentMeta: true,
  dataContentId: true,
});
