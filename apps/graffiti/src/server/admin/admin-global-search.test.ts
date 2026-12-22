import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { seedPendingDocument } from "../../../db/seed/documents";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { adminGlobalSearch } from "./admin-global-search";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const searchPaths = async (query: string) =>
  Object.fromEntries(
    (await adminGlobalSearch({ query })).map(({ type, results }) => [
      type,
      results.map(({ path }) => path),
    ]),
  );

describe("adminGlobalSearch", () => {
  it("takes a number as the id of a user, team or recipient, never of a document", async () => {
    const { user, team } = await seedUser();
    const { user: signer } = await seedUser();
    const document = await seedPendingDocument(user, team.id, [signer], {
      createDocumentOptions: { title: "1 2 3 4 5 6 7 8 9" },
    });
    const [recipient] = document.recipients;

    expect(await searchPaths(String(user.id))).toMatchObject({ user: [`/admin/users/${user.id}`] });
    expect(await searchPaths(String(team.id))).toMatchObject({ team: [`/admin/teams/${team.id}`] });

    const groups = await adminGlobalSearch({ query: String(recipient.id) });

    expect(groups.find(({ type }) => type === "document")).toBeUndefined();
    expect(groups.find(({ type }) => type === "recipient")?.results).toEqual([
      {
        label: recipient.email,
        sublabel: `#${recipient.id} · ${recipient.name} · ${document.title}`,
        path: `/admin/documents/${document.id}`,
        value: `recipient ${recipient.id} ${recipient.name} ${recipient.email} ${document.title}`,
      },
    ]);
  });

  it("searches text for a number too large to be an id", async () => {
    const { user, team } = await seedUser();
    const document = await seedPendingDocument(user, team.id, [], {
      createDocumentOptions: { title: "Invoice 99999999999999" },
    });

    expect(await searchPaths("99999999999999")).toEqual({
      document: [`/admin/documents/${document.id}`],
    });
  });

  it("finds only the document with a given envelope id", async () => {
    const { user, team } = await seedUser();
    const document = await seedPendingDocument(user, team.id, []);

    // Text search would find this one by its title.
    await seedPendingDocument(user, team.id, [], {
      createDocumentOptions: { title: `Copy of ${document.id}` },
    });

    expect(await searchPaths(document.id)).toEqual({
      document: [`/admin/documents/${document.id}`],
    });
  });

  it("finds documents by title and users by email", async () => {
    const { user, team } = await seedUser();
    const document = await seedPendingDocument(user, team.id, [], {
      createDocumentOptions: { title: "Zebra crossing permit" },
    });

    expect(await searchPaths("zebra")).toEqual({ document: [`/admin/documents/${document.id}`] });
    expect(await searchPaths(user.email)).toMatchObject({ user: [`/admin/users/${user.id}`] });
  });

  it("answers no groups when nothing matches", async () => {
    expect(await adminGlobalSearch({ query: "999999999" })).toEqual([]);
    expect(await adminGlobalSearch({ query: "no-such-thing-9x7q" })).toEqual([]);
  });
});
