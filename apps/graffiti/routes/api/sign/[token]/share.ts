import { createOrGetShareLink } from "@graffiti/lib/server-only/share/create-or-get-share-link";
import {
  ZShareLinkRequestSchema,
  ZShareLinkResponseSchema,
} from "@graffiti/lib/types/signing/recipient-signing";

import { defineSignTokenHandler } from "~/server/signing/sign-token-route";

/**
 * The recipient's share link for the document they signed. Answers `{ slug, email }`.
 */
export const POST = defineSignTokenHandler(ZShareLinkRequestSchema, async ({ token, input }) =>
  ZShareLinkResponseSchema.parse(
    await createOrGetShareLink({
      envelopeId: input.envelopeId,
      token,
    }),
  ),
);
