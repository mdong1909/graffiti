import { z } from "zod";

import { reportSenderByToken } from "~/tools/esignature/signing/report-sender-by-token.server";
import { defineSignTokenHandler } from "~/tools/esignature/signing/sign-token-route.server";

/**
 * Reports the sender as spam from the link in the recipient's email.
 */
export const POST = defineSignTokenHandler(
  z.object({}),
  async ({ token, requestMetadata }) => {
    await reportSenderByToken({
      token,
      requestMetadata,
    });
  },
  {
    openToAnyone: true,
  },
);
