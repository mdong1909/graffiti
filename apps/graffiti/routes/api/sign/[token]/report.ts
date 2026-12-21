import { reportSenderByToken } from '@graffiti/lib/server-only/recipient/report-sender-by-token';
import { z } from 'zod';

import { defineSignTokenHandler } from '~/server/signing/sign-token-route';

/**
 * Reports the sender as spam from the link in the recipient's email.
 */
export const POST = defineSignTokenHandler(z.object({}), async ({ token, requestMetadata }) => {
  await reportSenderByToken({
    token,
    requestMetadata,
  });
});
