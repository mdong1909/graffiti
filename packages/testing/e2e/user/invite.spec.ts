import { db } from "@db/client";
import { teamMemberInvites, users } from "@db/schema/index";
import { seedInvite } from "@db/seed/teams";
import { seedTestEmail, seedUser } from "@db/seed/users";
import { TeamMemberInviteStatus } from "@graffiti/shared/records/enums.ts";
import { eq } from "drizzle-orm";

import { apiSignin, apiSignout, checkSessionValid } from "../fixtures/authentication";
import { getDevInboxLink } from "../fixtures/dev-inbox";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

test("[INVITE]: an invited person creates their account from the emailed link and lands in the estate", async ({
  page,
}) => {
  const { user: owner } = await seedUser();
  const email = seedTestEmail();

  await apiSignin({
    page,
    email: owner.email,
    redirectPath: "/settings/estate",
  });
  await page.getByRole("button", { name: "Invite", exact: true }).click();
  await page.getByRole("textbox", { name: "Email address" }).fill(email);
  await page.getByRole("dialog").getByRole("button", { name: "Invite", exact: true }).click();

  const link = await getDevInboxLink({
    to: email,
    pathIncludes: "/team/invite/",
  });

  await apiSignout({ page });
  await page.goto(link);

  await expect(page.getByLabel("Email")).toHaveValue(email);
  await expect(page.getByLabel("Email")).not.toBeEditable();

  await page.getByLabel("Full name").fill("Invited Person");
  await page.getByRole("combobox", { name: "WhatsApp number", exact: true }).fill("00000001");
  await page.getByLabel("Password", { exact: true }).fill("Password123#");
  await page.getByRole("button", { name: "Create account" }).click();

  await page.waitForURL("/");

  expect(
    await db.query.users.findFirst({
      where: eq(users.email, email),
    }),
  ).toMatchObject({
    whatsappNumber: "+6500000001",
  });

  // The link is spent.
  await page.goto(link);
  await expect(page.getByRole("button", { name: "Create account" })).toHaveCount(0);
});

test("[INVITE]: an invited person joins through the identity provider from the invite page", async ({
  page,
}) => {
  const { team } = await seedUser();
  const email = seedTestEmail();
  const invite = await seedInvite({
    email,
    teamId: team.id,
  });

  await page.goto(`/team/invite/${invite.token}`);
  await page.getByRole("button", { name: "Test Provider" }).click();
  await page.getByLabel("Provider account").fill(email);
  await page.getByRole("button", { name: "Continue" }).click();

  // The provider skips the form that asks for a number.
  await page.waitForURL(/\/welcome/);
  await page.goto("/files");
  await page.getByRole("combobox", { name: "WhatsApp number", exact: true }).fill("00000001");
  await page.getByRole("button", { name: "Continue" }).click();

  await page.waitForURL("/files");
});

test("[INVITE]: the sign-in page explains that an invitation is needed", async ({ page }) => {
  await page.goto("/signin");
  await page.getByRole("button", { name: "Test Provider" }).click();
  await page.getByLabel("Provider account").fill(seedTestEmail());
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByText("There is no invitation for this email.")).toBeVisible();
  expect(await checkSessionValid(page)).toBe(false);
});

test("[INVITE]: declining creates no account", async ({ page }) => {
  const { team } = await seedUser();
  const email = seedTestEmail();
  const invite = await seedInvite({
    email,
    teamId: team.id,
  });

  await page.goto(`/team/invite/${invite.token}`);
  await page.getByRole("button", { name: "Decline invitation" }).click();
  await expect(page.getByRole("button", { name: "Create account" })).toHaveCount(0);

  const declined = await db.query.teamMemberInvites.findFirst({
    where: eq(teamMemberInvites.id, invite.id),
  });

  expect(declined?.status).toBe(TeamMemberInviteStatus.DECLINED);
  expect(
    await db.query.users.findFirst({
      where: eq(users.email, email),
    }),
  ).toBeUndefined();
});

test("[INVITE]: there is no sign-up page and no link to one", async ({ page }) => {
  const response = await page.goto("/signup");

  expect(response?.status()).toBe(404);

  await page.goto("/signin");
  await expect(page.getByRole("button", { name: "Sign In" })).toBeVisible();
  await expect(page.locator('a[href*="signup"]')).toHaveCount(0);
});

test("[INVITE]: someone switched off is told so when they sign in", async ({ page }) => {
  const { user } = await seedUser();

  await db
    .update(users)
    .set({
      banned: true,
    })
    .where(eq(users.id, user.id));

  await page.goto("/signin");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign In" }).click();

  await expect(page.getByText("This account has been switched off.")).toBeVisible();
  expect(await checkSessionValid(page)).toBe(false);
});
