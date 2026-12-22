import { db } from "@db/client";
import { userSecurityAuditLogs } from "@db/schema/index";
import { seedUser } from "@db/seed/users";
import { asc, eq } from "drizzle-orm";

import { newAnonymousApi } from "../../fixtures/api-contexts";
import { authHeaders } from "../../fixtures/authentication";
import { expect, test } from "../../fixtures/test";

const FORGED_ADDRESS = "198.51.100.1";

test("[CLIENT_ADDRESS]: a forged x-forwarded-for reaches neither the session nor the security history", async () => {
  const { user } = await seedUser();
  const api = await newAnonymousApi();
  const headers = {
    ...authHeaders(),
    "x-forwarded-for": FORGED_ADDRESS,
    "x-real-ip": FORGED_ADDRESS,
  };
  const signIn = async (password: string) =>
    await api.post("/api/auth/sign-in/email", {
      headers,
      data: {
        email: user.email,
        password,
      },
    });

  expect((await signIn("not the password")).ok()).toBe(false);
  expect((await signIn("password")).ok()).toBe(true);

  const session = await db.query.sessions.findFirst({
    where: (table, { eq: equals }) => equals(table.userId, user.id),
    columns: {
      ipAddress: true,
    },
  });

  expect(session).toBeDefined();
  expect(session?.ipAddress).not.toBe(FORGED_ADDRESS);

  expect((await api.post("/api/auth/sign-out", { headers })).ok()).toBe(true);

  const events = await db.query.userSecurityAuditLogs.findMany({
    where: eq(userSecurityAuditLogs.userId, user.id),
    orderBy: asc(userSecurityAuditLogs.id),
    columns: {
      type: true,
      ipAddress: true,
    },
  });

  expect(events.map(({ type }) => type)).toEqual(["SIGN_IN_FAIL", "SIGN_IN", "SIGN_OUT"]);
  expect(events.map(({ ipAddress }) => ipAddress)).not.toContain(FORGED_ADDRESS);
});
