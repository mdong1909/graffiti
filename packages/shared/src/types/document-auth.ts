import { z } from "zod";

/**
 * ACCOUNT gates opening the document. TWO_FACTOR_AUTH gates completion and also requires
 * account signers to confirm with a password or passkey.
 */
export const ZDocumentAccessAuthTypesSchema = z
  .enum(["ACCOUNT", "TWO_FACTOR_AUTH"])
  .describe("The type of authentication required for the recipient to access the document.");

export const DocumentAccessAuth = ZDocumentAccessAuthTypesSchema.enum;

export const ZDocumentAccessAuthSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal(DocumentAccessAuth.ACCOUNT),
  }),
  z.object({
    type: z.literal(DocumentAccessAuth.TWO_FACTOR_AUTH),
    token: z.string().min(4).max(10),
    method: z.enum(["email", "authenticator"]).default("authenticator").optional(),
  }),
]);

/**
 * Authentication options attached to the document.
 */
export const ZDocumentAuthOptionsSchema = z
  .object({
    globalAccessAuth: z.array(ZDocumentAccessAuthTypesSchema),
  })
  .nullish()
  .transform((options) => options ?? { globalAccessAuth: [] });

/**
 * Authentication options attached to the recipient.
 */
export const ZRecipientAuthOptionsSchema = z
  .object({
    accessAuth: z.array(ZDocumentAccessAuthTypesSchema),
  })
  .nullish()
  .transform((options) => options ?? { accessAuth: [] });

export type TDocumentAuthOptions = z.infer<typeof ZDocumentAuthOptionsSchema>;
export type TDocumentAccessAuth = z.infer<typeof ZDocumentAccessAuthSchema>;
export type TDocumentAccessAuthTypes = z.infer<typeof ZDocumentAccessAuthTypesSchema>;
export type TRecipientAuthOptions = z.infer<typeof ZRecipientAuthOptionsSchema>;
