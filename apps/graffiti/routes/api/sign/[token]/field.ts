import { signEnvelopeField } from '@graffiti/lib/server-only/field/sign-envelope-field';
import {
  ZSignEnvelopeFieldRequestSchema,
  ZSignEnvelopeFieldResponseSchema,
} from '@graffiti/lib/types/signing/sign-envelope-field';

import { defineSignTokenHandler } from '~/server/signing/sign-token-route';

/**
 * Inserts or clears one field's value. Answers `{ signedFields }`: every field the request changed.
 */
export const POST = defineSignTokenHandler(
  ZSignEnvelopeFieldRequestSchema,
  async ({ token, input, viewer, requestMetadata }) =>
    ZSignEnvelopeFieldResponseSchema.parse(
      await signEnvelopeField({
        ...input,
        token,
        userId: viewer?.id,
        requestMetadata,
      }),
    ),
);
