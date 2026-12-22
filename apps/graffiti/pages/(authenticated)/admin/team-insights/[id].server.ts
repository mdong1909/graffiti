import { getAdminTeam } from "@graffiti/lib/server-only/admin/get-admin-team";
import { getTeamDetailedInsights } from "@graffiti/lib/server-only/admin/get-team-detailed-insights";
import type { DateRange } from "@graffiti/lib/types/search-params";
import { DATE_RANGES } from "@graffiti/lib/types/search-params";
import { isOneOf } from "@graffiti/lib/utils/one-of";
import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { requireAdmin } from "../../../../src/server/require-admin";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Team Insights" }));

export const loader = defineHandler(async (c) => {
  requireAdmin(c);

  const teamId = Number(c.req.param("id"));

  if (!Number.isInteger(teamId) || teamId < 1) {
    return c.notFound();
  }

  const query = new URL(c.req.url).searchParams;

  const page = Number(query.get("page")) || 1;
  const perPage = Number(query.get("perPage")) || 10;
  const dateRangeParam = query.get("dateRange");
  const dateRange: DateRange = isOneOf(DATE_RANGES, dateRangeParam) ? dateRangeParam : "last30days";
  const viewParam = query.get("view");
  const view = isOneOf(["users", "documents"], viewParam) ? viewParam : "users";

  const [insights, team] = await Promise.all([
    getTeamDetailedInsights({
      teamId,
      page,
      perPage,
      dateRange,
      view,
    }),
    getAdminTeam({ teamId }),
  ]);

  return {
    teamId,
    teamName: team.name,
    insights,
    page,
    perPage,
    dateRange,
    view,
  };
});
