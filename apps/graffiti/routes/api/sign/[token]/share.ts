import {
  ZShareLinkRequestSchema,
  ZShareLinkResponseSchema,
} from "@graffiti/shared/types/signing/recipient-signing.ts";

import { createOrGetShareLink } from "~/server/share/create-or-get-share-link";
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
