import type { HonoCscEnv } from "@graffiti/server/signing/csc/hono/context.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";

import { cscOAuthAuthorizeRoute } from "./oauth-authorize.server";
import { cscOAuthCallbackRoute } from "./oauth-callback.server";

/**
 * CSC subapp. Mount under `/api/csc` in the remix host (see
 * `apps/graffiti/server/router.ts`). The CSC endpoints — OAuth authorize +
 * callback — are composed here so the host only has to wire one route.
 *
 * Routes throw `AppError` freely; the `.onError` handler below normalises
 * them into REST responses (mirrors `@graffiti/auth/server`'s pattern).
 */
export const csc = new Hono<HonoCscEnv>()
  .route("/oauth/authorize", cscOAuthAuthorizeRoute)
  .route("/oauth/callback", cscOAuthCallbackRoute);

csc.onError((err, c) => {
  const logger = c.get("logger");

  if (err instanceof HTTPException) {
    return c.json(
      {
        code: AppErrorCode.UNKNOWN_ERROR,
        message: err.message,
        statusCode: err.status,
      },
      err.status,
    );
  }

  if (err instanceof AppError) {
    const { status, body } = AppError.toRestAPIError(err);

    logger.error({
      event: "csc.error",
      code: err.code,
      message: err.message,
    });

    return c.json(body, status as ContentfulStatusCode);
  }

  logger.error({
    event: "csc.unknown_error",
    error: err,
  });

  return c.json(
    {
      code: AppErrorCode.UNKNOWN_ERROR,
      message: "Internal Server Error",
      statusCode: 500,
    },
    500,
  );
});
