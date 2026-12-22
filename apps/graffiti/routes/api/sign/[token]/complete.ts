import {
  ZCompleteDocumentWithTokenRequestSchema,
  ZCompleteDocumentWithTokenResponseSchema,
} from "@graffiti/shared/types/signing/recipient-signing.ts";

import { completeRecipientSigning } from "~/tools/esignature/signing/complete-recipient-signing.server";
import { defineSignTokenHandler } from "~/tools/esignature/signing/sign-token-route.server";

/**
 * Completes the recipient's signing. Answers `{ status }`: `SIGNED`, `ALREADY_SIGNED`, or `REDIRECT` with the CSC
 * authorize URL for a TSP envelope.
 */
export const POST = defineSignTokenHandler(
  ZCompleteDocumentWithTokenRequestSchema,
  async ({ token, input, viewer, requestMetadata }) =>
    ZCompleteDocumentWithTokenResponseSchema.parse(
      await completeRecipientSigning({
        ...input,
        token,
        userId: viewer?.id,
        requestMetadata,
      }),
    ),
);
