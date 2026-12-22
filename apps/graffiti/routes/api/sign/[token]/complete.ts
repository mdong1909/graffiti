import {
  ZCompleteDocumentWithTokenRequestSchema,
  ZCompleteDocumentWithTokenResponseSchema,
} from "@graffiti/shared/types/signing/recipient-signing.ts";

import { completeRecipientSigning } from "~/server/signing/complete-recipient-signing";
import { defineSignTokenHandler } from "~/server/signing/sign-token-route";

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
