import { db } from "@db/client";
import { teamEmails, teamMemberInvites } from "@db/schema/index";
import { seedInvite, seedTeam, seedTeamEmailVerification } from "@db/seed/teams";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { nanoid } from "@graffiti/shared/id.ts";
import { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { getAppUrl } from "../../fixtures/app-url";
import { WEBAPP_ORIGIN_HEADERS } from "../../fixtures/authentication";
import { expect, test } from "../../fixtures/test";

test.describe.configure({ mode: "parallel" });

test("[TEAM_TOKEN_ROUTES]: the team email verify route needs a real token and accepts it once", async ({
  request,
}) => {
  const { team } = await seedTeam();
  const verification = await seedTeamEmailVerification({
    email: `verify-${team.id}@example.com`,
    teamId: team.id,
  });

  const verify = async (token: unknown) =>
    await request.post(`${getAppUrl()}/api/team-email/verify`, {
      headers: {
        ...WEBAPP_ORIGIN_HEADERS,
        "content-type": "application/json",
      },
      data: JSON.stringify({ token }),
    });

  const malformed = await verify(42);

  expect(malformed.status()).toBe(400);

  const wrongToken = await verify(`${verification.token}-forged`);

  expect(await wrongToken.json()).toMatchObject({
    code: AppErrorCode.NOT_FOUND,
  });

  expect((await verify(verification.token)).ok()).toBe(true);

  const replay = await verify(verification.token);

  expect(await replay.json()).toMatchObject({
    code: AppErrorCode.INVALID_REQUEST,
  });

  const teamEmail = await db.query.teamEmails.findFirst({
    where: eq(teamEmails.teamId, team.id),
  });

  expect(teamEmail?.email).toBe(verification.email);
});

const seedTeamInvite = async (email: string) => {
  const { team } = await seedTeam();
  const { token } = await seedInvite({ email, teamId: team.id });

  return {
    token,
    findStatus: async () =>
      (
        await db.query.teamMemberInvites.findFirst({
          where: eq(teamMemberInvites.token, token),
        })
      )?.status,
  };
};

test("[TEAM_TOKEN_ROUTES]: an invite is accepted or declined by its token", async ({ request }) => {
  const { user } = await seedUser();
  const accepted = await seedTeamInvite(user.email);
  const declined = await seedTeamInvite(seedTestEmail());

  const accept = await request.post(`${getAppUrl()}/api/invite/${accepted.token}/accept`, {
    headers: WEBAPP_ORIGIN_HEADERS,
  });
  const decline = await request.post(`${getAppUrl()}/api/invite/${declined.token}/decline`, {
    headers: WEBAPP_ORIGIN_HEADERS,
  });

  expect(accept.ok()).toBe(true);
  expect(await accepted.findStatus()).toBe(TeamMemberInviteStatus.ACCEPTED);

  expect(decline.ok()).toBe(true);
  expect(await declined.findStatus()).toBe(TeamMemberInviteStatus.DECLINED);
});

test("[TEAM_TOKEN_ROUTES]: the invite token routes refuse an unknown token and a cross-site post", async ({
  request,
}) => {
  const unknown = await request.post(`${getAppUrl()}/api/invite/${nanoid(32)}/accept`, {
    headers: WEBAPP_ORIGIN_HEADERS,
  });

  expect(unknown.ok()).toBe(false);
  expect(unknown.status()).toBeLessThan(500);

  const crossSite = await request.post(`${getAppUrl()}/api/invite/${nanoid(32)}/decline`, {
    headers: {
      Origin: "https://evil.example",
    },
  });

  expect(crossSite.status()).toBe(403);
});

// The dev server bypasses the limits, so only check that each route answers with its own limit.
test("[TEAM_TOKEN_ROUTES]: rate limits the invite token routes tightly", async ({ request }) => {
  const accept = await request.post(`${getAppUrl()}/api/invite/${nanoid(32)}/accept`, {
    headers: WEBAPP_ORIGIN_HEADERS,
  });

  expect(accept.headers()["x-ratelimit-limit"]).toBe("10");

  const decline = await request.post(`${getAppUrl()}/api/invite/${nanoid(32)}/decline`, {
    headers: WEBAPP_ORIGIN_HEADERS,
  });

  expect(decline.headers()["x-ratelimit-limit"]).toBe("10");
});
