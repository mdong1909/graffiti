import { db } from "@db/client";
import { estateMonthlyStats } from "@db/schema/index";
import { seedUser } from "@db/seed/users";
import { currentMonthlyPeriod } from "@graffiti/shared/monthly-period.ts";
import { eq } from "drizzle-orm";

import { recordTeamUsage } from "~/server/team/record-team-usage";

import { expect, test } from "../../fixtures/test";

const findStats = async (estateId: number) =>
  await db.query.estateMonthlyStats.findMany({
    where: eq(estateMonthlyStats.estateId, estateId),
    columns: {
      period: true,
      documentCount: true,
      emailCount: true,
      apiCount: true,
    },
  });

// Needs several connections, which the in-process database of the unit tests does not have. The rest is covered in
// `apps/graffiti/src/server/team/record-team-usage.test.ts`.
test("[TEAM_USAGE]: concurrent uses add up and leave the other counts alone", async () => {
  const { team } = await seedUser();

  await recordTeamUsage({ estateId: team.id, type: "email", count: 2 });
  await Promise.all([
    recordTeamUsage({ estateId: team.id, type: "document", count: 1 }),
    recordTeamUsage({ estateId: team.id, type: "document", count: 1 }),
    recordTeamUsage({ estateId: team.id, type: "document", count: 3 }),
  ]);

  expect(await findStats(team.id)).toEqual([
    {
      period: currentMonthlyPeriod(),
      documentCount: 5,
      emailCount: 2,
      apiCount: 0,
    },
  ]);
});
