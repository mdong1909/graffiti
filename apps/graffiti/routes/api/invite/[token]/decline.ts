import { defineHandler } from "void";

import { teamInviteTokenRateLimit } from "~/server/rate-limit/rate-limits";
import { declineTeamMemberInvite } from "~/server/team/decline-team-member-invite";

import { appErrorResponse } from "../../../../src/server/app-error-response";
import { rateLimitMiddleware } from "../../../../src/server/rate-limit";

// Signed in or not: the token in the link is the invitee's proof.
export const POST = defineHandler(rateLimitMiddleware(teamInviteTokenRateLimit), async (c) => {
  try {
    await declineTeamMemberInvite({
      token: c.req.param("token") ?? "",
    });
  } catch (error) {
    return appErrorResponse(c, error);
  }

  return c.json({
    ok: true,
  });
});
