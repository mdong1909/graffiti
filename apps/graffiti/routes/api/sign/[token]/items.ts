import { getEnvelopeItemsByToken } from "@graffiti/lib/server-only/envelope/get-envelope-items-by-token";
import { ZEnvelopeIdQuerySchema } from "@graffiti/lib/types/signing/recipient-signing";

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
