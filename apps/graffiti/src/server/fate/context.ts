import { AppError } from "@graffiti/lib/errors/app-error";
import type { AuthServerApi } from "@graffiti/lib/server-only/auth/auth-api";
import { assertUserNotDisabled } from "@graffiti/lib/server-only/user/assert-user-not-disabled";
import type { SessionState, SessionUser } from "@graffiti/lib/types/session-user";
import type {
  ApiRequestMetadata,
  RequestMetadata,
} from "@graffiti/lib/universal/extract-request-metadata";
import { FateRequestError } from "@nkzw/fate/server";

import { toFateError } from "./errors";

export type FateContext = {
  /**
   * The signed-in user, or null when signed out.
   */
  viewer: SessionUser | null;

  /**
   * What the library's writes put in audit logs, as tRPC's `ctx.metadata`.
   */
  metadata: ApiRequestMetadata;

  /**
   * Better Auth, for the few mutations that call it. Null where fate runs without a request handler (a page's
   * prefetch).
   */
  auth: AuthServerApi | null;
};

/**
 * The context of one `/fate` request. A disabled (banned) user is refused outright, as tRPC's
 * `authenticatedProcedure` refused them: their session can outlive `disableUser`.
 */
export const createFateContext = ({
  sessionState,
  requestMetadata,
  auth = null,
}: {
  sessionState: SessionState | null;
  requestMetadata: RequestMetadata;
  auth?: AuthServerApi | null;
}): FateContext => {
  const viewer = sessionState?.user ?? null;

  if (viewer) {
    try {
      assertUserNotDisabled(viewer);
    } catch (error) {
      throw error instanceof AppError ? toFateError(error) : error;
    }
  }

  return {
    viewer,
    metadata: {
      requestMetadata,
      source: "app",
      auth: viewer ? "session" : null,
      auditUser: viewer
        ? {
            id: viewer.id,
            name: viewer.name,
            email: viewer.email,
          }
        : undefined,
    },
    auth,
  };
};

/**
 * The signed-in user, for a root or mutation that needs one. fate types the context as optional.
 */
export const requireViewer = (ctx: FateContext | undefined): SessionUser => {
  if (!ctx?.viewer) {
    throw new FateRequestError("UNAUTHORIZED", "Invalid session.");
  }

  return ctx.viewer;
};
