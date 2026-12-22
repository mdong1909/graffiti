import { db } from "@db/client";
import { teamMemberInvites, teamMembers, users } from "@db/schema/index";
import { seedInvite } from "@db/seed/teams";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { TeamMemberInviteStatus, TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import type { APIRequestContext } from "@playwright/test";
import { eq, sql } from "drizzle-orm";

import { newAdminApi, newAnonymousApi } from "../../fixtures/api-contexts";
import { authHeaders } from "../../fixtures/authentication";
import { callFate } from "../../fixtures/fate";
import { readJson } from "../../fixtures/json";
import { signInWithOidc } from "../../fixtures/oidc";
import { expect, test } from "../../fixtures/test";

test.describe.configure({ mode: "parallel" });

const PASSWORD = "Password123#";
const INVITE_REQUIRED = {
  path: "/signin",
  error: "INVITE_REQUIRED",
};

const anHourAgo = () => new Date(Date.now() - 60 * 60 * 1000);

// The invites that must not let anyone in, each made for the given email.
const UNUSABLE_INVITES = [
  {
    name: "a declined invite",
    values: {
      status: TeamMemberInviteStatus.DECLINED,
    },
  },
  {
    name: "a used invite",
    values: {
      status: TeamMemberInviteStatus.ACCEPTED,
    },
  },
  {
    name: "an expired invite",
    values: {
      expiresAt: anHourAgo(),
    },
  },
];

test.describe("[INVITE_ONLY]: registering with a password", () => {
  test("the account gets the invited email, the invite's role and a session", async () => {
    const { team } = await seedUser();
    const email = seedTestEmail();
    const invite = await seedInvite({
      email: email.toUpperCase(),
      teamId: team.id,
      role: TeamMemberRole.MANAGER,
    });

    const api = await newAnonymousApi();
    const response = await register(api, invite.token, { email: seedTestEmail() });

    expect(response.status()).toBe(200);

    const user = assertFound(await findUser(email), "user");

    expect(user).toMatchObject({
      name: "Invited Person",
      email,
      emailVerified: true,
      role: "user",
      teamMembers: [
        {
          teamId: team.id,
          role: TeamMemberRole.MANAGER,
          endedAt: null,
        },
      ],
    });
    expect(await getSessionEmail(api)).toBe(email);
    expect(await getInviteStatus(invite.id)).toBe(TeamMemberInviteStatus.ACCEPTED);
  });

  test("an unknown token creates nothing", async () => {
    const email = seedTestEmail();
    const response = await register(await newAnonymousApi(), "not-a-token", { email });

    expect(response.status()).toBe(404);
    expect(await findUser(email)).toBeUndefined();
  });

  for (const { name, values } of UNUSABLE_INVITES) {
    test(`${name} is refused`, async () => {
      const { team } = await seedUser();
      const email = seedTestEmail();
      const invite = await seedInvite({
        email,
        teamId: team.id,
        ...values,
      });

      const response = await register(await newAnonymousApi(), invite.token);

      expect(response.status()).toBe(404);
      expect(await findUser(email)).toBeUndefined();
    });
  }

  test("two people using one invite at once make one account", async () => {
    const { team } = await seedUser();
    const email = seedTestEmail();
    const invite = await seedInvite({
      email,
      teamId: team.id,
    });

    const apis = await Promise.all([newAnonymousApi(), newAnonymousApi()]);
    const responses = await Promise.all(
      apis.map(
        async (api, index) => await register(api, invite.token, { name: `Person ${index}` }),
      ),
    );

    expect(responses.map((response) => response.status()).sort((a, b) => a - b)).toEqual([
      200, 404,
    ]);

    const accounts = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(sql`lower(${users.email})`, email));

    expect(accounts).toHaveLength(1);
    expect(await db.$count(teamMembers, eq(teamMembers.userId, accounts[0].id))).toBe(1);
  });

  test("an invite for someone who has an account cannot set a new password for it", async () => {
    const { user } = await seedUser();
    const { team } = await seedUser();
    const invite = await seedInvite({
      email: user.email.toUpperCase(),
      teamId: team.id,
    });

    const api = await newAnonymousApi();
    const response = await register(api, invite.token);

    expect(await readJson(response)).toMatchObject({
      code: AppErrorCode.ALREADY_EXISTS,
    });
    expect(await getSessionEmail(api)).toBeNull();
    expect((await signInWithPassword(api, user.email, PASSWORD)).status()).toBe(401);
  });
});

test.describe("[INVITE_ONLY]: other ways to make an account", () => {
  test("the sign-up endpoint is closed, even to someone with an invite", async () => {
    const { team } = await seedUser();
    const email = seedTestEmail();

    await seedInvite({
      email,
      teamId: team.id,
    });

    const api = await newAnonymousApi();
    const response = await api.post("/api/auth/sign-up/email", {
      headers: authHeaders(),
      data: {
        name: "Uninvited",
        email,
        password: PASSWORD,
      },
    });

    expect(response.ok()).toBe(false);
    expect(await findUser(email)).toBeUndefined();
  });

  test("an admin cannot create an account or a team", async () => {
    const admin = await newAdminApi();
    const email = seedTestEmail();

    const created = await admin.post("/api/auth/admin/create-user", {
      headers: authHeaders(),
      data: {
        name: "Uninvited",
        email,
        password: PASSWORD,
      },
    });

    expect(created.status()).toBe(404);

    for (const { name, input } of [
      {
        name: "adminUser.create",
        input: {
          name: "Uninvited",
          email,
        },
      },
      {
        name: "team.create",
        input: {
          teamName: "Second estate",
          teamUrl: "second-estate",
        },
      },
      {
        name: "adminTeam.create",
        input: {
          ownerUserId: 1,
          data: {
            name: "Second estate",
          },
        },
      },
    ]) {
      const result = await callFate(admin, {
        kind: "mutation",
        name,
        input,
        select: ["id"],
      });

      expect(result.ok, name).toBe(false);
    }

    expect(await findUser(email)).toBeUndefined();
  });
});

