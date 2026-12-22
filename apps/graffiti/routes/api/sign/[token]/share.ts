import {
  ZShareLinkRequestSchema,
  ZShareLinkResponseSchema,
} from "@graffiti/shared/types/signing/recipient-signing.ts";

import { createOrGetShareLink } from "~/tools/esignature/documents/create-or-get-share-link.server";
import { defineSignTokenHandler } from "~/tools/esignature/signing/sign-token-route.server";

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
