import { sql } from "drizzle-orm";

import { db } from "../../../db/client";

export const getSignerConversionMonthly = async () => {
  const result = await db.execute<{ month: string; count: string; cume_count: string }>(sql`
    SELECT
      to_char(DATE_TRUNC('MONTH', "user"."createdAt"), 'YYYY-MM') AS month,
      COUNT(DISTINCT "Recipient"."email") AS count,
      SUM(COUNT(DISTINCT "Recipient"."email")) OVER (ORDER BY DATE_TRUNC('MONTH', "user"."createdAt")) AS cume_count
    FROM "Recipient"
    INNER JOIN "user" ON "Recipient"."email" = "user"."email"
    WHERE "user"."banned" IS NOT TRUE
      AND "Recipient"."signedAt" IS NOT NULL
      AND "Recipient"."signedAt" < "user"."createdAt"
    GROUP BY DATE_TRUNC('MONTH', "user"."createdAt")
    ORDER BY month DESC
  `);

  return result.rows.map((row) => ({
    month: row.month,
    count: Number(row.count),
    cume_count: Number(row.cume_count),
  }));
};

export type GetSignerConversionMonthlyResult = Awaited<
  ReturnType<typeof getSignerConversionMonthly>
>;
