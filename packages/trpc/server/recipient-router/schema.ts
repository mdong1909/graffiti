import { ZRecipientAccessAuthSchema, ZRecipientActionAuthSchema } from '@graffiti/lib/types/document-auth';
import { zEmail } from '@graffiti/lib/utils/zod';
import { z } from 'zod';

export const ZCompleteDocumentWithTokenMutationSchema = z.object({
  token: z.string(),
  envelopeId: z.string(),
  accessAuthOptions: ZRecipientAccessAuthSchema.optional(),
  nextSigner: z
    .object({
      email: zEmail().max(254),
      name: z.string().min(1).max(255),
    })
    .optional(),
  recipientOverride: z
    .object({
      email: zEmail().trim().toLowerCase().max(254).optional(),
      name: z.string().max(255).optional(),
    })
    .optional(),
});

/**
 * Discriminated response: SES envelopes return `{ status: 'SIGNED' }` after
 * the in-place completion; TSP (AES/QES) envelopes return
 * `{ status: 'REDIRECT', redirectUrl, sessionId }` pointing at the credential-scope
 * OAuth authorize endpoint for the given `CscSession`. `{ status: 'ALREADY_SIGNED' }` is returned when
 * the recipient had already signed prior to this request (retries, stale
 * tabs, concurrent submissions) so callers can notify the user instead of
 * erroring. Frontend callers can branch on `status` — existing callers
 * ignored the response and remain compatible.
 */
export const ZCompleteDocumentWithTokenResponseSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('REDIRECT'), redirectUrl: z.string(), sessionId: z.string() }),
  z.object({ status: z.literal('SIGNED') }),
  z.object({ status: z.literal('ALREADY_SIGNED') }),
]);

export const ZRejectDocumentWithTokenMutationSchema = z.object({
  token: z.string(),
  envelopeId: z.string(),
  reason: z.string(),
  authOptions: ZRecipientActionAuthSchema.optional(),
});
