import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZRegisterFromInviteSchema } from "@graffiti/shared/types/auth/register-from-invite.ts";
import { defineHandler } from "void";
import { getAuth } from "void/auth";

import { teamInviteTokenRateLimit } from "~/server/rate-limit/rate-limits";
import { registerFromInvite } from "~/server/team/register-from-invite";

import { appErrorResponse } from "../../../../src/server/app-error-response";
import { rateLimitMiddleware } from "../../../../src/server/rate-limit";

// Creates the account an invite is for and signs it in. The token in the link is the invitee's proof.
export const POST = defineHandler(rateLimitMiddleware(teamInviteTokenRateLimit), async (c) => {
  const body = ZRegisterFromInviteSchema.safeParse(await c.req.json().catch(() => null));

  try {
    if (!body.success) {
      throw new AppError(AppErrorCode.INVALID_BODY);
    }

    const { name, password, whatsappNumber } = body.data;

    const user = await registerFromInvite({
      token: c.req.param("token") ?? "",
      name,
      password,
      whatsappNumber,
    });

    await getAuth(c).api.signInEmail({
      body: {
        email: user.email,
        password,
      },
      headers: c.req.raw.headers,
    });
  } catch (error) {
    return appErrorResponse(c, error);
  }

  return c.json({
    ok: true,
  });
});
