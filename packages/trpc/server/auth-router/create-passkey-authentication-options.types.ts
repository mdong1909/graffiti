import type { PublicKeyCredentialRequestOptionsJSON } from '@simplewebauthn/server';
import { z } from 'zod';

export const ZCreatePasskeyAuthenticationOptionsRequestSchema = z
  .object({
    preferredPasskeyId: z.number().optional(),
  })
  .optional();

export const ZCreatePasskeyAuthenticationOptionsResponseSchema = z.object({
  tokenReference: z.string(),
  options: z.custom<PublicKeyCredentialRequestOptionsJSON>((value) => typeof value === 'object' && value !== null),
});
