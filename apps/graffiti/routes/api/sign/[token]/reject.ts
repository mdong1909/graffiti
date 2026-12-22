import { ZRejectDocumentWithTokenRequestSchema } from "@graffiti/shared/types/signing/recipient-signing.ts";

import { rejectDocumentWithToken } from "~/tools/esignature/signing/reject-document-with-token.server";
import { defineSignTokenHandler } from "~/tools/esignature/signing/sign-token-route.server";

export const POST = defineSignTokenHandler(
  ZRejectDocumentWithTokenRequestSchema,
  async ({ token, input, viewer, requestMetadata }) => {
    await rejectDocumentWithToken({
      token,
      id: {
        type: "envelopeId",
        id: input.envelopeId,
      },
      reason: input.reason,
      viewerId: viewer?.userId,
      requestMetadata,
    });
  },
);
