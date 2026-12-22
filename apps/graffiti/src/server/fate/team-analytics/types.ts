import { AppError, AppErrorCode } from "@graffiti/lib/errors/app-error";
import { getTeamAnalyticsDocumentsOverTime } from "@graffiti/lib/server-only/team/get-team-analytics-documents-over-time";
import { getTeamAnalyticsMemberActivity } from "@graffiti/lib/server-only/team/get-team-analytics-member-activity";
import { getTeamAnalyticsOverview } from "@graffiti/lib/server-only/team/get-team-analytics-overview";
import { getTeamAnalyticsStatusBreakdown } from "@graffiti/lib/server-only/team/get-team-analytics-status-breakdown";
import { ZGetTeamAnalyticsOverviewRequestSchema } from "@graffiti/lib/types/team/get-team-analytics.types";
import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { requireViewer } from "../context";
import { fateType } from "../define";
import { argsRecordId, parseArgsRecordId } from "../team/args-record-id";

/**
 * A team's analytics for one date range, keyed by the range. Each report is JSON text, computed only when
 * selected; they hold nested objects and lists without ids, which fate would read as records.
 */
export type TeamAnalyticsRecord = {
  id: string;
  overview: string | null;
  documentsOverTime: string | null;
  statusBreakdown: string | null;
  memberActivity: string | null;
};

export const teamAnalyticsDataView = dataView<TeamAnalyticsRecord>("TeamAnalytics")({
  id: true,
  overview: true,
  documentsOverTime: true,
  statusBreakdown: true,
  memberActivity: true,
});

export type TeamAnalytics = Entity<typeof teamAnalyticsDataView, "TeamAnalytics">;

const REPORTS = {
  overview: getTeamAnalyticsOverview,
  documentsOverTime: getTeamAnalyticsDocumentsOverTime,
  statusBreakdown: getTeamAnalyticsStatusBreakdown,
  memberActivity: getTeamAnalyticsMemberActivity,
} as const;

/**
 * Only a team's admins and managers may read its analytics. For anyone else, and for a team that does not exist,
 * the record is left out, so the two look the same.
 */
export const teamAnalyticsType = fateType<TeamAnalyticsRecord>({
  view: teamAnalyticsDataView,
  byIds: async ({ ctx, ids, plan }) => {
    const viewer = requireViewer(ctx);

    const records = await Promise.all(
      ids.map(async (id) => {
        const request = parseArgsRecordId(ZGetTeamAnalyticsOverviewRequestSchema, id);

        if (!request) {
          return null;
        }

        const report = async (name: keyof typeof REPORTS) =>
          plan.selectedPaths.has(name)
            ? JSON.stringify(
                await REPORTS[name]({
                  ...request,
                  userId: viewer.id,
                  userEmail: viewer.email,
                }),
              )
            : null;

        try {
          return {
            id,
            overview: await report("overview"),
            documentsOverTime: await report("documentsOverTime"),
            statusBreakdown: await report("statusBreakdown"),
            memberActivity: await report("memberActivity"),
          };
        } catch (error) {
          if (error instanceof AppError && error.code === AppErrorCode.UNAUTHORIZED) {
            return null;
          }

          throw error;
        }
      }),
    );

    return records.filter((record) => record !== null);
  },
  root: {
    name: "teamAnalytics",
    id: (_ctx, args) => argsRecordId(ZGetTeamAnalyticsOverviewRequestSchema, args),
  },
});

export default [teamAnalyticsType];
