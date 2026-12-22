import { ZEnvelopeIdQuerySchema } from "@graffiti/shared/types/signing/recipient-signing.ts";

import { getEnvelopeItemsByToken } from "~/server/envelope/get-envelope-items-by-token";
import { defineSignTokenHandler } from "~/server/signing/sign-token-route";

/**
 * The items of the recipient's document, for downloading: `?envelopeId=`. Answers `{ data }`.
 */
export const GET = defineSignTokenHandler(ZEnvelopeIdQuerySchema, async ({ token, input }) => ({
  data: await getEnvelopeItemsByToken({
    envelopeId: input.envelopeId,
    token,
  }),
}));
