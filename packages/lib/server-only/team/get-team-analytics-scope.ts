import { db } from '@graffiti/db';
import { EnvelopeType, TeamMemberRole } from '@graffiti/db/enums';
import {
  documentAuditLogs,
  envelopes,
  organisationGroupMembers,
  organisationMembers,
  recipients,
  teamGroups,
  users,
} from '@graffiti/db/schema';
import type { SQL } from 'drizzle-orm';
import { and, eq, exists, gte, inArray, isNull, lt, or, sql } from 'drizzle-orm';

import { TEAM_DOCUMENT_VISIBILITY_MAP } from '../../constants/teams';
import { AppError, AppErrorCode } from '../../errors/app-error';
import { DOCUMENT_AUDIT_LOG_TYPE } from '../../types/document-audit-logs';
import { getHighestTeamRoleInGroup } from '../../utils/teams';
import { buildTeamAccessCondition, buildUserInOrganisationGroupCondition } from './team-access';

export type GetTeamAnalyticsScopeOptions = {
  teamId: number;
  userId: number;
  userEmail: string;
};

/**
 * Authorise the caller for team analytics (ADMIN or MANAGER) and build the
 * envelope visibility scope used by every analytics procedure.
 *
 * The visibility rule mirrors `findDocuments`: an envelope is visible when its
 * visibility meets the caller's role threshold, the caller owns it, or the caller
 * is a recipient. Only non-deleted team documents are considered.
 */
export const getTeamAnalyticsScope = async ({ teamId, userId, userEmail }: GetTeamAnalyticsScopeOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        roles: [TeamMemberRole.ADMIN, TeamMemberRole.MANAGER],
      }),
    columns: {
      id: true,
    },
    with: {
      teamGroups: {
        where: (teamGroup) => buildUserInOrganisationGroupCondition(teamGroup.organisationGroupId, userId),
      },
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: 'You are not allowed to view analytics for this team',
    });
  }

  const role = getHighestTeamRoleInGroup(team.teamGroups);
  const allowedVisibilities = TEAM_DOCUMENT_VISIBILITY_MAP[role];

  /**
   * Condition on the `envelopes` table selecting the non-deleted team documents the caller can see.
   */
  const envelopeScope = and(
    eq(envelopes.type, EnvelopeType.DOCUMENT),
    eq(envelopes.teamId, team.id),
    isNull(envelopes.deletedAt),
    or(
      inArray(envelopes.visibility, allowedVisibilities),
      eq(envelopes.userId, userId),
      exists(
        db
          .select({ id: recipients.id })
          .from(recipients)
          .where(and(eq(recipients.envelopeId, envelopes.id), eq(recipients.email, userEmail))),
      ),
    ),
  );

  return {
    teamId: team.id,
    userId,
    userEmail,
    role,
    allowedVisibilities,
    envelopeScope,
  };
};

export type TeamAnalyticsScope = Awaited<ReturnType<typeof getTeamAnalyticsScope>>;

export type TeamAnalyticsMember = {
  id: number;
  name: string | null;
  email: string;
  avatarImageId: string | null;
};

/**
 * Distinct users who are current members of the team (attached through any of
 * the team's organisation groups).
 */
export const getTeamAnalyticsMembers = async (teamId: number): Promise<Array<TeamAnalyticsMember>> => {
  const members = await db
    .selectDistinct({
      id: users.id,
      name: users.name,
      email: users.email,
      avatarImageId: users.avatarImageId,
    })
    .from(organisationMembers)
    .innerJoin(users, eq(users.id, organisationMembers.userId))
    .where(
      exists(
        db
          .select({ id: organisationGroupMembers.id })
          .from(organisationGroupMembers)
          .innerJoin(teamGroups, eq(teamGroups.organisationGroupId, organisationGroupMembers.groupId))
          .where(
            and(
              eq(organisationGroupMembers.organisationMemberId, organisationMembers.id),
              eq(teamGroups.teamId, teamId),
            ),
          ),
      ),
    );

  return members;
};

/**
 * Completion percentage (0-100) rounded to one decimal, or null when nothing was sent.
 */
export const calculateTeamAnalyticsCompletionRate = ({
  completed,
  sent,
}: {
  completed: number;
  sent: number;
}): number | null => {
  if (sent === 0) {
    return null;
  }

  return Math.round((completed / sent) * 1000) / 10;
};

const MAX_SAFE_COUNT = BigInt(Number.MAX_SAFE_INTEGER);

/**
 * Convert a Postgres COUNT into a JS number, throwing if the value cannot be
 * represented safely.
 *
 * Depending on the driver, Postgres surfaces `bigint` columns as `bigint`, `string`
 * or `number`, so all three are normalised here.
 */
export const toTeamAnalyticsCount = (count: string | number | bigint): number => {
  let value: bigint;

  try {
    value = BigInt(count);
  } catch {
    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: 'Analytics count is not an integer',
    });
  }

  if (value < BigInt(0) || value > MAX_SAFE_COUNT) {
    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: 'Analytics count exceeds the safe integer range',
    });
  }

  return Number(value);
};

/**
 * `scopedEnvelopes` holds the envelopes visible to the caller and `firstSent` holds the time each of
 * them was first sent inside the window. Pass both to `db.with(...)`.
 */
export const buildFirstSentCtes = ({
  envelopeScope,
  sentFrom,
  sentTo,
}: {
  envelopeScope: SQL | undefined;
  sentFrom: Date;
  sentTo: Date;
}) => {
  const scopedEnvelopes = db.$with('scopedEnvelopes').as(
    db
      .select({
        id: envelopes.id,
        status: envelopes.status,
        userId: envelopes.userId,
        teamId: envelopes.teamId,
      })
      .from(envelopes)
      .where(envelopeScope),
  );

  const firstSent = db.$with('firstSent').as(
    db
      .select({
        envelopeId: documentAuditLogs.envelopeId,
        sentAt: sql<Date>`min(${documentAuditLogs.createdAt})`.mapWith(documentAuditLogs.createdAt).as('sentAt'),
      })
      .from(documentAuditLogs)
      .innerJoin(scopedEnvelopes, eq(scopedEnvelopes.id, documentAuditLogs.envelopeId))
      .where(
        and(
          eq(documentAuditLogs.type, DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_SENT),
          gte(documentAuditLogs.createdAt, sentFrom),
          lt(documentAuditLogs.createdAt, sentTo),
        ),
      )
      .groupBy(documentAuditLogs.envelopeId),
  );

  return { scopedEnvelopes, firstSent };
};

export const countWhere = (condition: SQL | undefined) => sql<string>`count(*) filter (where ${condition})`;

export const countDistinctWhere = (column: SQL | { getSQL: () => SQL }, condition: SQL | undefined) =>
  sql<string>`count(distinct ${column}) filter (where ${condition})`;
