import { z } from "zod";

/**
 * What a sender can ask of a recipient before they open a document. How a recipient confirms their signature is not a
 * choice: the app decides it from who they are (`signer-account.server.ts` in the e-signature tool).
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
export const ZDocumentAuthOptionsSchema = z.preprocess(
  (unknownValue) => ({
    globalAccessAuth:
      unknownValue && typeof unknownValue === "object" && "globalAccessAuth" in unknownValue
        ? processAuthValue(unknownValue.globalAccessAuth)
        : [],
  }),
  z.object({
    globalAccessAuth: z.array(ZDocumentAccessAuthTypesSchema),
  }),
);

/**
 * Authentication options attached to the recipient.
 */
export const ZRecipientAuthOptionsSchema = z.preprocess(
  (unknownValue) => ({
    accessAuth:
      unknownValue && typeof unknownValue === "object" && "accessAuth" in unknownValue
        ? processAuthValue(unknownValue.accessAuth)
        : [],
  }),
  z.object({
    accessAuth: z.array(ZDocumentAccessAuthTypesSchema),
  }),
);

/**
 * Utility function to process the auth value.
 *
 * Converts the old singular auth value to an array of auth values.
 */
const processAuthValue = (value: unknown): Array<unknown> => {
  if (value === null || value === undefined) {
    return [];
  }

  if (Array.isArray(value)) {
    return value;
  }

  return [value];
};

export type TDocumentAuthOptions = z.infer<typeof ZDocumentAuthOptionsSchema>;
export type TDocumentAccessAuth = z.infer<typeof ZDocumentAccessAuthSchema>;
export type TDocumentAccessAuthTypes = z.infer<typeof ZDocumentAccessAuthTypesSchema>;
export type TRecipientAuthOptions = z.infer<typeof ZRecipientAuthOptionsSchema>;
