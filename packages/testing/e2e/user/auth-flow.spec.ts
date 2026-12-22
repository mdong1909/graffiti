import { db } from "@graffiti/db/node";
import { teamMembers, teams, users } from "@graffiti/db/schema";
import { seedTestEmail, seedUser } from "@graffiti/db/seed/users";
import { AppError, AppErrorCode } from "@graffiti/lib/errors/app-error";
import { eq } from "drizzle-orm";

import { checkSessionValid } from "../fixtures/authentication";
import { getDevInboxLink } from "../fixtures/dev-inbox";
import { signSignaturePad } from "../fixtures/signature";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("[USER] can sign up with email and password", async ({ page }: { page: Page }) => {
  const username = "Test User";
  const email = seedTestEmail();
  const password = "Password123#";

  await page.goto("/signup");
  await page.getByLabel("Name").fill(username);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);

  await signSignaturePad(page);

  await page.getByRole("button", { name: "Create account", exact: true }).click();

  await page.waitForURL("/unverified-account");

  const verificationLink = await getDevInboxLink({
    to: email,
    subject: "Please confirm your email",
    pathIncludes: "/verify-email",
  });

  const [team] = await db
    .select({ url: teams.url })
    .from(teams)
    .innerJoin(teamMembers, eq(teamMembers.teamId, teams.id))
    .innerJoin(users, eq(users.id, teamMembers.userId))
    .where(eq(users.email, email))
    .limit(1);

  if (!team) {
    throw new AppError(AppErrorCode.NOT_FOUND, { message: "Team not found" });
  }

  // Better Auth verifies the email and signs the new user in.
  await page.goto(verificationLink);

  expect(await checkSessionValid(page)).toBe(true);

  // The home page sends someone with one team to it.
  await page.goto("/");

  await page.waitForURL(`/t/${team.url}/documents`);
  await expect(page).toHaveURL(`/t/${team.url}/documents`);
});

test("[USER] can sign in using email and password", async ({ page }: { page: Page }) => {
  const { user, team } = await seedUser();

  await page.goto("/signin");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign In" }).click();

  await page.waitForURL(`/t/${team.url}/documents`);
  await expect(page).toHaveURL(`/t/${team.url}/documents`);
});

test("[USER] cannot sign in with a wrong password", async ({ page }: { page: Page }) => {
  const { user } = await seedUser();

  await page.goto("/signin");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill("not-the-password");
  await page.getByRole("button", { name: "Sign In" }).click();

  await expect(page.getByText("The email or password provided is incorrect")).toBeVisible();
  await expect(page).toHaveURL("/signin");
  expect(await checkSessionValid(page)).toBe(false);
});
