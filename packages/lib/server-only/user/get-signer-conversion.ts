import { db } from '@graffiti/db';
import { sql } from 'drizzle-orm';

export const getSignerConversionMonthly = async () => {
  const result = await db.execute<{ month: string; count: string; cume_count: string }>(sql`
    SELECT
      to_char(DATE_TRUNC('MONTH', "User"."createdAt"), 'YYYY-MM') AS month,
      COUNT(DISTINCT "Recipient"."email") AS count,
      SUM(COUNT(DISTINCT "Recipient"."email")) OVER (ORDER BY DATE_TRUNC('MONTH', "User"."createdAt")) AS cume_count
    FROM "Recipient"
    INNER JOIN "User" ON "Recipient"."email" = "User"."email"
    WHERE "User"."disabled" = false
      AND "Recipient"."signedAt" IS NOT NULL
      AND "Recipient"."signedAt" < "User"."createdAt"
    GROUP BY DATE_TRUNC('MONTH', "User"."createdAt")
    ORDER BY month DESC
  `);

  return result.rows.map((row) => ({
    month: row.month,
    count: Number(row.count),
    cume_count: Number(row.cume_count),
  }));
};

export type GetSignerConversionMonthlyResult = Awaited<ReturnType<typeof getSignerConversionMonthly>>;
