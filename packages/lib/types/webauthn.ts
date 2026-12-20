import { z } from 'zod';
import { AUTHENTICATOR_TRANSPORTS } from '../constants/passkey-transports';
import { isOneOf } from '../utils/one-of';

const ZClientExtensionResults = z.object({
  appid: z.boolean().optional(),
  credProps: z
    .object({
      rk: z.boolean().optional(),
    })
    .optional(),
  hmacCreateSecret: z.boolean().optional(),
});

export const ZAuthenticationResponseJSONSchema = z.object({
  id: z.string(),
  rawId: z.string(),
  response: z.object({
    clientDataJSON: z.string(),
    authenticatorData: z.string(),
    signature: z.string(),
    userHandle: z.string().optional(),
  }),
  authenticatorAttachment: z.union([z.literal('cross-platform'), z.literal('platform')]).optional(),
  clientExtensionResults: ZClientExtensionResults,
  type: z.literal('public-key'),
});

export const ZRegistrationResponseJSONSchema = z.object({
  id: z.string(),
  rawId: z.string(),
  response: z.object({
    clientDataJSON: z.string(),
    attestationObject: z.string(),
    authenticatorData: z.string().optional(),
    // Unknown transports are dropped rather than rejected, so newer browsers can still register.
    transports: z
      .array(z.string())
      .optional()
      .transform((transports) => transports?.filter((transport) => isOneOf(AUTHENTICATOR_TRANSPORTS, transport))),
    publicKeyAlgorithm: z.number().optional(),
    publicKey: z.string().optional(),
  }),
  authenticatorAttachment: z.union([z.literal('cross-platform'), z.literal('platform')]).optional(),
  clientExtensionResults: ZClientExtensionResults.default({}),
  type: z.literal('public-key'),
});

export type TAuthenticationResponseJSONSchema = z.infer<typeof ZAuthenticationResponseJSONSchema>;
export type TRegistrationResponseJSONSchema = z.infer<typeof ZRegistrationResponseJSONSchema>;
