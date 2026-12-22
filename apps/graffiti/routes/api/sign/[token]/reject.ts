import { ZRejectDocumentWithTokenRequestSchema } from "@graffiti/shared/types/signing/recipient-signing.ts";

import { rejectDocumentWithToken } from "~/server/document/reject-document-with-token";
import { defineSignTokenHandler } from "~/server/signing/sign-token-route";

export const POST = defineSignTokenHandler(
  ZRejectDocumentWithTokenRequestSchema,
  async ({ token, input, requestMetadata }) => {
    await rejectDocumentWithToken({
      token,
      id: {
        type: "envelopeId",
        id: input.envelopeId,
      },
      reason: input.reason,
      requestMetadata,
    });
  },
);
