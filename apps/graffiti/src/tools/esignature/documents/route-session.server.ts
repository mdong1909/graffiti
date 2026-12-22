import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import type { ApiRequestMetadata } from "@graffiti/shared/extract-request-metadata.ts";
import type { SessionUser } from "@graffiti/shared/types/session-user.ts";

import { getRequestInfo } from "../../../server/request-state";
import { getOptionalSessionState } from "../../../server/require-session";
import { assertUserNotDisabled } from "../../../server/user/assert-user-not-disabled";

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
