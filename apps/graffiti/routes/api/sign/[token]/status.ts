import { z } from "zod";

import { getSigningStatusByToken } from "~/server/envelope/get-signing-status-by-token";
import { defineSignTokenHandler } from "~/server/signing/sign-token-route";

/**
 * Where the recipient's document is in signing, which the completed-signing page polls. Answers `{ status }`.
 */
export const GET = defineSignTokenHandler(z.object({}), async ({ token }) => ({
  status: await getSigningStatusByToken({ token }),
}));
