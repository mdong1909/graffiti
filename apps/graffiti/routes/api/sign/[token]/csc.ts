import { AppError, AppErrorCode } from '@graffiti/lib/errors/app-error';
import { executeTspSign } from '@graffiti/lib/server-only/signing/csc/execute-tsp-sign';
import { ZCscSignEnvelopeRequestSchema } from '@graffiti/lib/types/signing/recipient-signing';

import { defineSignTokenHandler } from '~/server/signing/sign-token-route';

const SIGN_TIMEOUT_MS = 15_000;

/**
 * Applies a TSP (AES/QES) signature once the CSC OAuth callback has authorised the session. Answers `{ outcome }`.
 * An unresponsive TSP answers `CSC_TSP_TIMEOUT` after 15s instead of hanging the request; the signing keeps running on
 * the server until it completes or fails.
 */
export const POST = defineSignTokenHandler(
  ZCscSignEnvelopeRequestSchema,
  async ({ token, input, requestMetadata }) =>
    await Promise.race([
      executeTspSign({
        sessionId: input.sessionId,
        recipientToken: token,
        requestMetadata,
      }),
      new Promise<never>((_, reject) => {
        setTimeout(
          () =>
            reject(
              new AppError(AppErrorCode.CSC_TSP_TIMEOUT, {
                message: 'CSC TSP did not respond within 15s.',
              }),
            ),
          SIGN_TIMEOUT_MS,
        );
      }),
    ]),
);
