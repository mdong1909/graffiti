import { DocumentStatus, EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { DateRange } from "@graffiti/shared/types/search-params.ts";
import type { SQL } from "drizzle-orm";
import { asc, desc, ilike, or, sql } from "drizzle-orm";
import { match } from "ts-pattern";

import { db } from "../../../db/client";
import { teams } from "../../../db/schema/index";

type GetSigningVolumeOptions = {
  search?: string;
  page?: number;
  perPage?: number;
  sortBy?: "name" | "createdAt" | "signingVolume";
  sortOrder?: "asc" | "desc";
};

export type GetTeamInsightsOptions = GetSigningVolumeOptions & {
  dateRange?: DateRange;
  startDate?: Date;
  endDate?: Date;
};

export async function getTeamInsights({
  search = "",
  page = 1,
  perPage = 10,
  sortBy = "signingVolume",
  sortOrder = "desc",
  dateRange = "last30days",
  startDate,
  endDate,
}: GetTeamInsightsOptions) {
  const offset = Math.max(page - 1, 0) * perPage;

  const now = new Date();
  let dateCondition: SQL;

  if (startDate && endDate) {
    dateCondition = sql`e."createdAt" >= ${startDate.toISOString()} AND e."createdAt" <= ${endDate.toISOString()}`;
  } else {
    switch (dateRange) {
      case "last30days": {
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        dateCondition = sql`e."createdAt" >= ${thirtyDaysAgo.toISOString()}`;
        break;
      }
      case "last90days": {
        const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
        dateCondition = sql`e."createdAt" >= ${ninetyDaysAgo.toISOString()}`;
        break;
      }
      case "lastYear": {
        const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
        dateCondition = sql`e."createdAt" >= ${oneYearAgo.toISOString()}`;
        break;
      }
      case "allTime":
      default:
        dateCondition = sql`1=1`;
        break;
    }
  }

  const searchPattern = `%${search}%`;

  const where = or(ilike(teams.name, searchPattern), ilike(teams.url, searchPattern));

  const sortColumn = match(sortBy)
    .with("name", () => sql`${sql.identifier("name")}`)
    .with("createdAt", () => sql`${sql.identifier("createdAt")}`)
    .otherwise(() => sql`${sql.identifier("signingVolume")}`);

  const direction =
    sortBy === "name" || sortBy === "createdAt" || sortBy === "signingVolume" ? sortOrder : "desc";

  const [results, count] = await Promise.all([
    db
      .select({
        id: teams.id,
        createdAt: teams.createdAt,
        name: sql<string>`COALESCE("Team"."name", 'Unknown')`.as("name"),
        memberCount: sql<string>`(
          select count(tm.id)
          from "TeamMember" as tm
          where tm."teamId" = "Team"."id"
        )`.as("memberCount"),
        signingVolume: sql<string>`(
          select count(e.id)
          from "Envelope" as e
          where e."teamId" = "Team"."id"
            and e.status = ${DocumentStatus.COMPLETED}
            and e."deletedAt" is null
            and e.type = ${EnvelopeType.DOCUMENT}
            and ${dateCondition}
        )`.as("signingVolume"),
      })
      .from(teams)
      .where(where)
      .orderBy(direction === "asc" ? asc(sortColumn) : desc(sortColumn))
      .limit(perPage)
      .offset(offset),
    db.$count(teams, where),
  ]);

  return {
    teams: results.map((result) => ({
      ...result,
      memberCount: Number(result.memberCount),
      signingVolume: Number(result.signingVolume),
    })),
    totalPages: Math.ceil(count / perPage),
  };
}
