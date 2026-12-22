import { z } from "zod";

import { External2FA } from "~/server/external-2fa/external-2fa";
import { defineSignTokenHandler } from "~/server/signing/sign-token-route";

/**
 * Asks the team's external 2FA endpoint to deliver the recipient a code. Answers `{ expiresAt }`.
 */
export const POST = defineSignTokenHandler(
  z.object({}),
  async ({ token, requestMetadata }) =>
    await External2FA.requestCode({
      token,
      requestMetadata,
    }),
);
