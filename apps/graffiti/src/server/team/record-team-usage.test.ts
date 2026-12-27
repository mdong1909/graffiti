import { currentMonthlyPeriod } from "@graffiti/shared/monthly-period.ts";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { estateMonthlyStats } from "../../../db/schema/index";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { recordTeamUsage } from "./record-team-usage";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const findStats = async (estateId: number) =>
  await db.query.estateMonthlyStats.findMany({
    where: eq(estateMonthlyStats.estateId, estateId),
    columns: {
      period: true,
      documentCount: true,
      emailCount: true,
    },
  });

describe("recordTeamUsage", () => {
  it("starts the month's counts on the first use", async () => {
    const { team } = await seedUser();

    await recordTeamUsage({ estateId: team.id, type: "email", count: 3 });

    expect(await findStats(team.id)).toEqual([
      {
        period: currentMonthlyPeriod(),
        documentCount: 0,
        emailCount: 3,
      },
    ]);
  });

  it("adds later uses to the same month and leaves the other counts alone", async () => {
    const { team } = await seedUser();

    await recordTeamUsage({ estateId: team.id, type: "email", count: 2 });
    await recordTeamUsage({ estateId: team.id, type: "document", count: 1 });
    await recordTeamUsage({ estateId: team.id, type: "document", count: 3 });

    expect(await findStats(team.id)).toEqual([
      {
        period: currentMonthlyPeriod(),
        documentCount: 4,
        emailCount: 2,
      },
    ]);
  });

  it("doesn't stop the caller when a count can't be saved", async () => {
    const missingTeamId = 2_000_000_000;

    await expect(
      recordTeamUsage({ estateId: missingTeamId, type: "document", count: 1 }),
    ).resolves.toBeUndefined();

    expect(await findStats(missingTeamId)).toEqual([]);
  });
});
