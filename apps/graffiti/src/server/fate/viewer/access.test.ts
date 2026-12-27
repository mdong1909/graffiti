import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../../db/client";
import { userSecurityAuditLogs } from "../../../../db/schema/index";
import { seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, refusalCodeOf } from "../call-fate-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const readActivity = async (userId: number, args: { page: number; perPage: number }) =>
  await callFateAs(userId, {
    kind: "query",
    name: "securityAuditLogs",
    args,
    select: ["count", "totalPages", "logs.type"],
  });

describe("a viewer's own account", () => {
  it("shows their security activity a page at a time, and nobody else's", async () => {
    const { user } = await seedUser();
    const { user: other } = await seedUser();

    await db.insert(userSecurityAuditLogs).values([
      { userId: user.id, type: "SIGN_IN", createdAt: new Date("2026-12-24") },
      { userId: user.id, type: "PASSWORD_UPDATE", createdAt: new Date("2026-12-25") },
      { userId: other.id, type: "PASSKEY_CREATED" },
    ]);

    expect(await readActivity(user.id, { page: 1, perPage: 10 })).toMatchObject({
      data: {
        count: 2,
        logs: { items: [{ node: { type: "PASSWORD_UPDATE" } }, { node: { type: "SIGN_IN" } }] },
      },
    });
    expect(await readActivity(user.id, { page: 2, perPage: 1 })).toMatchObject({
      data: {
        count: 2,
        totalPages: 2,
        logs: { items: [{ node: { type: "SIGN_IN" } }] },
      },
    });
  });

  it("shows each event of the same moment once across pages, the last recorded first", async () => {
    const { user } = await seedUser();
    const createdAt = new Date("2026-12-24");

    await db.insert(userSecurityAuditLogs).values([
      { userId: user.id, type: "SIGN_IN", createdAt },
      { userId: user.id, type: "PASSKEY_CREATED", createdAt },
      { userId: user.id, type: "PASSWORD_UPDATE", createdAt },
    ]);

    for (const [index, type] of ["PASSWORD_UPDATE", "PASSKEY_CREATED", "SIGN_IN"].entries()) {
      expect(await readActivity(user.id, { page: index + 1, perPage: 1 })).toMatchObject({
        data: { logs: { items: [{ node: { type } }] } },
      });
    }
  });

  it("can't be read or changed by someone signed out", async () => {
    const results = [
      await callFateAs(null, { kind: "query", name: "viewer", select: ["id"] }),
      await callFateAs(null, {
        kind: "query",
        name: "securityAuditLogs",
        args: { page: 1, perPage: 10 },
        select: ["count"],
      }),
    ];

    for (const [name, input] of [
      ["viewer.updateProfile", { name: "Taken Over", signature: "" }],
      [
        "viewer.confirmEmailChange",
        { email: "change@example.com", currentCode: "12345678", token: "a".repeat(32) },
      ],
      ["passkeyProof.createChallenge", {}],
      ["passkeyProof.sendCode", {}],
      ["passkeyProof.confirm", { type: "PASSWORD", password: "password" }],
    ] as const) {
      results.push(await callFateAs(null, { kind: "mutation", name, input, select: ["id"] }));
    }

    expect(results.map(refusalCodeOf)).toEqual(results.map(() => "UNAUTHORIZED"));
  });
});
