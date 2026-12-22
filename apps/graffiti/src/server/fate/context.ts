import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type {
  ApiRequestMetadata,
  RequestMetadata,
} from "@graffiti/shared/extract-request-metadata.ts";
import type { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import type { SessionState, SessionUser } from "@graffiti/shared/types/session-user.ts";
import { FateRequestError } from "@nkzw/fate/server";

import { assertUserNotDisabled } from "../user/assert-user-not-disabled";
import { toFateError } from "./errors";

export type FateContext = {
  /**
   * The signed-in user, or null when signed out.
   */
  viewer: SessionUser | null;

  /**
   * The roles the viewer holds now, read once per request and only when a rule in `policy.ts` needs them.
   */
  getRoles: () => Promise<Array<TeamMemberRole>>;

  /**
   * What the library's writes put in audit logs, as tRPC's `ctx.metadata`.
   */
  metadata: ApiRequestMetadata;
};

/**
 * The context of one `/fate` request. A disabled (banned) user is refused outright, as tRPC's
 * `authenticatedProcedure` refused them: their session can outlive `disableUser`.
 */
export const createFateContext = ({
  sessionState,
  requestMetadata,
  loadRoles,
}: {
  sessionState: SessionState | null;
  requestMetadata: RequestMetadata;
  loadRoles: (userId: number) => Promise<Array<TeamMemberRole>>;
}): FateContext => {
  const viewer = sessionState?.user ?? null;

  if (viewer) {
    try {
      assertUserNotDisabled(viewer);
    } catch (error) {
      throw error instanceof AppError ? toFateError(error) : error;
    }
  }

  let roles: Promise<Array<TeamMemberRole>> | null = null;

  return {
    viewer,
    getRoles: async () => {
      if (!viewer) {
        return [];
      }

      roles ??= loadRoles(viewer.id);

      return await roles;
    },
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
