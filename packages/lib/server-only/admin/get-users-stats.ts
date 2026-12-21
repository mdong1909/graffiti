import { eq, isNull, or, sql } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { UserSecurityAuditLogType } from '@graffiti/db/enums';
import { users } from '@graffiti/db/schema';

export const getUsersCount = async () => {
  return await db.$count(users, or(isNull(users.banned), eq(users.banned, false)));
};

export type GetUserWithDocumentMonthlyGrowth = Array<{
  month: string;
  count: number;
  signed_count: number;
}>;

type GetUserWithDocumentMonthlyGrowthQueryResult = {
  month: string;
  count: string | number;
  signed_count: string | number;
};

export const getUserWithSignedDocumentMonthlyGrowth = async () => {
  const { rows } = await db.execute<GetUserWithDocumentMonthlyGrowthQueryResult>(sql`
      SELECT
        to_char(DATE_TRUNC('month', "Envelope"."createdAt"), 'YYYY-MM') AS "month",
        COUNT(DISTINCT "Envelope"."userId") as "count",
        COUNT(DISTINCT CASE WHEN "Envelope"."status" = 'COMPLETED' THEN "Envelope"."userId" END) as "signed_count"
      FROM "Envelope"
      INNER JOIN "Team" ON "Envelope"."teamId" = "Team"."id"
      INNER JOIN "Organisation" ON "Team"."organisationId" = "Organisation"."id"
      INNER JOIN "user" ON "Envelope"."userId" = "user"."id"
      WHERE "Envelope"."type" = 'DOCUMENT'::"EnvelopeType"
        AND "user"."banned" IS NOT TRUE
      GROUP BY DATE_TRUNC('month', "Envelope"."createdAt")
      ORDER BY DATE_TRUNC('month', "Envelope"."createdAt") DESC
      LIMIT 12
  `);

  return rows.map((row) => ({
    month: row.month,
    count: Number(row.count),
    signed_count: Number(row.signed_count),
  }));
};

export type GetMonthlyActiveUsersResult = Array<{
  month: string;
  count: number;
  cume_count: number;
}>;

type GetMonthlyActiveUsersQueryResult = {
  month: string;
  count: string | number;
  cume_count: string | number;
};

export const getMonthlyActiveUsers = async () => {
  const { rows } = await db.execute<GetMonthlyActiveUsersQueryResult>(sql`
      SELECT
        to_char(DATE_TRUNC('MONTH', "UserSecurityAuditLog"."createdAt"), 'YYYY-MM') AS "month",
        COUNT(DISTINCT "UserSecurityAuditLog"."userId") AS "count",
        SUM(COUNT(DISTINCT "UserSecurityAuditLog"."userId")) OVER (
          ORDER BY DATE_TRUNC('MONTH', "UserSecurityAuditLog"."createdAt")
        ) AS "cume_count"
      FROM "UserSecurityAuditLog"
      INNER JOIN "user" ON "user"."id" = "UserSecurityAuditLog"."userId"
      WHERE "UserSecurityAuditLog"."type" = ${UserSecurityAuditLogType.SIGN_IN}::"UserSecurityAuditLogType"
        AND "user"."banned" IS NOT TRUE
      GROUP BY DATE_TRUNC('MONTH', "UserSecurityAuditLog"."createdAt")
      ORDER BY "month" DESC
      LIMIT 12
  `);

  return rows.map((row) => ({
    month: row.month,
    count: Number(row.count),
    cume_count: Number(row.cume_count),
  }));
};
