import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZCscSignEnvelopeRequestSchema } from "@graffiti/shared/types/signing/recipient-signing.ts";

import { executeTspSign } from "~/tools/esignature/signing/csc/execute-tsp-sign.server";
import { defineSignTokenHandler } from "~/tools/esignature/signing/sign-token-route.server";

const SIGN_TIMEOUT_MS = 15_000;

/**
 * Applies a TSP (AES/QES) signature once the CSC OAuth callback has authorised the session. Answers `{ outcome }`.
 * An unresponsive TSP answers `CSC_TSP_TIMEOUT` after 15s instead of hanging the request; the signing keeps running on
 * the server until it completes or fails.
 */
export const POST = defineSignTokenHandler(
  ZCscSignEnvelopeRequestSchema,
  async ({ token, input, viewer, requestMetadata }) =>
    await Promise.race([
      executeTspSign({
        sessionId: input.sessionId,
        recipientToken: token,
        viewerId: viewer?.userId,
        requestMetadata,
      }),
      new Promise<never>((_, reject) => {
        setTimeout(
          () =>
            reject(
              new AppError(AppErrorCode.CSC_TSP_TIMEOUT, {
                message: "CSC TSP did not respond within 15s.",
              }),
            ),
          SIGN_TIMEOUT_MS,
        );
      }),
    ]),
);
