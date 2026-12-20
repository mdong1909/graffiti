import { ZNameSchema } from '@graffiti/lib/types/name';
import { ZRegistrationResponseJSONSchema } from '@graffiti/lib/types/webauthn';
import { z } from 'zod';

export const ZCreatePasskeyRequestSchema = z.object({
  passkeyName: ZNameSchema,
  verificationResponse: ZRegistrationResponseJSONSchema,
});

export const ZCreatePasskeyResponseSchema = z.void();

export type TCreatePasskeyRequest = z.infer<typeof ZCreatePasskeyRequestSchema>;
export type TCreatePasskeyResponse = z.infer<typeof ZCreatePasskeyResponseSchema>;
