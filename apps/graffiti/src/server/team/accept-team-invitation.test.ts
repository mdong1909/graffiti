import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { estateMembers, users } from "../../../db/schema/index";
import { seedInvite } from "../../../db/seed/teams";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { runJobsInProcess } from "../jobs/run-jobs-in-process";
import { acceptTeamInvitation } from "./accept-team-invitation";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  await testDb.dispose();
});

/** The id of the member who joins a new team when an invite to `email` is accepted. */
const acceptInviteTo = async (email: string) => {
  const { user: owner, team } = await seedUser();
  const { token } = await seedInvite({ email, estateId: team.id });

  await acceptTeamInvitation({ token });

  const members = await db.query.estateMembers.findMany({
    where: eq(estateMembers.estateId, team.id),
  });

  return members.map(({ userId }) => userId).filter((userId) => userId !== owner.id);
};

describe("acceptTeamInvitation", () => {
  // Identity providers left mixed-case accounts behind before emails were normalised.
  it("adds the account with the invite's exact casing, or else the lowercase one", async () => {
    const { user: lowercase } = await seedUser({ email: "jane.doe@test.graffiti.test" });
    const [mixedCase] = await db
      .insert(users)
      .values({
        email: "Jane.Doe@Test.Graffiti.test",
        name: "Jane",
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning();

    expect(await acceptInviteTo("Jane.Doe@Test.Graffiti.test")).toEqual([mixedCase.id]);
    expect(await acceptInviteTo("JANE.DOE@TEST.GRAFFITI.TEST")).toEqual([lowercase.id]);
    expect(await acceptInviteTo("jane.doe@test.graffiti.test")).toEqual([lowercase.id]);
  });
});
