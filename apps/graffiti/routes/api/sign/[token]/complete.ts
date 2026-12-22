import { completeRecipientSigning } from "@graffiti/lib/server-only/signing/complete-recipient-signing";
import {
  ZCompleteDocumentWithTokenRequestSchema,
  ZCompleteDocumentWithTokenResponseSchema,
} from "@graffiti/lib/types/signing/recipient-signing";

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
