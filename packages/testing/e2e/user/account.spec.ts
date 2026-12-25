import path from "node:path";

import { db } from "@db/client";
import { users } from "@db/schema/index";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { eq } from "drizzle-orm";

import { apiSignin, WEBAPP_ORIGIN_HEADERS } from "../fixtures/authentication";
import { readJson } from "../fixtures/json";
import { expect, test } from "../fixtures/test";

const AVATAR_PATH = path.join(import.meta.dirname, "../../../assets/logo.png");

const findUser = async (id: number) =>
  assertFound(
    await db.query.users.findFirst({
      where: eq(users.id, id),
    }),
    "user",
  );

test("[USER] uploads and removes an avatar", async ({ page }) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/settings" });

  const uploaded = page.waitForResponse((response) =>
    response.url().endsWith("/api/account/avatar"),
  );

  await page.locator('input[type="file"]').setInputFiles(AVATAR_PATH);

  expect((await uploaded).ok()).toBe(true);
  await expect(page.getByRole("button", { name: "Remove", exact: true })).toBeVisible({
    timeout: 20_000,
  });

  expect((await findUser(user.id)).avatarImageId).not.toBeNull();

  const removed = await page.context().request.post("/api/account/avatar", {
    headers: WEBAPP_ORIGIN_HEADERS,
    multipart: {},
  });

  expect(removed.ok()).toBe(true);
  expect(await readJson(removed)).toEqual({
    avatarImageId: null,
  });
  expect((await findUser(user.id)).avatarImageId).toBeNull();
});
