import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../../db/client";
import { users } from "../../../../../db/schema/index";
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

const updateUser = async (input: { id: number; name?: string; email: string }) => {
  const { user: admin } = await seedUser({ isAdmin: true });
  const result = await callFateAs(admin.id, {
    kind: "mutation",
    name: "adminUser.update",
    input,
    select: ["id"],
  });

  expect(result).toMatchObject({ ok: true });

  return await db.query.users.findFirst({
    where: eq(users.id, input.id),
  });
};

describe("adminUser.update", () => {
  it("keeps the casing of an unchanged mixed-case email whose lowercase form is taken", async () => {
    const { user } = await seedUser();

    await seedUser({ email: "sam.lee@test.graffiti.test" });
    await db
      .update(users)
      .set({
        email: "Sam.Lee@Test.Graffiti.test",
      })
      .where(eq(users.id, user.id));

    expect(
      await updateUser({ id: user.id, name: "Renamed", email: "Sam.Lee@Test.Graffiti.test" }),
    ).toMatchObject({ name: "Renamed", email: "Sam.Lee@Test.Graffiti.test" });
  });

  it("stores a new email in lowercase", async () => {
    const { user } = await seedUser();

    expect(
      await updateUser({ id: user.id, email: "New.Address@Test.Graffiti.test" }),
    ).toMatchObject({ email: "new.address@test.graffiti.test" });
  });
});
