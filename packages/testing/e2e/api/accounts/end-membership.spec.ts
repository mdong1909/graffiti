import { db } from "@db/client";
import { envelopes, recipients, teamMembers, teams, users } from "@db/schema/index";
import { seedBlankDocument, seedCompletedDocument, seedPendingDocument } from "@db/seed/documents";
import { seedInvite, seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import type { APIRequestContext } from "@playwright/test";
import { eq } from "drizzle-orm";

import { newAdminApi, newAnonymousApi } from "../../fixtures/api-contexts";
import { apiSignInAs } from "../../fixtures/api-seeds";
import { authHeaders } from "../../fixtures/authentication";
import { callFate } from "../../fixtures/fate";
import { readJson } from "../../fixtures/json";
import { signInWithOidc } from "../../fixtures/oidc";
import { appErrorCodeOf } from "../../fixtures/teams";
import { expect, test } from "../../fixtures/test";

test.describe.configure({ mode: "parallel" });

test("[END_MEMBERSHIP]: keeps the person's name on finished work and hands open work to the owner", async () => {
  const { user: owner, team } = await seedUser();
  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });
  const signer = "signer@test.graffiti.test";

  const completed = await seedCompletedDocument(member, team.id, [signer]);
  const pending = await seedPendingDocument(member, team.id, [signer]);
  const draft = await seedBlankDocument(member, team.id);

  const memberApi = await apiSignInAs(member);
  const { id: memberId } = await getMember(member.id);

  const result = await callFate(await apiSignInAs(owner), {
    kind: "mutation",
    name: "team.deleteMembers",
    input: {
      teamId: team.id,
      memberIds: [memberId],
    },
    select: ["id"],
  });

  expect(result.ok).toBe(true);
  expect((await getMember(member.id)).endedAt).toBeInstanceOf(Date);
  expect(await findUser(member.id)).toMatchObject({
    name: member.name,
    email: member.email,
    banned: true,
  });

  expect(await getSender(completed.id)).toBe(member.id);
  expect(await getSender(pending.id)).toBe(owner.id);
  expect(await getSender(draft.id)).toBe(owner.id);

  // The signer's own link to the finished document still leads to it.
  const signedLink = await (
    await newAnonymousApi()
  ).get(`/sign/${await getRecipientToken(completed.id)}`);

  expect(signedLink.status()).toBe(200);
  expect(new URL(signedLink.url()).pathname).toMatch(/\/complete$/);

  // The session they had open stops working too.
  expect(await readJson(await memberApi.get("/api/auth/get-session"))).toBeNull();
});

test("[END_MEMBERSHIP]: someone switched off cannot get back in with a password, a provider or a new invite", async () => {
  const { team } = await seedUser();
  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });
  const admin = await newAdminApi();

  expect((await setDisabled(admin, member.id, true)).ok).toBe(true);

  const api = await newAnonymousApi();

  expect(await readJson(await signInWithPassword(api, member.email))).toMatchObject({
    code: "BANNED_USER",
  });

  const invite = await seedInvite({
    email: member.email,
    teamId: team.id,
  });

  expect((await signInWithOidc(api, { email: member.email })).error).toBe("BANNED_USER");
  expect((await api.post(`/api/invite/${invite.token}/accept`)).status()).toBe(403);
  expect(await readJson(await api.get("/api/auth/get-session"))).toBeNull();
  expect((await getMember(member.id)).endedAt).toBeInstanceOf(Date);
});

test("[END_MEMBERSHIP]: an admin can switch the account on again with the role it had", async () => {
  const { team } = await seedUser();
  const member = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MANAGER });
  const admin = await newAdminApi();

  await setDisabled(admin, member.id, true);

  expect((await setDisabled(admin, member.id, false)).ok).toBe(true);
  expect(await getMember(member.id)).toMatchObject({
    role: TeamMemberRole.MANAGER,
    endedAt: null,
  });
  expect((await signInWithPassword(await newAnonymousApi(), member.email)).ok()).toBe(true);
});

