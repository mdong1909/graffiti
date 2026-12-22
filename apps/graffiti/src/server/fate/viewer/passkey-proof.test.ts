import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { seedUser } from "../../../../db/seed/users";
import { createTestDb } from "../../../../db/testing/test-db";
import { callFateAs, callFateBatchAs, refusalCodeOf } from "../call-fate-as";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

describe("passkeyProof", () => {
  it("tells the viewer what they can prove who they are with", async () => {
    const { user } = await seedUser();

    const result = await callFateAs(user.id, {
      kind: "query",
      name: "passkeyProof",
      select: ["id", "hasPassword", "hasPasskey"],
    });

    expect(result).toEqual({
      ok: true,
      data: { id: String(user.id), hasPassword: true, hasPasskey: false },
    });
  });
});

describe("passkeyProof.confirm", () => {
  it("limits wrong passwords sent together in one request", async () => {
    const { user } = await seedUser();

    const results = await callFateBatchAs(
      user.id,
      Array.from({ length: 8 }, (_, index) => ({
        kind: "mutation" as const,
        name: "passkeyProof.confirm",
        input: { type: "PASSWORD", password: `wrong-${index}` },
        select: ["id"],
      })),
    );

    const codes = results.map(refusalCodeOf);

    expect(codes.filter((code) => code === "IDENTITY_NOT_CONFIRMED")).toHaveLength(5);
    expect(codes.filter((code) => code === AppErrorCode.TOO_MANY_REQUESTS)).toHaveLength(3);
  });
});
