import type { MemberAccess } from "@graffiti/shared/constants/permissions.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type {
  ApiRequestMetadata,
  RequestMetadata,
} from "@graffiti/shared/extract-request-metadata.ts";
import type { SessionState, SessionUser } from "@graffiti/shared/types/session-user.ts";
import { FateRequestError } from "@nkzw/fate/server";

import { assertUserNotDisabled } from "../user/assert-user-not-disabled";
import { toFateError } from "./errors";

type ActiveMembership = MemberAccess & {
  estateId: number;
};

type ContextSession = {
  id: number;
  createdAt: Date;
};

export type FateContext = {
  /**
   * The signed-in user, or null when signed out.
   */
  viewer: SessionUser | null;

  /**
   * The session the request came with, or null when signed out. Proving who one is counts for one session.
   */
  session: ContextSession | null;

  /**
   * The team the viewer works in and what they are there, or null when they belong to none now. Read once per request, and
   * only when something needs it.
   */
  getMembership: () => Promise<ActiveMembership | null>;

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
  sessionCreatedAt,
  requestMetadata,
  loadMembership,
}: {
  sessionState: SessionState | null;
  sessionCreatedAt: Date | null;
  requestMetadata: RequestMetadata;
  loadMembership: (userId: number) => Promise<ActiveMembership | null>;
}): FateContext => {
  const viewer = sessionState?.user ?? null;

  if (viewer) {
    try {
      assertUserNotDisabled(viewer);
    } catch (error) {
      throw error instanceof AppError ? toFateError(error) : error;
    }
  }

  let membership: Promise<ActiveMembership | null> | null = null;

  return {
    viewer,
    session:
      sessionState && sessionCreatedAt
        ? {
            id: sessionState.session.id,
            createdAt: sessionCreatedAt,
          }
        : null,
    getMembership: async () => {
      if (!viewer) {
        return null;
      }

      membership ??= loadMembership(viewer.id);

      return await membership;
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

/**
 * The session of the signed-in user, for what counts for one session only.
 */
export const requireContextSession = (ctx: FateContext): ContextSession => {
  if (!ctx.session) {
    throw new FateRequestError("UNAUTHORIZED", "Invalid session.");
  }

  return ctx.session;
};
