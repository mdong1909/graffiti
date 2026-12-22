import { z } from "zod";

import { ZAuthenticationResponseJSONSchema } from "./webauthn.ts";

const ZPasswordProofSchema = z.object({
  type: z.literal("PASSWORD"),
  password: z.string().min(1).max(512),
});

const ZPasskeyProofSchema = z.object({
  type: z.literal("PASSKEY"),
  challengeId: z.string().min(1).max(64),
  authenticationResponse: ZAuthenticationResponseJSONSchema,
});

/**
 * How someone with an account confirms that it is them who signs.
 */
export const ZConfirmSigningRequestSchema = z.discriminatedUnion("type", [
  ZPasswordProofSchema,
  ZPasskeyProofSchema,
]);

export const ZConfirmSigningResponseSchema = z.object({
  confirmationId: z.string(),
});

/**
 * How someone confirms that it is them before a passkey is added to their account. The emailed code is only for someone
 * with no password and no passkey.
 */
export const ZPasskeyProofRequestSchema = z.discriminatedUnion("type", [
  ZPasswordProofSchema,
  ZPasskeyProofSchema,
  z.object({
    type: z.literal("EMAIL_CODE"),
    code: z.string().regex(/^\d{6}$/),
  }),
]);

/**
 * WebAuthn request options for the browser, which checks them itself.
 */
export const ZPasskeyChallengeOptionsSchema = z.looseObject({
  challenge: z.string(),
});

export const ZPasskeyChallengeResponseSchema = z.object({
  challengeId: z.string(),
  options: ZPasskeyChallengeOptionsSchema,
});

export type TConfirmSigningRequest = z.infer<typeof ZConfirmSigningRequestSchema>;
export type TPasskeyProofRequest = z.infer<typeof ZPasskeyProofRequestSchema>;

/**
 * What someone can confirm who they are with.
 */
export type TConfirmationMethods = {
  hasPassword: boolean;
  hasPasskey: boolean;
};
