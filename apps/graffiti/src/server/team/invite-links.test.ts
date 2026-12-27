import { EstateMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { db } from "../../../db/client";
import { estateMemberInvites, users } from "../../../db/schema/index";
import { seedInvite } from "../../../db/seed/teams";
import { seedTestEmail, seedUser } from "../../../db/seed/users";
import { createTestDb } from "../../../db/testing/test-db";
import { POST as accept } from "../../../routes/api/invite/[token]/accept";
import { POST as decline } from "../../../routes/api/invite/[token]/decline";
import { POST as register } from "../../../routes/api/invite/[token]/register";
import { callAuth, cookieOf, sessionEmailOf } from "../auth/call-auth";
import { callRouteAs } from "../call-route-as";
import { runJobsInProcess } from "../jobs/run-jobs-in-process";
import { openPageAs } from "../open-page-as";
import { registerFromInvite } from "./register-from-invite";

const ROUTES = { accept, decline, register };
const PASSWORD = "Password123#";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
  runJobsInProcess({ hold: ["internal.seal-document"] });
});

afterAll(async () => {
  await testDb.dispose();
});

const answerInvite = async (
  action: keyof typeof ROUTES,
  token: string,
  origin = "http://localhost",
  values: { whatsappNumber?: string } = {},
) =>
  await callRouteAs(
    null,
    { pattern: `/api/invite/:token/${action}`, route: ROUTES[action] },
    `/api/invite/${token}/${action}`,
    {
      method: "POST",
      headers: {
        origin,
      },
      body:
        action === "register"
          ? JSON.stringify({
              name: "Invited",
              whatsappNumber: "+6500000001",
              password: PASSWORD,
              ...values,
            })
          : null,
    },
  );

const seedInviteTo = async (
  email: string,
  values: { status?: EstateMemberInviteStatus; expiresAt?: Date } = {},
) => {
  const { team } = await seedUser();

  return await seedInvite({ email, estateId: team.id, ...values });
};

const statusOf = async (token: string) =>
  (
    await db.query.estateMemberInvites.findFirst({
      where: eq(estateMemberInvites.token, token),
    })
  )?.status;

const findUser = async (email: string) =>
  await db.query.users.findFirst({
    where: eq(sql`lower(${users.email})`, email),
  });

describe("accepting or declining an invite", () => {
  it("needs only the token, and declining makes no account", async () => {
    const { user } = await seedUser();
    const email = seedTestEmail();
    const accepted = await seedInviteTo(user.email);
    const declined = await seedInviteTo(email);

    expect((await answerInvite("accept", accepted.token)).status).toBe(200);
    expect(await statusOf(accepted.token)).toBe(EstateMemberInviteStatus.ACCEPTED);

    expect((await answerInvite("decline", declined.token)).status).toBe(200);
    expect(await statusOf(declined.token)).toBe(EstateMemberInviteStatus.DECLINED);
    expect(await findUser(email)).toBeUndefined();
  });

  it.each(["accept", "decline"] as const)(
    "refuses to %s for an unknown token or another site, ten times at most",
    async (action) => {
      const { user } = await seedUser();
      const { token } = await seedInviteTo(user.email);

      const unknown = await answerInvite(action, "not-a-token");
      const crossSite = await answerInvite(action, token, "https://evil.example");

      expect(unknown.status).toBe(404);
      expect(unknown.headers.get("x-ratelimit-limit")).toBe("10");
      expect(crossSite.status).toBe(403);
      expect(await statusOf(token)).toBe(EstateMemberInviteStatus.PENDING);
    },
  );
});

describe("registering from an invite", () => {
  // The test database has one connection, so this also waits forever if the transaction asks for a second one.
  it("makes the invited address a member who can sign in", async () => {
    const email = seedTestEmail();
    const { token } = await seedInviteTo(email);

    // The route then signs them in, which needs the Better Auth that Void sets up.
    await registerFromInvite({
      token,
      name: "Invited",
      password: PASSWORD,
      whatsappNumber: "+6500000001",
    });

    expect(await statusOf(token)).toBe(EstateMemberInviteStatus.ACCEPTED);

    const signIn = await callAuth("/sign-in/email", {
      body: { email, password: PASSWORD },
    });

    expect(await sessionEmailOf(cookieOf(signIn))).toBe(email);
  });

  it.each([
    { name: "missing", whatsappNumber: undefined },
    { name: "wrong", whatsappNumber: "+65000" },
  ])("makes no account when the WhatsApp number is $name", async ({ whatsappNumber }) => {
    const email = seedTestEmail();
    const { token } = await seedInviteTo(email);

    const response = await answerInvite("register", token, "http://localhost", {
      whatsappNumber,
    });

    expect(await response.json()).toMatchObject({ code: "INVALID_BODY" });
    expect(await statusOf(token)).toBe(EstateMemberInviteStatus.PENDING);
    expect(await findUser(email)).toBeUndefined();
  });

  it("creates nothing for an unknown token", async () => {
    const before = await db.$count(users);

    expect((await answerInvite("register", "not-a-token")).status).toBe(404);
    expect(await db.$count(users)).toBe(before);
  });

  it.each([
    { name: "declined", values: { status: EstateMemberInviteStatus.DECLINED } },
    { name: "used", values: { status: EstateMemberInviteStatus.ACCEPTED } },
    { name: "expired", values: { expiresAt: new Date("2020-01-01") } },
  ])("refuses a $name invite", async ({ values }) => {
    const email = seedTestEmail();
    const { token } = await seedInviteTo(email, values);

    expect((await answerInvite("register", token)).status).toBe(404);
    expect(await findUser(email)).toBeUndefined();
  });

  it("sets no new password for someone who has an account", async () => {
    const { user } = await seedUser();
    const { token } = await seedInviteTo(user.email.toUpperCase());

    const response = await answerInvite("register", token);
    const signIn = await callAuth("/sign-in/email", {
      body: { email: user.email, password: PASSWORD },
    });

    expect(await response.json()).toMatchObject({ code: "ALREADY_EXISTS" });
    expect(signIn.status).toBe(401);
    expect(await sessionEmailOf(cookieOf(signIn))).toBeNull();
  });
});

const read = async (token: string) =>
  await (await openPageAs(null, `/team/invite/${token}`)).json();

describe("the invite page", () => {
  it("offers an account until the invite expires", async () => {
    const email = seedTestEmail();
    const pending = await seedInviteTo(email);
    const expired = await seedInviteTo(email, { expiresAt: new Date("2020-01-01") });
    expect(await read(pending.token)).toMatchObject({ state: "Pending", email });
    expect(await read(expired.token)).toEqual({ state: "InvalidLink" });
  });
});
