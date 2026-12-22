import type { UserSecurityAuditLogType } from "@graffiti/shared/records/enums.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import type { UserSecurityAuditLog as UserSecurityAuditLogRow } from "../../../../db/types";
import { getConfirmationMethods } from "../../auth/identity-confirmation";
import { getPasskeyProofSubject } from "../../auth/passkey-proof";
import { getTeamSession } from "../../team/get-active-team";
import { findUserSecurityAuditLogs } from "../../user/find-user-security-audit-logs";
import { requireContextSession, requireViewer } from "../context";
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
   * The viewer's team as the session holds it (`ZTeamSessionSchema`), as JSON text, or null when they belong to none
   * now. Loaded only when selected.
   */
  teamSession: string | null;
};

export const viewerDataView = dataView<ViewerRecord>("Viewer")({
  id: true,
  name: true,
  email: true,
  teamSession: true,
});

export type Viewer = Entity<typeof viewerDataView, "Viewer">;

export type PasskeyProofRecord = {
  /**
   * The viewer's id.
   */
  id: string;
  hasPassword: boolean;
  hasPasskey: boolean;
};

/**
 * What the viewer can prove who they are with before they add a passkey.
 */
export const passkeyProofDataView = dataView<PasskeyProofRecord>("PasskeyProof")({
  id: true,
  hasPassword: true,
  hasPasskey: true,
});

export type PasskeyProof = Entity<typeof passkeyProofDataView, "PasskeyProof">;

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

    const team = plan.selectedPaths.has("teamSession") ? await getTeamSession(viewer.id) : null;

    return [
      {
        id: viewer.id,
        name: viewer.name,
        email: viewer.email,
        teamSession: team && JSON.stringify(team),
      },
    ];
  },
  root: {
    name: "viewer",
    id: (ctx) => String(requireViewer(ctx).id),
  },
});

/**
 * Refuses a session too old to add a passkey (`SESSION_NOT_FRESH`), so the form asks to sign in again first.
 */
export const passkeyProofType = fateType<PasskeyProofRecord>({
  view: passkeyProofDataView,
  byIds: async ({ ctx, ids }) => {
    const viewer = requireViewer(ctx);

    if (!ids.includes(String(viewer.id))) {
      return [];
    }

    const { userId } = getPasskeyProofSubject(viewer, requireContextSession(ctx));

    return [await readPasskeyProof(userId)];
  },
  root: {
    name: "passkeyProof",
    id: (ctx) => String(requireViewer(ctx).id),
  },
});

export const readPasskeyProof = async (userId: number): Promise<PasskeyProofRecord> => ({
  id: String(userId),
  ...(await getConfirmationMethods(userId)),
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

export default [viewerType, passkeyProofType, securityAuditLogType, securityAuditLogsPageType];
