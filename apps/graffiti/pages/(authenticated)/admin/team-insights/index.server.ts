import type { DateRange } from "@graffiti/shared/types/search-params.ts";
import { DATE_RANGES } from "@graffiti/shared/types/search-params.ts";
import { isOneOf } from "@graffiti/shared/utils/one-of.ts";
import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { getTeamInsights } from "~/server/admin/get-signing-volume";

import type { TeamOverview } from "../../../../src/client/admin/admin-team-overview-table";
import { requirePermission } from "../../../../src/server/require-permission";

export type Props = InferProps<typeof loader>;

export const head = defineHead(() => ({ title: "Team Insights" }));

const isSortBy = (value: string): value is "name" | "createdAt" | "signingVolume" =>
  value === "name" || value === "createdAt" || value === "signingVolume";

const isSortOrder = (value: string): value is "asc" | "desc" => value === "asc" || value === "desc";

export const loader = defineHandler(async (c) => {
  await requirePermission(c, "site.manage");

  const query = new URL(c.req.url).searchParams;

  const rawSortBy = query.get("sortBy") || "signingVolume";
  const rawSortOrder = query.get("sortOrder") || "desc";

  const sortOrder: "asc" | "desc" = isSortOrder(rawSortOrder) ? rawSortOrder : "desc";
  const sortBy: "name" | "createdAt" | "signingVolume" = isSortBy(rawSortBy)
    ? rawSortBy
    : "signingVolume";

  const page = Number(query.get("page")) || 1;
  const perPage = Number(query.get("perPage")) || 10;
  const search = query.get("search") || "";
  const dateRangeParam = query.get("dateRange");
  const dateRange: DateRange = isOneOf(DATE_RANGES, dateRangeParam) ? dateRangeParam : "last30days";

  const { teams, totalPages } = await getTeamInsights({
    search,
    page,
    perPage,
    sortBy,
    sortOrder,
    dateRange,
  });

  const typedTeams: Array<TeamOverview> = teams.map((item) => ({
    id: item.id,
    name: item.name || "",
    signingVolume: item.signingVolume || 0,
    createdAt: item.createdAt || new Date(),
    memberCount: item.memberCount || 0,
  }));

  return {
    teams: typedTeams,
    totalPages,
    page,
    perPage,
    sortBy,
    sortOrder,
    dateRange,
  };
});
