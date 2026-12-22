import { desc, eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { userSecurityAuditLogs } from "../../../db/schema/index";
import { seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { onSessionCreated } from "./hooks";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

const signInFrom = async (headers: Record<string, string>) => {
  const { user } = await seedUser();

  await onSessionCreated({ userId: String(user.id) }, new Headers(headers));

  return await db.query.userSecurityAuditLogs.findFirst({
    where: eq(userSecurityAuditLogs.userId, user.id),
    orderBy: desc(userSecurityAuditLogs.id),
    columns: {
      type: true,
      ipAddress: true,
    },
  });
};

describe("onSessionCreated", () => {
  it("records a sign-in under the address Cloudflare saw, not one the client sent", async () => {
    expect(
      await signInFrom({ "cf-connecting-ip": "2001:db8::7", "x-forwarded-for": "198.51.100.1" }),
    ).toEqual({
      type: "SIGN_IN",
      ipAddress: "2001:db8::7",
    });
  });

  it("records no address when none is known", async () => {
    expect(await signInFrom({ "x-forwarded-for": "198.51.100.1" })).toEqual({
      type: "SIGN_IN",
      ipAddress: null,
    });
  });
});