test("[END_MEMBERSHIP]: the owner cannot be removed, switched off or deleted by anyone", async () => {
  const { user: owner, team } = await seedUser({ isAdmin: true });
  const { id: memberId } = await getMember(owner.id);
  const admin = await newAdminApi();
  const ownerApi = await apiSignInAs(owner);

  expect(appErrorCodeOf(await setDisabled(admin, owner.id, true))).toBe(
    AppErrorCode.INVALID_REQUEST,
  );
  expect(
    appErrorCodeOf(
      await callFate(admin, {
        kind: "mutation",
        name: "adminTeamMember.delete",
        input: {
          teamId: team.id,
          memberId,
        },
        select: ["id"],
      }),
    ),
  ).toBe(AppErrorCode.INVALID_REQUEST);

  for (const { name, input } of [
    {
      name: "viewer.delete",
      input: {},
    },
    {
      name: "adminUser.delete",
      input: {
        id: owner.id,
      },
    },
    {
      name: "team.delete",
      input: {
        teamId: team.id,
      },
    },
    {
      name: "adminTeam.delete",
      input: {
        teamId: team.id,
        teamName: team.name,
      },
    },
    {
      name: "team.leave",
      input: {
        teamId: team.id,
      },
    },
  ]) {
    const result = await callFate(ownerApi, {
      kind: "mutation",
      name,
      input,
      select: ["id"],
    });

    expect(result.ok, name).toBe(false);
  }

  for (const [path, data] of [
    ["/api/auth/delete-user", {}],
    ["/api/auth/admin/remove-user", { userId: String(owner.id) }],
    ["/api/auth/admin/ban-user", { userId: String(owner.id) }],
  ] as const) {
    const response = await ownerApi.post(path, {
      headers: authHeaders(),
      data,
    });

    expect(response.status(), path).toBe(404);
  }

  expect(await findUser(owner.id)).toMatchObject({
    banned: false,
  });
  expect((await getMember(owner.id)).endedAt).toBeNull();
  expect(
    await db.query.teams.findFirst({
      where: eq(teams.id, team.id),
    }),
  ).toBeDefined();
});

test("[END_MEMBERSHIP]: the database refuses to delete the owner, so the estate cannot go with a person", async () => {
  const { user: owner, team } = await seedUser();

  await expect(db.delete(users).where(eq(users.id, owner.id))).rejects.toThrow();
  expect(
    await db.query.teams.findFirst({
      where: eq(teams.id, team.id),
    }),
  ).toBeDefined();
});

test("[END_MEMBERSHIP]: a manager cannot switch off someone who runs the admin panel, or themselves", async () => {
  const { team } = await seedUser();
  const manager = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MANAGER });
  const siteAdmin = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.MEMBER });

  await db
    .update(users)
    .set({
      role: "admin",
    })
    .where(eq(users.id, siteAdmin.id));

  const api = await apiSignInAs(manager);

  for (const target of [siteAdmin, manager]) {
    const { id: memberId } = await getMember(target.id);

    const result = await callFate(api, {
      kind: "mutation",
      name: "team.deleteMembers",
      input: {
        teamId: team.id,
        memberIds: [memberId],
      },
      select: ["id"],
    });

    expect(appErrorCodeOf(result)).toBe(AppErrorCode.UNAUTHORIZED);
    expect((await getMember(target.id)).endedAt).toBeNull();
  }
});

const setDisabled = async (api: APIRequestContext, userId: number, isDisabled: boolean) =>
  await callFate(api, {
    kind: "mutation",
    name: isDisabled ? "adminUser.disable" : "adminUser.enable",
    input: {
      id: userId,
    },
    select: ["id"],
  });

const signInWithPassword = async (api: APIRequestContext, email: string) =>
  await api.post("/api/auth/sign-in/email", {
    headers: authHeaders(),
    data: {
      email,
      password: "password",
    },
  });

const findUser = async (userId: number) =>
  await db.query.users.findFirst({
    where: eq(users.id, userId),
  });

const getMember = async (userId: number) =>
  assertFound(
    await db.query.teamMembers.findFirst({
      where: eq(teamMembers.userId, userId),
    }),
    "team member",
  );

const getRecipientToken = async (envelopeId: string) => {
  const recipient = assertFound(
    await db.query.recipients.findFirst({
      where: eq(recipients.envelopeId, envelopeId),
    }),
    "recipient",
  );

  return recipient.token;
};

const getSender = async (envelopeId: string) => {
  const envelope = await db.query.envelopes.findFirst({
    where: eq(envelopes.id, envelopeId),
  });

  return envelope?.userId;
};
