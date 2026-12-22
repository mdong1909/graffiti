import type { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import type { DateRange } from "@graffiti/shared/types/search-params.ts";
import { and, desc, eq, gte, isNull, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { envelopes, teamMembers, users } from "../../../db/schema/index";
import { isActiveMember } from "../team/active-member";

type TeamSummary = {
  totalMembers: number;
  totalDocuments: number;
  activeDocuments: number;
  completedDocuments: number;
  volumeThisPeriod: number;
  documentsThisPeriod: number;
  volumeAllTime: number;
};

export type TeamDetailedInsights = {
  users: Array<UserInsights>;
  documents: Array<DocumentInsights>;
  totalPages: number;
  summary?: TeamSummary;
};

type UserInsights = {
  id: number;
  name: string;
  email: string;
  documentCount: number;
  signedDocumentCount: number;
  createdAt: Date;
};

type DocumentInsights = {
  id: string;
  title: string;
  status: DocumentStatus;
  createdAt: Date;
  completedAt: Date | null;
};

export type GetTeamDetailedInsightsOptions = {
  teamId: number;
  page?: number;
  perPage?: number;
  dateRange?: DateRange;
  view: "users" | "documents";
};

/**
 * A team's usage for the admin team insights page: a summary, and a page of its members or its documents.
 */
export const getTeamDetailedInsights = async ({
  teamId,
  page = 1,
  perPage = 10,
  dateRange = "last30days",
  view,
}: GetTeamDetailedInsightsOptions): Promise<TeamDetailedInsights> => {
  const offset = Math.max(page - 1, 0) * perPage;
  const createdAtFrom = getCreatedAtFrom(dateRange, new Date());

  const [summary, viewData] = await Promise.all([
    getTeamSummary(teamId, createdAtFrom),
    view === "users"
      ? getUserInsights(teamId, offset, perPage, createdAtFrom)
      : getDocumentInsights(teamId, offset, perPage, createdAtFrom),
  ]);

  return {
    ...viewData,
    summary,
  };
};

const getCreatedAtFrom = (dateRange: DateRange, now: Date) => {
  switch (dateRange) {
    case "last30days":
      return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    case "last90days":
      return new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    case "lastYear":
      return new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
    default:
      return null;
  }
};

const getUserInsights = async (
  teamId: number,
  offset: number,
  perPage: number,
  createdAtFrom: Date | null,
): Promise<TeamDetailedInsights> => {
  const createdAtFilter = createdAtFrom
    ? sql`and e."createdAt" >= ${createdAtFrom.toISOString()}`
    : sql``;

  const [userRows, count] = await Promise.all([
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        createdAt: users.createdAt,
        documentCount: sql<number>`(
          select count(e.id)
          from "Envelope" as e
          where e."userId" = ${users.id}
            and e."teamId" = ${teamId}
            and e."deletedAt" is null
            and e.type = ${EnvelopeType.DOCUMENT}
            ${createdAtFilter}
        )`.as("documentCount"),
        signedDocumentCount: sql<number>`(
          select count(e.id)
          from "Recipient" as r
          inner join "Envelope" as e on e.id = r."envelopeId"
          where r.email = ${users.email}
            and r."signedAt" is not null
            and e."teamId" = ${teamId}
            and e."deletedAt" is null
            and e.type = ${EnvelopeType.DOCUMENT}
            ${createdAtFilter}
        )`.as("signedDocumentCount"),
      })
      .from(teamMembers)
      .innerJoin(users, eq(users.id, teamMembers.userId))
      .where(and(eq(teamMembers.teamId, teamId), isActiveMember(teamMembers)))
      .orderBy(desc(users.createdAt))
      .limit(perPage)
      .offset(offset),
    db.$count(teamMembers, and(eq(teamMembers.teamId, teamId), isActiveMember(teamMembers))),
  ]);

  return {
    users: userRows.map((user): UserInsights => ({
      ...user,
      name: user.name ?? "",
      documentCount: Number(user.documentCount ?? 0),
      signedDocumentCount: Number(user.signedDocumentCount ?? 0),
    })),
    documents: [],
    totalPages: Math.ceil(count / perPage),
  };
};

const getDocumentInsights = async (
  teamId: number,
  offset: number,
  perPage: number,
  createdAtFrom: Date | null,
): Promise<TeamDetailedInsights> => {
  const where = and(
    eq(envelopes.teamId, teamId),
    isNull(envelopes.deletedAt),
    eq(envelopes.type, EnvelopeType.DOCUMENT),
    createdAtFrom ? gte(envelopes.createdAt, createdAtFrom) : undefined,
  );

  const [documents, count] = await Promise.all([
    db
      .select({
        id: envelopes.id,
        title: envelopes.title,
        status: envelopes.status,
        createdAt: envelopes.createdAt,
        completedAt: envelopes.completedAt,
      })
      .from(envelopes)
      .where(where)
      .orderBy(desc(envelopes.createdAt))
      .limit(perPage)
      .offset(offset),
    db.$count(envelopes, where),
  ]);

  return {
    users: [],
    documents,
    totalPages: Math.ceil(count / perPage),
  };
};

const getTeamSummary = async (teamId: number, createdAtFrom: Date | null): Promise<TeamSummary> => {
  const createdAtFromIso = createdAtFrom?.toISOString();

  const [memberCount, [envelopeStats]] = await Promise.all([
    db.$count(teamMembers, and(eq(teamMembers.teamId, teamId), isActiveMember(teamMembers))),
    db
      .select({
        totalDocuments: sql<number>`count(${envelopes.id})`,
        activeDocuments: sql<number>`count(case when ${envelopes.status} in ('DRAFT', 'PENDING') then 1 end)`,
        completedDocuments: sql<number>`count(case when ${envelopes.status} = 'COMPLETED' then 1 end)`,
        volumeAllTime: sql<number>`count(case when ${envelopes.status} = 'COMPLETED' then 1 end)`,
        volumeThisPeriod: createdAtFromIso
          ? sql<number>`count(case when ${envelopes.status} = 'COMPLETED' and ${envelopes.createdAt} >= ${createdAtFromIso} then 1 end)`
          : sql<number>`count(case when ${envelopes.status} = 'COMPLETED' then 1 end)`,
        documentsThisPeriod: createdAtFromIso
          ? sql<number>`count(case when ${envelopes.createdAt} >= ${createdAtFromIso} then 1 end)`
          : sql<number>`count(${envelopes.id})`,
      })
      .from(envelopes)
      .where(
        and(
          eq(envelopes.teamId, teamId),
          isNull(envelopes.deletedAt),
          eq(envelopes.type, EnvelopeType.DOCUMENT),
        ),
      ),
  ]);

  return {
    totalMembers: memberCount,
    totalDocuments: Number(envelopeStats?.totalDocuments || 0),
    activeDocuments: Number(envelopeStats?.activeDocuments || 0),
    completedDocuments: Number(envelopeStats?.completedDocuments || 0),
    volumeThisPeriod: Number(envelopeStats?.volumeThisPeriod || 0),
    documentsThisPeriod: Number(envelopeStats?.documentsThisPeriod || 0),
    volumeAllTime: Number(envelopeStats?.volumeAllTime || 0),
  };
};
