import { apiTeamRouteRateLimit } from "@graffiti/lib/server-only/rate-limit/rate-limits";
import { completeTeamEmailVerification } from "@graffiti/lib/server-only/team/complete-team-email-verification";
import { defineHandler } from "void";
import { z } from "zod";

import { appErrorResponse } from "../../../src/server/app-error-response";
import { rateLimitMiddleware } from "../../../src/server/rate-limit";

const ZVerifyTeamEmailRequestSchema = z.object({
  token: z.string().min(1),
});

/**
 * Completes a team email verification from the emailed link. The token is the credential, so this needs no session.
 */
export const POST = defineHandler(rateLimitMiddleware(apiTeamRouteRateLimit), async (c) => {
  const body = ZVerifyTeamEmailRequestSchema.safeParse(await c.req.json().catch(() => null));

  if (!body.success) {
    return c.json({ code: "INVALID_BODY", message: "Expected a token." }, 400);
  }

  try {
    await completeTeamEmailVerification({ token: body.data.token });
  } catch (error) {
    return appErrorResponse(c, error);
  }

  return c.json({ ok: true });
});
