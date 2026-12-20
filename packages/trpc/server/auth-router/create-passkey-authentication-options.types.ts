import type { PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/server';
import { z } from 'zod';

export const ZCreatePasskeyAuthenticationOptionsRequestSchema = z
  .object({
    preferredPasskeyId: z.string().optional(),
  })
  .optional();

export const ZCreatePasskeyAuthenticationOptionsResponseSchema = z.object({
  tokenReference: z.string(),
  options: z.custom<PublicKeyCredentialRequestOptionsJSON>((value) => typeof value === 'object' && value !== null),
});

export type TCreatePasskeyAuthenticationOptionsRequest = z.infer<
  typeof ZCreatePasskeyAuthenticationOptionsRequestSchema
>;
export type TCreatePasskeyAuthenticationOptionsResponse = z.infer<
  typeof ZCreatePasskeyAuthenticationOptionsResponseSchema
>;
