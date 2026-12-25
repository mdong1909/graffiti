import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { users } from "../../../../db/schema/index";
import { seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs } from "../call-fate-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const update = async (
  userId: number,
  input: { name?: string; signature?: string; whatsappNumber?: string },
) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "viewer.updateProfile",
    input,
    select: ["id", "name"],
  });

describe("viewer.updateProfile", () => {
  it("changes the name or the signature and leaves the other alone", async () => {
    const { user } = await seedUser({ name: "Jane Doe" });

    expect(await update(user.id, { signature: "J. Doe" })).toMatchObject({
      ok: true,
      data: {
        name: "Jane Doe",
      },
    });
    expect(await update(user.id, { name: "John Doe" })).toMatchObject({ ok: true });

    expect(await db.query.users.findFirst({ where: eq(users.id, user.id) })).toMatchObject({
      name: "John Doe",
      signature: "J. Doe",
    });
  });

  it("saves a WhatsApp number, and refuses a wrong one or none", async () => {
    const { user } = await seedUser();
    const readNumber = async () =>
      (await db.query.users.findFirst({ where: eq(users.id, user.id) }))?.whatsappNumber;

    expect(await update(user.id, { whatsappNumber: "+6500000001" })).toMatchObject({ ok: true });
    expect(await update(user.id, { whatsappNumber: "+65000" })).toMatchObject({ ok: false });
    expect(await update(user.id, { whatsappNumber: "" })).toMatchObject({ ok: false });
    expect(await readNumber()).toBe("+6500000001");
  });

  it("refuses a change with nothing in it", async () => {
    const { user } = await seedUser();

    expect(await update(user.id, {})).toMatchObject({ ok: false });
  });
});
