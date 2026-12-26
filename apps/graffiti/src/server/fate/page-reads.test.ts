import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { seedFile } from "../../../db/seed/files";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { openPageAs } from "../open-page-as";

const ZFatePage = z.object({
  status: z.literal("found"),
  snapshot: z.string(),
});

const PAGES = [
  "/",
  "/files",
  "/issues",
  "/equipment",
  "/tenders",
  "/settings",
  "/settings/estate",
  "/settings/security/activity",
];

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const readSnapshot = async (userId: number, path: string) => {
  const page: unknown = await (await openPageAs(userId, path)).json();

  return ZFatePage.parse(page).snapshot;
};

describe("loadFatePage", () => {
  it("hands every page its snapshot as text, which is a fraction of an object's size once compressed", async () => {
    const { user } = await seedUser();

    for (const path of PAGES) {
      const snapshot: unknown = JSON.parse(await readSnapshot(user.id, path));

      expect(snapshot, path).toMatchObject({
        id: expect.any(String),
        version: expect.any(Number),
      });
    }
  });

  it("keeps a name with markup, quotes and line separators as it was typed", async () => {
    const name = `</script><!-- "Lift" \\ & \u2028\u2029 合同`;
    const { user, team } = await seedUser();

    await seedFile({ teamId: team.id, name });

    const read: Array<unknown> = [];

    JSON.parse(await readSnapshot(user.id, "/files"), (_key, value: unknown) => {
      read.push(value);

      return value;
    });

    expect(read).toContain(name);
  });
});
