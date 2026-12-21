import { declineOrganisationMemberInvite } from '@graffiti/lib/server-only/organisation/decline-organisation-member-invite';
import { organisationInviteTokenRateLimit } from '@graffiti/lib/server-only/rate-limit/rate-limits';
import { defineHandler } from 'void';

import { appErrorResponse } from '../../../../src/server/app-error-response';
import { rateLimitMiddleware } from '../../../../src/server/rate-limit';

// Signed in or not: the token in the link is the invitee's proof.
export const POST = defineHandler(rateLimitMiddleware(organisationInviteTokenRateLimit), async (c) => {
  try {
    await declineOrganisationMemberInvite({
      token: c.req.param('token') ?? '',
    });
  } catch (error) {
    return appErrorResponse(c, error);
  }

  return c.json({
    ok: true,
  });
});
