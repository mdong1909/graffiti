import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { EnvelopeType } from "@graffiti/shared/records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "@graffiti/shared/types/document-audit-logs.ts";
import type { SQL } from "drizzle-orm";
import { and, eq, gte, isNull, lt, sql } from "drizzle-orm";

import { db } from "../../../db/client";
import { documentAuditLogs, envelopes, teamMembers, users } from "../../../db/schema/index";
import { isActiveMember } from "./active-member";
import { buildTeamAccessCondition } from "./team-access";

export type GetTeamAnalyticsScopeOptions = {
  teamId: number;
  userId: number;
  userEmail: string;
};

/**
 * Checks the caller may read the team's analytics and builds the envelope scope every report uses.
 */
export const getTeamAnalyticsScope = async ({
  teamId,
  userId,
  userEmail,
}: GetTeamAnalyticsScopeOptions) => {
  const team = await db.query.teams.findFirst({
    where: (team) =>
      buildTeamAccessCondition(team, {
        teamId,
        userId,
        permission: "estate.analytics",
      }),
    columns: {
      id: true,
    },
  });

  if (!team) {
    throw new AppError(AppErrorCode.UNAUTHORIZED, {
      message: "You are not allowed to view analytics for this team",
    });
  }

  /**
   * Condition on the `envelopes` table selecting the team's documents that are not deleted.
   */
  const envelopeScope = and(
    eq(envelopes.type, EnvelopeType.DOCUMENT),
    eq(envelopes.teamId, team.id),
    isNull(envelopes.deletedAt),
  );

  return {
    teamId: team.id,
    userId,
    userEmail,
    envelopeScope,
  };
};

export type TeamAnalyticsMember = {
  id: number;
  name: string | null;
  email: string;
  avatarImageId: string | null;
};

/**
 * The users who are current members of the team.
 */
export const getTeamAnalyticsMembers = async (
  teamId: number,
): Promise<Array<TeamAnalyticsMember>> => {
  const members = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      avatarImageId: users.avatarImageId,
    })
    .from(teamMembers)
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .where(and(eq(teamMembers.teamId, teamId), isActiveMember(teamMembers)));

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
      message: "Analytics count is not an integer",
    });
  }

  if (value < BigInt(0) || value > MAX_SAFE_COUNT) {
    throw new AppError(AppErrorCode.UNKNOWN_ERROR, {
      message: "Analytics count exceeds the safe integer range",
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
  const scopedEnvelopes = db.$with("scopedEnvelopes").as(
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

  const firstSent = db.$with("firstSent").as(
    db
      .select({
        envelopeId: documentAuditLogs.envelopeId,
        sentAt: sql<Date>`min(${documentAuditLogs.createdAt})`
          .mapWith(documentAuditLogs.createdAt)
          .as("sentAt"),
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

export const countWhere = (condition: SQL | undefined) =>
  sql<string>`count(*) filter (where ${condition})`;

export const countDistinctWhere = (
  column: SQL | { getSQL: () => SQL },
  condition: SQL | undefined,
) => sql<string>`count(distinct ${column}) filter (where ${condition})`;
