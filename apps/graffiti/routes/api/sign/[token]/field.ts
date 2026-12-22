import {
  ZSignEnvelopeFieldRequestSchema,
  ZSignEnvelopeFieldResponseSchema,
} from "@graffiti/shared/types/signing/sign-envelope-field.ts";

import { signEnvelopeField } from "~/tools/esignature/signing/sign-envelope-field.server";
import { defineSignTokenHandler } from "~/tools/esignature/signing/sign-token-route.server";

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
