import { z } from "zod";

import { SIGNATURE_DISCLOSURE_VERSIONS } from "../../constants/signature-disclosure.ts";
import { ZDocumentAccessAuthSchema } from "../document-auth.ts";

export const ZCompleteDocumentWithTokenRequestSchema = z.object({
  envelopeId: z.string(),
  accessAuthOptions: ZDocumentAccessAuthSchema.optional(),
  confirmationId: z.string().max(64).optional(),
  /** The version of the signature disclosure the recipient was shown when they pressed Sign. */
  agreedDisclosure: z.enum(SIGNATURE_DISCLOSURE_VERSIONS),
  recipientOverride: z
    .object({
      name: z.string().max(255).optional(),
    })
    .optional(),
});

/**
 * SES envelopes answer `SIGNED` after completing in place. TSP (AES/QES) envelopes answer `REDIRECT` to the
 * credential-scope OAuth authorize endpoint for the `CscSession`. `ALREADY_SIGNED` answers a retried, stale or
 * concurrent completion, so the page moves on instead of showing an error.
 */
export const ZCompleteDocumentWithTokenResponseSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("REDIRECT"),
    redirectUrl: z.string(),
    sessionId: z.string(),
  }),
  z.object({
    status: z.literal("SIGNED"),
  }),
  z.object({
    status: z.literal("ALREADY_SIGNED"),
  }),
]);

export const ZRejectDocumentWithTokenRequestSchema = z.object({
  envelopeId: z.string(),
  reason: z.string(),
});

export const ZSigningStatusResponseSchema = z.object({
  status: z.enum(["PENDING", "PROCESSING", "COMPLETED", "REJECTED", "CANCELLED"]),
});

export type TSigningStatus = z.infer<typeof ZSigningStatusResponseSchema>["status"];

export const ZEnvelopeIdQuerySchema = z.object({
  envelopeId: z.string().min(1),
});

export const ZEnvelopeItemsByTokenResponseSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      envelopeId: z.string(),
      title: z.string(),
    }),
  ),
});

// Dates are coerced because the browser reads them back from the route's JSON.
export const ZAccessAuth2FAEmailResponseSchema = z.object({
  success: z.boolean(),
  expiresAt: z.coerce.date(),
});

export const ZCscSignEnvelopeRequestSchema = z.object({
  sessionId: z.string().min(1),
});

export const ZCscSignEnvelopeResponseSchema = z.object({
  outcome: z.enum(["signed", "already_signed"]),
});

export type TEnvelopeItemsByTokenResponse = z.infer<typeof ZEnvelopeItemsByTokenResponseSchema>;

export type TCompleteDocumentWithTokenRequest = z.infer<
  typeof ZCompleteDocumentWithTokenRequestSchema
>;
export type TRejectDocumentWithTokenRequest = z.infer<typeof ZRejectDocumentWithTokenRequestSchema>;
