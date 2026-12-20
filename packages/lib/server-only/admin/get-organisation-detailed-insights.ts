import { and, desc, eq, gte, isNull, sql } from 'drizzle-orm';

import { db } from '@graffiti/db';
import type { DocumentStatus } from '@graffiti/db/enums';
import { EnvelopeType } from '@graffiti/db/enums';
import { envelopes, organisationMembers, teams, users } from '@graffiti/db/schema';
import type { DateRange } from '@graffiti/lib/types/search-params';

export type OrganisationSummary = {
  totalTeams: number;
  totalMembers: number;
  totalDocuments: number;
  activeDocuments: number;
  completedDocuments: number;
  volumeThisPeriod: number;
  documentsThisPeriod: number;
  volumeAllTime: number;
};

export type OrganisationDetailedInsights = {
  teams: Array<TeamInsights>;
  users: Array<UserInsights>;
  documents: Array<DocumentInsights>;
  totalPages: number;
  summary?: OrganisationSummary;
};

export type TeamInsights = {
  id: number;
  name: string;
  memberCount: number;
  documentCount: number;
  createdAt: Date;
};

export type UserInsights = {
  id: number;
  name: string;
  email: string;
  documentCount: number;
  signedDocumentCount: number;
  createdAt: Date;
};

export type DocumentInsights = {
  id: string;
  title: string;
  status: DocumentStatus;
  teamName: string;
  createdAt: Date;
  completedAt: Date | null;
};

export type GetOrganisationDetailedInsightsOptions = {
  organisationId: string;
  page?: number;
  perPage?: number;
  dateRange?: DateRange;
  view: 'teams' | 'users' | 'documents';
};

export async function getOrganisationDetailedInsights({
  organisationId,
  page = 1,
  perPage = 10,
  dateRange = 'last30days',
  view,
}: GetOrganisationDetailedInsightsOptions): Promise<OrganisationDetailedInsights> {
  const offset = Math.max(page - 1, 0) * perPage;

  const now = new Date();
  let createdAtFrom: Date | null = null;

  switch (dateRange) {
    case 'last30days': {
      createdAtFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      break;
    }
    case 'last90days': {
      createdAtFrom = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      break;
    }
    case 'lastYear': {
      createdAtFrom = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
      break;
    }
    case 'allTime':
    default:
      createdAtFrom = null;
      break;
  }

  const summaryData = await getOrganisationSummary(organisationId, createdAtFrom);

  const viewData = await (async () => {
    switch (view) {
      case 'teams':
        return await getTeamInsights(organisationId, offset, perPage, createdAtFrom);
      case 'users':
        return await getUserInsights(organisationId, offset, perPage, createdAtFrom);
      case 'documents':
        return await getDocumentInsights(organisationId, offset, perPage, createdAtFrom);
      default:
        throw new Error(`Invalid view: ${view}`);
    }
  })();

  return {
    ...viewData,
    summary: summaryData,
  };
}

async function getTeamInsights(
  organisationId: string,
  offset: number,
  perPage: number,
  createdAtFrom: Date | null,
): Promise<OrganisationDetailedInsights> {
  const [teamRows, count] = await Promise.all([
    db
      .select({
        id: teams.id,
        name: teams.name,
        createdAt: teams.createdAt,
        memberCount: sql<number>`(
          select count(distinct om."userId")
          from "TeamGroup" as tg
          inner join "OrganisationGroup" as og on og.id = tg."organisationGroupId"
          inner join "OrganisationGroupMember" as ogm on ogm."groupId" = og.id
          inner join "OrganisationMember" as om on om.id = ogm."organisationMemberId"
          where tg."teamId" = "Team"."id"
        )`.as('memberCount'),
        documentCount: sql<number>`(
          select count(e.id)
          from "Envelope" as e
          where e."teamId" = "Team"."id"
            and e."deletedAt" is null
            and e.type = ${EnvelopeType.DOCUMENT}
            ${createdAtFrom ? sql`and e."createdAt" >= ${createdAtFrom.toISOString()}` : sql``}
        )`.as('documentCount'),
      })
      .from(teams)
      .where(eq(teams.organisationId, organisationId))
      .orderBy(desc(sql`${sql.identifier('documentCount')}`))
      .limit(perPage)
      .offset(offset),
    db.$count(teams, eq(teams.organisationId, organisationId)),
  ]);

  return {
    teams: teamRows.map((team): TeamInsights => ({
      ...team,
      memberCount: Number(team.memberCount ?? 0),
      documentCount: Number(team.documentCount ?? 0),
    })),
    users: [],
    documents: [],
    totalPages: Math.ceil(count / perPage),
  };
}

