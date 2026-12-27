import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../db/client";
import { estateMembers } from "../../db/schema/index";
import { seedUser } from "../../db/seed/users";
import { createTestDb } from "../../db/testing/test-db";
import { runSignedInAs } from "./fate/call-fate-as";
import { getPageTeam } from "./request-state";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

describe("getPageTeam", () => {
  it("is read once in a request and again in the next", async () => {
    const { user, team } = await seedUser();

    await runSignedInAs(user.id, async () => {
      expect(await getPageTeam(user.id)).toMatchObject({ id: team.id });

      await db.delete(estateMembers).where(eq(estateMembers.userId, user.id));

      expect(await getPageTeam(user.id)).toMatchObject({ id: team.id });
    });

    await runSignedInAs(user.id, async () => {
      expect(await getPageTeam(user.id)).toBeNull();
    });
  });
});
