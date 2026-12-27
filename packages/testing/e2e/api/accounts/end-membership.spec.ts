import { db } from "@db/client";
import { estateMembers } from "@db/schema/index";
import { seedInvite, seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { EstateMemberRole } from "@graffiti/shared/records/enums.ts";
import type { APIRequestContext } from "@playwright/test";
import { eq } from "drizzle-orm";

import { newAdminApi, newAnonymousApi } from "../../fixtures/api-contexts";
import { apiSignInAs } from "../../fixtures/api-seeds";
import { authHeaders } from "../../fixtures/authentication";
import { callFate } from "../../fixtures/fate";
import { readJson } from "../../fixtures/json";
import { signInWithOidc } from "../../fixtures/oidc";
import { expect, test } from "../../fixtures/test";

test.describe.configure({ mode: "parallel" });

test("[END_MEMBERSHIP]: someone switched off cannot get back in with a password, a provider or a new invite", async () => {
  const { team } = await seedUser();
  const member = await seedTeamMember({ estateId: team.id, role: EstateMemberRole.COUNCIL });
  const openSession = await apiSignInAs(member);
  const admin = await newAdminApi();

  expect((await setDisabled(admin, member.id, true)).ok).toBe(true);
  expect(await readJson(await openSession.get("/api/auth/get-session"))).toBeNull();

  const api = await newAnonymousApi();

  expect(await readJson(await signInWithPassword(api, member.email))).toMatchObject({
    code: "BANNED_USER",
  });

  const invite = await seedInvite({
    email: member.email,
    estateId: team.id,
  });

  expect((await signInWithOidc(api, { email: member.email })).error).toBe("BANNED_USER");
  expect((await api.post(`/api/invite/${invite.token}/accept`)).status()).toBe(403);
  expect(await readJson(await api.get("/api/auth/get-session"))).toBeNull();
  expect((await getMember(member.id)).endedAt).toBeInstanceOf(Date);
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

const getMember = async (userId: number) =>
  assertFound(
    await db.query.estateMembers.findFirst({
      where: eq(estateMembers.userId, userId),
    }),
    "team member",
  );
