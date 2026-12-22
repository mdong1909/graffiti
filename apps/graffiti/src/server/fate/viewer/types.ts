import type { UserSecurityAuditLogType } from "@graffiti/db/enums";
import type { UserSecurityAuditLog as UserSecurityAuditLogRow } from "@graffiti/db/types";
import { getTeamsSession } from "@graffiti/lib/server-only/team/get-teams-session";
import { findUserSecurityAuditLogs } from "@graffiti/lib/server-only/user/find-user-security-audit-logs";
import { getUserAuthMethods } from "@graffiti/lib/server-only/user/get-user-auth-methods";
import { ZGetTeamsSessionResponseSchema } from "@graffiti/lib/types/team/team-session";
import type { TUserAuthMethod } from "@graffiti/lib/types/user-auth-method";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { requireViewer } from "../context";
import { fateType } from "../define";
import {
  parseSecurityAuditLogsPageId,
  securityAuditLogsPageId,
} from "./security-audit-logs-page-id";

export type ViewerRecord = {
  id: number;
  name: string;
  email: string;
  /**
   * The ways the viewer can sign in. Loaded only when selected.
   */
  authMethods: Array<TUserAuthMethod>;
  /**
   * The viewer's teams as the session holds them (`ZGetTeamsSessionResponseSchema`), as JSON text: fate would
   * read the array of teams as a list of records. Loaded only when selected.
   */
  teamsSession: string;
};

export const viewerDataView = dataView<ViewerRecord>("Viewer")({
  id: true,
  name: true,
  email: true,
  authMethods: true,
  teamsSession: true,
});

export type Viewer = Entity<typeof viewerDataView, "Viewer">;

export type SecurityAuditLogRecord = {
  id: number;
  type: UserSecurityAuditLogType;
  userAgent: string | null;
  ipAddress: string | null;
  /**
   * ISO time.
   */
  createdAt: string;
};

export const securityAuditLogDataView = dataView<SecurityAuditLogRecord>("SecurityAuditLog")({
  id: true,
  type: true,
  userAgent: true,
  ipAddress: true,
  createdAt: true,
});

export type SecurityAuditLog = Entity<typeof securityAuditLogDataView, "SecurityAuditLog">;

/**
 * A page of the viewer's security activity as the table pages it, by number with a total
 * (`security-audit-logs-page-id.ts`).
 */
export type SecurityAuditLogsPageRecord = {
  id: string;
  logs: Array<SecurityAuditLogRecord>;
  count: number;
  currentPage: number;
  perPage: number;
  totalPages: number;
};

export const securityAuditLogsPageDataView = dataView<SecurityAuditLogsPageRecord>(
  "SecurityAuditLogsPage",
)({
  id: true,
  logs: list(securityAuditLogDataView),
  count: true,
  currentPage: true,
  perPage: true,
  totalPages: true,
});

export type SecurityAuditLogsPage = Entity<
  typeof securityAuditLogsPageDataView,
  "SecurityAuditLogsPage",
  { logs: Array<SecurityAuditLog> }
>;

/**
 * The signed-in user, and nobody else: other ids load nothing.
 */
export const viewerType = fateType<ViewerRecord>({
  view: viewerDataView,
  byIds: async ({ ctx, ids, plan }) => {
    const viewer = requireViewer(ctx);

    if (!ids.includes(String(viewer.id))) {
      return [];
    }

    const authMethods = plan.selectedPaths.has("authMethods")
      ? await getUserAuthMethods({
          userId: viewer.id,
        })
      : [];

    const teamsSession = plan.selectedPaths.has("teamsSession")
      ? JSON.stringify(
          ZGetTeamsSessionResponseSchema.parse(
            await getTeamsSession({
              userId: viewer.id,
            }),
          ),
        )
      : "[]";

    return [
      {
        id: viewer.id,
        name: viewer.name,
        email: viewer.email,
        authMethods,
        teamsSession,
      },
    ];
  },
  root: {
    name: "viewer",
    id: (ctx) => String(requireViewer(ctx).id),
  },
});

export const securityAuditLogType = fateType<SecurityAuditLogRecord>({
  view: securityAuditLogDataView,
  byIds: async () => [],
});

/**
 * Pages of the viewer's own security activity. A page id naming another user loads nothing.
 */
export const securityAuditLogsPageType = fateType<SecurityAuditLogsPageRecord>({
  view: securityAuditLogsPageDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    const pages = await Promise.all(
      ids.map(async (id) => {
        const filters = parseSecurityAuditLogsPageId(id);

        if (!filters || filters.userId !== viewer.id) {
          return null;
        }

        const result = await findUserSecurityAuditLogs({
          userId: viewer.id,
          page: filters.page,
          perPage: filters.perPage,
        });

        return {
          id,
          logs: result.data.map(toSecurityAuditLogRecord),
          count: result.count,
          currentPage: result.currentPage,
          perPage: result.perPage,
          totalPages: result.totalPages,
        };
      }),
    );

    return pages.filter((page) => page !== null);
  },
  root: {
    name: "securityAuditLogs",
    id: (ctx, args) => securityAuditLogsPageId(requireViewer(ctx).id, args),
  },
});

const toSecurityAuditLogRecord = (row: UserSecurityAuditLogRow): SecurityAuditLogRecord => ({
  id: row.id,
  type: row.type,
  userAgent: row.userAgent,
  ipAddress: row.ipAddress,
  createdAt: row.createdAt.toISOString(),
});

export default [viewerType, securityAuditLogType, securityAuditLogsPageType];
