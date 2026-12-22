import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { z } from "zod";

import { seedPendingDocument } from "../../../../../db/seed/documents";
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

const ZFoundDocuments = z.object({
  ok: z.literal(true),
  data: z.object({
    count: z.number(),
    documents: z.object({
      items: z.array(
        z.object({
          node: z.object({
            id: z.string(),
          }),
        }),
      ),
    }),
  }),
});

const findDocuments = async (query: string) => {
  const { user: admin } = await seedUser({ isAdmin: true });

  const { data } = ZFoundDocuments.parse(
    await callFateAs(admin.id, {
      kind: "query",
      name: "adminDocuments",
      args: {
        query,
        page: 1,
        perPage: 20,
      },
      select: ["id", "count", "documents.id", "documents.title"],
    }),
  );

  return {
    count: data.count,
    ids: data.documents.items.map(({ node }) => node.id),
  };
};

const NOTHING = { count: 0, ids: [] };

describe("adminDocuments", () => {
  it("finds a document by its recipient's email", async () => {
    const { user, team } = await seedUser();
    const document = await seedPendingDocument(user, team.id, ["wanted@test.graffiti.test"]);

    await seedPendingDocument(user, team.id, ["unrelated@test.graffiti.test"]);

    expect(await findDocuments("recipient:wanted@test.graffiti.test")).toEqual({
      count: 1,
      ids: [document.id],
    });
  });

  it("finds a document by its recipient's name, whatever the case", async () => {
    const { user, team } = await seedUser();
    const { user: recipient } = await seedUser({ name: "Grace Hopper" });
    const document = await seedPendingDocument(user, team.id, [recipient]);

    expect(await findDocuments("recipient:GRACE HOPPER")).toEqual({
      count: 1,
      ids: [document.id],
    });
  });

  it("finds nothing for an empty, blank or unknown recipient", async () => {
    const { user, team } = await seedUser();

    await seedPendingDocument(user, team.id, ["someone@test.graffiti.test"]);

    expect(await findDocuments("recipient:")).toEqual(NOTHING);
    expect(await findDocuments("recipient:   ")).toEqual(NOTHING);
    expect(await findDocuments("recipient:no-such-recipient")).toEqual(NOTHING);
  });

  it("takes a number as an exact recipient id, not as text in an email", async () => {
    const { user, team } = await seedUser();
    const document = await seedPendingDocument(user, team.id, ["by-id@test.graffiti.test"]);
    const recipientId = document.recipients[0].id;

    await seedPendingDocument(user, team.id, [`decoy-${recipientId}@test.graffiti.test`]);

    expect(await findDocuments(`recipient:${recipientId}`)).toEqual({
      count: 1,
      ids: [document.id],
    });
    expect(await findDocuments("recipient:2147483646")).toEqual(NOTHING);
  });

  it("takes a number too large for an id as text", async () => {
    const { user, team } = await seedUser();
    const document = await seedPendingDocument(user, team.id, [
      "99999999999999@test.graffiti.test",
    ]);

    expect(await findDocuments("recipient:99999999999999")).toEqual({
      count: 1,
      ids: [document.id],
    });
  });

  it("finds nothing for a user or team id too large to exist", async () => {
    expect(await findDocuments("user:99999999999999")).toEqual(NOTHING);
    expect(await findDocuments("team:99999999999999")).toEqual(NOTHING);
  });
});
