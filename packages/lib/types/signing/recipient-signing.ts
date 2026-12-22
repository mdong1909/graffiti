import {
  ZRecipientAccessAuthSchema,
  ZRecipientActionAuthSchema,
} from "@graffiti/lib/types/document-auth";
import { ZEnvelopeAttachmentTypeSchema } from "@graffiti/lib/types/envelope-attachment";
import { zEmail } from "@graffiti/lib/utils/zod";
import { z } from "zod";

export const ZCompleteDocumentWithTokenRequestSchema = z.object({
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
  authOptions: ZRecipientActionAuthSchema.optional(),
});

export const ZSigningStatusResponseSchema = z.object({
  status: z.enum(["PENDING", "PROCESSING", "COMPLETED", "REJECTED"]),
});

export const ZEnvelopeIdQuerySchema = z.object({
  envelopeId: z.string().min(1),
});

export const ZEnvelopeItemsByTokenResponseSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      envelopeId: z.string(),
      title: z.string(),
      order: z.number(),
    }),
  ),
});

export const ZAttachmentsByTokenResponseSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      type: ZEnvelopeAttachmentTypeSchema,
      label: z.string(),
      data: z.string(),
    }),
  ),
});

// Dates are coerced because the browser reads them back from the route's JSON.
export const ZAccessAuth2FAEmailResponseSchema = z.object({
  success: z.boolean(),
  expiresAt: z.coerce.date(),
});

export const ZAccessAuthExternal2FACodeResponseSchema = z.object({
  expiresAt: z.coerce.date(),
});

export const ZShareLinkRequestSchema = z.object({
  envelopeId: z.string().min(1),
});

export const ZShareLinkResponseSchema = z.object({
  slug: z.string(),
  email: z.string(),
});

export const ZCscSignEnvelopeRequestSchema = z.object({
  sessionId: z.string().min(1),
});

export const ZCscSignEnvelopeResponseSchema = z.object({
  outcome: z.enum(["signed", "already_signed"]),
});

export type TCompleteDocumentWithTokenRequest = z.infer<
  typeof ZCompleteDocumentWithTokenRequestSchema
>;
export type TRejectDocumentWithTokenRequest = z.infer<typeof ZRejectDocumentWithTokenRequestSchema>;
