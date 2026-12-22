import { z } from "zod";

import { reportSenderByToken } from "~/server/recipient/report-sender-by-token";
import { defineSignTokenHandler } from "~/server/signing/sign-token-route";

/**
 * Reports the sender as spam from the link in the recipient's email.
 */
export const POST = defineSignTokenHandler(z.object({}), async ({ token, requestMetadata }) => {
  await reportSenderByToken({
    token,
    requestMetadata,
  });
});
