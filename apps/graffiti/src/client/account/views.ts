import { view } from "react-fate";

import type {
  PasskeyProof,
  SecurityAuditLog,
  SecurityAuditLogsPage,
  Viewer,
} from "../../server/fate/server";

export const ViewerProfileView = view<Viewer>()({
  id: true,
  name: true,
});

export const ViewerTeamSessionView = view<Viewer>()({
  id: true,
  teamSession: true,
});

/**
 * The viewer's team, for the session's background refresh.
 */
export const viewerTeamSessionRequest = () =>
  ({
    viewer: {
      view: ViewerTeamSessionView,
    },
  }) as const;

export const SecurityAuditLogView = view<SecurityAuditLog>()({
  id: true,
  type: true,
  userAgent: true,
  ipAddress: true,
  createdAt: true,
});

export const SecurityAuditLogListView = {
  items: {
    node: SecurityAuditLogView,
  },
} as const;

export const SecurityAuditLogsPageView = view<SecurityAuditLogsPage>()({
  id: true,
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
  logs: SecurityAuditLogListView,
});

/**
 * A page of the viewer's security activity.
 */
export const securityAuditLogsRequest = ({ page, perPage }: { page?: number; perPage?: number }) =>
  ({
    securityAuditLogs: {
      args: {
        page,
        perPage,
      },
      view: SecurityAuditLogsPageView,
    },
  }) as const;

export const PasskeyProofView = view<PasskeyProof>()({
  id: true,
  hasPassword: true,
  hasPasskey: true,
});

/**
 * A plain selection, not a view: the challenge is answered once and never read from the cache.
 */
export const PASSKEY_CHALLENGE_SELECTION = {
  id: true,
  options: true,
} as const;

/**
 * What the viewer can prove who they are with before adding a passkey.
 */
export const passkeyProofRequest = () =>
  ({
    passkeyProof: {
      view: PasskeyProofView,
    },
  }) as const;
