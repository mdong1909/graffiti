import { view } from 'react-fate';

import type { SecurityAuditLog, SecurityAuditLogsPage, Viewer } from '../../server/fate/server';

export const ViewerProfileView = view<Viewer>()({
  id: true,
  name: true,
});

export const ViewerAuthMethodsView = view<Viewer>()({
  id: true,
  authMethods: true,
});

/**
 * The ways the viewer can sign in.
 */
export const viewerAuthMethodsRequest = () =>
  ({
    viewer: {
      view: ViewerAuthMethodsView,
    },
  }) as const;

export const ViewerOrganisationSessionView = view<Viewer>()({
  id: true,
  organisationSession: true,
});

/**
 * The viewer's organisations and teams, for the session's background refresh.
 */
export const viewerOrganisationSessionRequest = () =>
  ({
    viewer: {
      view: ViewerOrganisationSessionView,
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
