import { AppError, AppErrorCode } from "@graffiti/lib/errors/app-error";
import { assertUserNotDisabled } from "@graffiti/lib/server-only/user/assert-user-not-disabled";
import type { SessionUser } from "@graffiti/lib/types/session-user";
import type { ApiRequestMetadata } from "@graffiti/lib/universal/extract-request-metadata";

import { getRequestInfo } from "../request-state";
import { getOptionalSessionState } from "../require-session";

/**
 * The signed-in user of an envelope route and the audit metadata its writes record, refusing a signed-out or
 * disabled user as tRPC's `authenticatedProcedure` did.
 */
export const requireRouteSession = (): { user: SessionUser; metadata: ApiRequestMetadata } => {
  const session = getOptionalSessionState();

  if (!session) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "Invalid session.",
    });
  }

  const { user } = session;

  assertUserNotDisabled(user);

  return {
    user,
    metadata: {
      requestMetadata: getRequestInfo().requestMetadata,
      source: "app",
      auth: "session",
      auditUser: {
        id: user.id,
        name: user.name,
        email: user.email,
      },
    },
  };
};
