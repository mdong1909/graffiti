import { z } from "zod";

import { createPasskeyChallenge } from "~/server/auth/identity-confirmation";
import { defineSignTokenHandler } from "~/tools/esignature/signing/sign-token-route.server";
import { getSigningSubject } from "~/tools/esignature/signing/signing-confirmation.server";

/**
 * Starts confirming with a passkey. Answers `{ challengeId, options }` for the browser's passkey prompt.
 */
export const POST = defineSignTokenHandler(
  z.object({}),
  async ({ recipient, viewer }) =>
    await createPasskeyChallenge(getSigningSubject(recipient, viewer)),
);