test.describe("[INVITE_ONLY]: signing in through an identity provider", () => {
  test("someone nobody invited is refused and gets no account", async () => {
    const api = await newAnonymousApi();
    const email = seedTestEmail();

    expect(await signInWithOidc(api, { email })).toEqual(INVITE_REQUIRED);
    expect(await findUser(email)).toBeUndefined();
    expect(await getSessionEmail(api)).toBeNull();
  });

  for (const { name, values } of UNUSABLE_INVITES) {
    test(`${name} is refused`, async () => {
      const { team } = await seedUser();
      const email = seedTestEmail();

      await seedInvite({
        email,
        teamId: team.id,
        ...values,
      });

      expect(await signInWithOidc(await newAnonymousApi(), { email })).toEqual(INVITE_REQUIRED);
      expect(await findUser(email)).toBeUndefined();
    });
  }

  test("a different email from the invited one is refused", async () => {
    const { team } = await seedUser();
    const invitedEmail = seedTestEmail();

    await seedInvite({
      email: invitedEmail,
      teamId: team.id,
    });

    // A tag makes it another address, though many providers deliver both to one inbox.
    const email = invitedEmail.replace("@", "+other@");

    expect(await signInWithOidc(await newAnonymousApi(), { email })).toEqual(INVITE_REQUIRED);
    expect(await findUser(email)).toBeUndefined();
  });

  test("an email the provider has not verified is refused, and the invite stays usable", async () => {
    const { team } = await seedUser();
    const email = seedTestEmail();
    const invite = await seedInvite({
      email,
      teamId: team.id,
    });

    const landing = await signInWithOidc(await newAnonymousApi(), {
      email,
      isEmailVerified: false,
    });

    expect(landing).toEqual({
      path: "/signin",
      error: "SIGNUP_UNVERIFIED_EMAIL",
    });
    expect(await findUser(email)).toBeUndefined();
    expect(await getInviteStatus(invite.id)).toBe(TeamMemberInviteStatus.PENDING);
  });

  test("the invited email joins with the invite's role, whatever its letter case", async () => {
    const { team } = await seedUser();
    const email = seedTestEmail();
    const invite = await seedInvite({
      email: `${email[0].toUpperCase()}${email.slice(1)}`,
      teamId: team.id,
      role: TeamMemberRole.MANAGER,
    });

    const api = await newAnonymousApi();

    expect(await signInWithOidc(api, { email: email.toUpperCase() })).toEqual({
      path: "/",
      error: null,
    });
    expect(await findUser(email)).toMatchObject({
      email,
      teamMembers: [
        {
          teamId: team.id,
          role: TeamMemberRole.MANAGER,
        },
      ],
    });
    expect(await getSessionEmail(api)).toBe(email);
    expect(await getInviteStatus(invite.id)).toBe(TeamMemberInviteStatus.ACCEPTED);
  });

  test("the invite's password form and a provider used at once make one member", async () => {
    const { team } = await seedUser();
    const email = seedTestEmail();
    const invite = await seedInvite({
      email,
      teamId: team.id,
    });

    await Promise.all([
      register(await newAnonymousApi(), invite.token),
      signInWithOidc(await newAnonymousApi(), { email }),
    ]);

    const accounts = await db.query.users.findMany({
      where: eq(sql`lower(${users.email})`, email),
      with: {
        teamMembers: true,
      },
    });

    expect(accounts).toHaveLength(1);
    expect(accounts[0].teamMembers).toHaveLength(1);
  });
});

const register = async (
  api: APIRequestContext,
  token: string,
  values: { name?: string; email?: string } = {},
) =>
  await api.post(`/api/invite/${token}/register`, {
    data: {
      name: "Invited Person",
      password: PASSWORD,
      ...values,
    },
  });

const signInWithPassword = async (api: APIRequestContext, email: string, password: string) =>
  await api.post("/api/auth/sign-in/email", {
    headers: authHeaders(),
    data: {
      email,
      password,
    },
  });

const getSessionEmail = async (api: APIRequestContext) => {
  const session = await readJson<{ user: { email: string } } | null>(
    await api.get("/api/auth/get-session"),
  );

  return session?.user.email ?? null;
};

const findUser = async (email: string) =>
  await db.query.users.findFirst({
    where: eq(sql`lower(${users.email})`, email.toLowerCase()),
    with: {
      teamMembers: true,
    },
  });

const getInviteStatus = async (inviteId: string) => {
  const invite = await db.query.teamMemberInvites.findFirst({
    where: eq(teamMemberInvites.id, inviteId),
  });

  return invite?.status;
};
