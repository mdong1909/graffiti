import { requestAccessAuth2FAEmail } from '@graffiti/lib/server-only/2fa/email/request-access-auth-2fa-email';
import { z } from 'zod';

import { defineSignTokenHandler } from '~/server/signing/sign-token-route';

/**
 * Emails the recipient the two-factor code their document's access auth asks for. Answers `{ success, expiresAt }`.
 */
export const POST = defineSignTokenHandler(
  z.object({}),
  async ({ token, requestMetadata }) =>
    await requestAccessAuth2FAEmail({
      token,
      requestMetadata,
    }),
);
