import { db } from "@db/client";
import { teamMonthlyStats } from "@db/schema/index";
import { seedUser } from "@db/seed/users";
import { currentMonthlyPeriod } from "@graffiti/shared/monthly-period.ts";
import { eq } from "drizzle-orm";

import { recordTeamUsage } from "~/server/team/record-team-usage";

import { expect, test } from "../../fixtures/test";

test.describe.configure({ mode: "parallel" });

const findStats = async (teamId: number) =>
  await db.query.teamMonthlyStats.findMany({
    where: eq(teamMonthlyStats.teamId, teamId),
    columns: {
      period: true,
      documentCount: true,
      emailCount: true,
      apiCount: true,
      emailReports: true,
    },
  });

test("[TEAM_USAGE]: the first use in a month starts that month's counts", async () => {
  const { team } = await seedUser();

  await recordTeamUsage({ teamId: team.id, type: "email", count: 3 });

  expect(await findStats(team.id)).toEqual([
    {
      period: currentMonthlyPeriod(),
      documentCount: 0,
      emailCount: 3,
      apiCount: 0,
      emailReports: 0,
    },
  ]);
});

test("[TEAM_USAGE]: concurrent uses add up and leave the other counts alone", async () => {
  const { team } = await seedUser();

  await recordTeamUsage({ teamId: team.id, type: "email", count: 2 });
  await Promise.all([
    recordTeamUsage({ teamId: team.id, type: "document", count: 1 }),
    recordTeamUsage({ teamId: team.id, type: "document", count: 1 }),
    recordTeamUsage({ teamId: team.id, type: "document", count: 3 }),
  ]);

  expect(await findStats(team.id)).toEqual([
    {
      period: currentMonthlyPeriod(),
      documentCount: 5,
      emailCount: 2,
      apiCount: 0,
      emailReports: 0,
    },
  ]);
});

test("[TEAM_USAGE]: a count that cannot be saved does not stop the caller", async () => {
  const missingTeamId = 2_000_000_000;

  await expect(
    recordTeamUsage({ teamId: missingTeamId, type: "document", count: 1 }),
  ).resolves.toBeUndefined();

  expect(await findStats(missingTeamId)).toEqual([]);
});
