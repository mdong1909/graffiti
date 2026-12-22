import { AppError, genericErrorCodeToTrpcErrorCodeMap } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import type { SessionUser } from "@graffiti/shared/types/session-user.ts";
import { defineHandler } from "void";
import type { CloudContext } from "void";
import { getSession, requireAuth } from "void/auth";

import { toSessionState } from "../shared/session-state";
import { rateLimitMiddleware } from "./rate-limit";
import { apiAccountRateLimit } from "./rate-limit/rate-limits";
import { getRequestInfo } from "./request-state";
import { assertUserNotDisabled } from "./user/assert-user-not-disabled";

type AccountRequest = {
  c: CloudContext;
  viewer: SessionUser;
  /**
   * What the library's writes put in audit logs.
   */
  metadata: ApiRequestMetadata;
};

/**
 * A route that acts on the signed-in user's own account. Signed-out callers get a 401, and a disabled (banned)
 * user is refused as tRPC's `authenticatedProcedure` refused them: their session can outlive `disableUser`. Rate
 * limited per IP. An `AppError` answers as its JSON with its status, which `readAccountResponse` turns back into the `AppError`.
 */
export const defineAccountHandler = (run: (request: AccountRequest) => Promise<Response>) =>
  defineHandler(rateLimitMiddleware(apiAccountRateLimit), async (c) => {
    requireAuth(c);

    const viewer = toSessionState(getSession())?.user;

    if (!viewer) {
      throw new Error("requireAuth passed without a session");
    }

    try {
      assertUserNotDisabled(viewer);

      return await run({
        c,
        viewer,
        metadata: {
          requestMetadata: getRequestInfo().requestMetadata,
          source: "app",
          auth: "session",
          auditUser: {
            id: viewer.id,
            name: viewer.name,
            email: viewer.email,
          },
        },
      });
    } catch (error) {
      if (!(error instanceof AppError)) {
        throw error;
      }

      const status =
        error.statusCode ?? genericErrorCodeToTrpcErrorCodeMap[error.code]?.status ?? 400;

      return Response.json(AppError.toJSON(error), {
        status,
      });
    }
  });
