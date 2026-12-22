import fs from "node:fs";
import path from "node:path";

import { TeamMemberRole } from "@graffiti/db/enums";
import { db } from "@graffiti/db/node";
import { teams, users } from "@graffiti/db/schema";
import { seedTeam, seedTeamMember } from "@graffiti/db/seed/teams";
import { seedUser } from "@graffiti/db/seed/users";
import { assertFound } from "@graffiti/db/seed/utils";
import type { APIRequestContext } from "@playwright/test";
import { eq } from "drizzle-orm";
import { expect, test } from "../fixtures/test";

import { newAnonymousApi } from "../fixtures/api-contexts";
import { apiSignInAs } from "../fixtures/api-seeds";
import { apiSignin, WEBAPP_ORIGIN_HEADERS } from "../fixtures/authentication";
import { callFate } from "../fixtures/fate";
import { readJson } from "../fixtures/json";

test.describe.configure({ mode: "parallel" });

const AVATAR_PATH = path.join(__dirname, "../../../assets/logo.png");

const postAvatar = async (
  api: APIRequestContext,
  fields: Record<string, string> = {},
  withFile = true,
) =>
  await api.post("/api/account/avatar", {
    headers: WEBAPP_ORIGIN_HEADERS,
    multipart: {
      ...fields,
      ...(withFile && {
        file: {
          name: "avatar.png",
          mimeType: "image/png",
          buffer: fs.readFileSync(AVATAR_PATH),
        },
      }),
    },
  });

const findUser = async (id: number) =>
  assertFound(
    await db.query.users.findFirst({
      where: eq(users.id, id),
    }),
    "user",
  );

test("[USER] security activity pages the viewer sign-ins", async ({ page }) => {
  const { user } = await seedUser();

  await apiSignInAs(user);
  await apiSignin({ page, email: user.email, redirectPath: "/settings/security/activity" });

  await expect(page.getByRole("cell", { name: "Signed In" }).first()).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(3);

  await page.goto("/settings/security/activity?perPage=1");

  await expect(page.getByRole("row")).toHaveCount(2);
});

test("[USER] a viewer reads only their own security activity and sign-in methods", async ({
  page,
}) => {
  const { user } = await seedUser();
  const { user: other } = await seedUser();

  await apiSignInAs(other);
  await apiSignInAs(other);
  await apiSignin({ page, email: user.email, redirectPath: null });

  const logs = await callFate(page, {
    kind: "query",
    name: "securityAuditLogs",
    args: {
      page: 1,
      perPage: 10,
    },
    select: ["count", "logs.type"],
  });

  expect(logs).toMatchObject({
    ok: true,
    data: {
      count: 1,
    },
  });

  const viewer = await callFate(page, {
    kind: "query",
    name: "viewer",
    select: ["id", "authMethods"],
  });

  expect(viewer).toMatchObject({
    ok: true,
    data: {
      id: user.id,
      authMethods: ["PASSWORD"],
    },
  });
});

test("[USER] a signed-out caller cannot read or change a profile", async () => {
  const api = await newAnonymousApi();

  const viewer = await callFate(api, {
    kind: "query",
    name: "viewer",
    select: ["id"],
  });

  expect(viewer).toMatchObject({
    ok: false,
    error: {
      code: "UNAUTHORIZED",
    },
  });

  const update = await callFate(api, {
    kind: "mutation",
    name: "viewer.updateProfile",
    input: {
      name: "Taken Over",
      signature: "",
    },
    select: ["id"],
  });

  expect(update).toMatchObject({
    ok: false,
    error: {
      code: "UNAUTHORIZED",
    },
  });

  expect((await postAvatar(api)).status()).toBe(401);
  expect((await api.post("/api/account/passkey-step-up", { data: {} })).status()).toBe(401);
});

test("[USER] uploads and removes an avatar", async ({ page }) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/settings/profile" });

  const uploaded = page.waitForResponse((response) =>
    response.url().endsWith("/api/account/avatar"),
  );

  await page.locator('input[type="file"]').setInputFiles(AVATAR_PATH);

  expect((await uploaded).ok()).toBe(true);
  await expect(page.getByRole("button", { name: "Remove", exact: true })).toBeVisible({
    timeout: 20_000,
  });

  expect((await findUser(user.id)).avatarImageId).not.toBeNull();

  const removed = await postAvatar(page.context().request, {}, false);

  expect(removed.ok()).toBe(true);
  expect(await readJson(removed)).toEqual({
    avatarImageId: null,
  });
  expect((await findUser(user.id)).avatarImageId).toBeNull();
});

test("[USER] a malformed avatar upload is refused and keeps the avatar", async () => {
  const { user } = await seedUser();
  const api = await apiSignInAs(user);

  expect((await postAvatar(api)).ok()).toBe(true);

  const before = (await findUser(user.id)).avatarImageId;

  expect(before).not.toBeNull();

  const truncated = await api.post("/api/account/avatar", {
    headers: {
      ...WEBAPP_ORIGIN_HEADERS,
      "content-type": "multipart/form-data; boundary=cut-off",
    },
    data: '--cut-off\r\nContent-Disposition: form-data; name="file"; filename="avatar.png"\r\n\r\nnot-finished',
  });

  expect(truncated.status()).toBe(400);
  expect(await readJson(truncated)).toMatchObject({
    code: "INVALID_BODY",
  });
  expect((await findUser(user.id)).avatarImageId).toBe(before);
});

test("[USER] cannot set the avatar of a team they do not manage", async () => {
  const { team } = await seedTeam();
  const member = await seedTeamMember({
    teamId: team.id,
    role: TeamMemberRole.MEMBER,
  });
  const { user: outsider } = await seedUser();

  for (const user of [member, outsider]) {
    const response = await postAvatar(await apiSignInAs(user), {
      teamId: String(team.id),
    });

    expect(response.status()).toBe(404);
    expect(await readJson(response)).toMatchObject({
      code: "TEAM_NOT_FOUND",
    });
  }

  const unchanged = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, team.id),
    }),
    "team",
  );

  expect(unchanged.avatarImageId).toBeNull();
});

test("[USER] passkey step-up refuses a passkey the viewer does not own", async () => {
  const { user } = await seedUser();
  const api = await apiSignInAs(user);

  const options = await api.post("/api/account/passkey-step-up", {
    data: {},
  });

  expect(options.ok()).toBe(true);
  expect(await readJson(options)).toMatchObject({
    tokenReference: expect.any(String),
    options: {
      challenge: expect.any(String),
    },
  });

  const foreign = await api.post("/api/account/passkey-step-up", {
    data: {
      preferredPasskeyId: 999_999_999,
    },
  });

  expect(foreign.status()).toBe(404);
  expect(await readJson(foreign)).toMatchObject({
    code: "NOT_FOUND",
  });
});

test("[USER] a disabled user cannot use the account routes", async () => {
  const { user } = await seedUser();
  const api = await apiSignInAs(user);

  await db
    .update(users)
    .set({
      banned: true,
    })
    .where(eq(users.id, user.id));

  const response = await postAvatar(api);

  expect(response.status()).toBe(403);
  expect(await readJson(response)).toMatchObject({
    code: "ACCOUNT_DISABLED",
  });
  expect((await findUser(user.id)).avatarImageId).toBeNull();
});
