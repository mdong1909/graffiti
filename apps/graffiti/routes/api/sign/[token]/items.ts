import { ZEnvelopeIdQuerySchema } from "@graffiti/shared/types/signing/recipient-signing.ts";

import { getEnvelopeItemsByToken } from "~/tools/esignature/signing/get-envelope-items-by-token.server";
import { defineSignTokenHandler } from "~/tools/esignature/signing/sign-token-route.server";

/**
 * The items of the recipient's document, for downloading: `?envelopeId=`. Answers `{ data }`.
 */
export const GET = defineSignTokenHandler(ZEnvelopeIdQuerySchema, async ({ token, input }) => ({
  data: await getEnvelopeItemsByToken({
    envelopeId: input.envelopeId,
    token,
  }),
}));