async function getUserInsights(
  organisationId: string,
  offset: number,
  perPage: number,
  createdAtFrom: Date | null,
): Promise<OrganisationDetailedInsights> {
  const createdAtFilter = createdAtFrom ? sql`and e."createdAt" >= ${createdAtFrom.toISOString()}` : sql``;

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
          inner join "Team" as t on t.id = e."teamId"
          where e."userId" = ${users.id}
            and t."organisationId" = ${organisationId}
            and e."deletedAt" is null
            and e.type = ${EnvelopeType.DOCUMENT}
            ${createdAtFilter}
        )`.as('documentCount'),
        signedDocumentCount: sql<number>`(
          select count(e.id)
          from "Recipient" as r
          inner join "Envelope" as e on e.id = r."envelopeId"
          inner join "Team" as t on t.id = e."teamId"
          where r.email = ${users.email}
            and r."signedAt" is not null
            and t."organisationId" = ${organisationId}
            and e."deletedAt" is null
            and e.type = ${EnvelopeType.DOCUMENT}
            ${createdAtFilter}
        )`.as('signedDocumentCount'),
      })
      .from(organisationMembers)
      .innerJoin(users, eq(users.id, organisationMembers.userId))
      .where(eq(organisationMembers.organisationId, organisationId))
      .orderBy(desc(users.createdAt))
      .limit(perPage)
      .offset(offset),
    db.$count(organisationMembers, eq(organisationMembers.organisationId, organisationId)),
  ]);

  return {
    teams: [],
    users: userRows.map((user): UserInsights => ({
      ...user,
      name: user.name ?? '',
      documentCount: Number(user.documentCount ?? 0),
      signedDocumentCount: Number(user.signedDocumentCount ?? 0),
    })),
    documents: [],
    totalPages: Math.ceil(count / perPage),
  };
}

async function getDocumentInsights(
  organisationId: string,
  offset: number,
  perPage: number,
  createdAtFrom: Date | null,
): Promise<OrganisationDetailedInsights> {
  const where = and(
    eq(teams.organisationId, organisationId),
    isNull(envelopes.deletedAt),
    eq(envelopes.type, EnvelopeType.DOCUMENT),
    createdAtFrom ? gte(envelopes.createdAt, createdAtFrom) : undefined,
  );

  const [documents, [countResult]] = await Promise.all([
    db
      .select({
        id: envelopes.id,
        title: envelopes.title,
        status: envelopes.status,
        createdAt: envelopes.createdAt,
        completedAt: envelopes.completedAt,
        teamName: teams.name,
      })
      .from(envelopes)
      .innerJoin(teams, eq(envelopes.teamId, teams.id))
      .where(where)
      .orderBy(desc(envelopes.createdAt))
      .limit(perPage)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)` })
      .from(envelopes)
      .innerJoin(teams, eq(envelopes.teamId, teams.id))
      .where(where),
  ]);

  const count = Number(countResult?.count || 0);

  return {
    teams: [],
    users: [],
    documents,
    totalPages: Math.ceil(count / perPage),
  };
}

async function getOrganisationSummary(
  organisationId: string,
  createdAtFrom: Date | null,
): Promise<OrganisationSummary> {
  const createdAtFromIso = createdAtFrom?.toISOString();

  const [teamCount, memberCount, [envelopeStats]] = await Promise.all([
    db.$count(teams, eq(teams.organisationId, organisationId)),
    db.$count(organisationMembers, eq(organisationMembers.organisationId, organisationId)),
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
      .innerJoin(teams, eq(teams.id, envelopes.teamId))
      .where(
        and(
          eq(teams.organisationId, organisationId),
          isNull(envelopes.deletedAt),
          eq(envelopes.type, EnvelopeType.DOCUMENT),
        ),
      ),
  ]);

  return {
    totalTeams: teamCount,
    totalMembers: memberCount,
    totalDocuments: Number(envelopeStats?.totalDocuments || 0),
    activeDocuments: Number(envelopeStats?.activeDocuments || 0),
    completedDocuments: Number(envelopeStats?.completedDocuments || 0),
    volumeThisPeriod: Number(envelopeStats?.volumeThisPeriod || 0),
    documentsThisPeriod: Number(envelopeStats?.documentsThisPeriod || 0),
    volumeAllTime: Number(envelopeStats?.volumeAllTime || 0),
  };
}
