import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../../db/client";
import { users } from "../../../../../db/schema/index";
import { seedNonAdmin } from "../../../../../db/seed/teams";
import { seedUser } from "../../../../../db/seed/users";
import { createTestDb } from "../../../../../db/testing/test-db";
import { callFateAs } from "../../call-fate-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

describe("adminUser.update", () => {
  it("changes a person's name but never their email or role, whatever is sent", async () => {
    const { user: admin } = await seedUser();
    const { user } = await seedNonAdmin();

    // Identity providers used to store mixed-case emails, which a rename must leave alone.
    await db
      .update(users)
      .set({
        email: "Sam.Lee@Test.Graffiti.test",
      })
      .where(eq(users.id, user.id));

    const result = await callFateAs(admin.id, {
      kind: "mutation",
      name: "adminUser.update",
      input: {
        id: user.id,
        name: "Renamed",
        email: "somebody-else@test.graffiti.test",
        role: "admin",
        roles: ["admin"],
      },
      select: ["id"],
    });

    expect(result).toMatchObject({ ok: true });
    expect(
      await db.query.users.findFirst({
        where: eq(users.id, user.id),
      }),
    ).toMatchObject({ name: "Renamed", email: "Sam.Lee@Test.Graffiti.test", role: "user" });
  });
});
