import { z } from "zod";

import { getSigningStatusByToken } from "~/tools/esignature/signing/get-signing-status-by-token.server";
import { defineSignTokenHandler } from "~/tools/esignature/signing/sign-token-route.server";

/**
 * Where the recipient's document is in signing, which the completed-signing page polls. Answers `{ status }`.
 */
export const GET = defineSignTokenHandler(z.object({}), async ({ token }) => ({
  status: await getSigningStatusByToken({ token }),
}));
