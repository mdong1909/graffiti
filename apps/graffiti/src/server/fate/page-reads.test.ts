import { FileVersionKind } from "@graffiti/shared/records/enums.ts";
import { Hono } from "hono";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { db } from "../../../db/client";
import { files, fileVersions } from "../../../db/schema/index";
import { seedFile } from "../../../db/seed/files";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { openPageAs } from "../open-page-as";
import { loadFatePage } from "./page-reads";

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
  "/vendors",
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

    await seedFile({ estateId: team.id, name });

    const read: Array<unknown> = [];

    JSON.parse(await readSnapshot(user.id, "/files"), (_key, value: unknown) => {
      read.push(value);

      return value;
    });

    expect(read).toContain(name);
  });

  it("leaves the reading to the browser when there are too many files to send with the page", async () => {
    const { user, team } = await seedUser();

    const added = await db
      .insert(files)
      .values(
        Array.from({ length: 4000 }, (_, index) => ({
          estateId: team.id,
          uploadedById: user.id,
          contentType: "application/pdf",
          name: `Minutes ${index}`,
        })),
      )
      .returning();

    await db.insert(fileVersions).values(
      added.map(({ id }) => ({
        fileId: id,
        kind: FileVersionKind.UPLOADED,
        storageKey: `seed/${id}.pdf`,
      })),
    );

    const response = await openPageAs(user.id, "/files");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: "navigated",
      snapshot: null,
    });
  });

  it("doesn't hide that the reading failed", async () => {
    const problems: Array<string> = [];

    const app = new Hono()
      .onError((error, c) => {
        problems.push(error.message);

        return c.body(null, 500);
      })
      .get("/", async (c) =>
        c.json(
          await loadFatePage(c, async () => {
            throw new Error("The database is away");
          }),
        ),
      );

    expect((await app.request("/")).status).toBe(500);
    expect(problems).toEqual(["The database is away"]);
  });
});
