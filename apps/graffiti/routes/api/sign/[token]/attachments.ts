import {
  ZAttachmentsByTokenResponseSchema,
  ZEnvelopeIdQuerySchema,
} from "@graffiti/shared/types/signing/recipient-signing.ts";

import { findAttachmentsByToken } from "~/tools/esignature/signing/find-attachments-by-token.server";
import { defineSignTokenHandler } from "~/tools/esignature/signing/sign-token-route.server";

/**
 * The attachments of the recipient's document: `?envelopeId=`. Answers `{ data }`. Signed-in users read them through
 * fate's `Envelope.attachments`.
 */
export const GET = defineSignTokenHandler(ZEnvelopeIdQuerySchema, async ({ token, input }) =>
  ZAttachmentsByTokenResponseSchema.parse({
    data: await findAttachmentsByToken({
      envelopeId: input.envelopeId,
      token,
    }),
  }),
);
