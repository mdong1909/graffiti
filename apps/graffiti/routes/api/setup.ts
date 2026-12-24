import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { ZSetUpEstateSchema } from "@graffiti/shared/types/auth/set-up-estate.ts";
import { defineHandler } from "void";
import { getAuth } from "void/auth";
import { env } from "void/env";

import { setUpWithKey } from "~/server/estate/set-up-with-key";
import { setupKeyRateLimit } from "~/server/rate-limit/rate-limits";

import { appErrorResponse } from "../../src/server/app-error-response";
import { rateLimitMiddleware } from "../../src/server/rate-limit";

// Creates the estate and its first admin, and signs them in. The setup key is the caller's proof.
export const POST = defineHandler(rateLimitMiddleware(setupKeyRateLimit), async (c) => {
  const body = ZSetUpEstateSchema.safeParse(await c.req.json().catch(() => null));

  try {
    if (!body.success) {
      throw new AppError(AppErrorCode.INVALID_BODY);
    }

    const owner = await setUpWithKey({
      ...body.data,
      expectedKey: env.SETUP_KEY,
    });

    await getAuth(c).api.signInEmail({
      body: {
        email: owner.email,
        password: body.data.password,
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
