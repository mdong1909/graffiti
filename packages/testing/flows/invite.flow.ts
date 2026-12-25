import { readFile } from "node:fs/promises";

import { db } from "@db/client";
import { accounts } from "@db/schema/index";
import { seedUser } from "@db/seed/users";
import type { Page } from "@playwright/test";
import { eq } from "drizzle-orm";

import { apiSignin } from "../e2e/fixtures/authentication";
import { getDevInboxHtml, getDevInboxLink } from "../e2e/fixtures/dev-inbox";
import { expect, test } from "../e2e/fixtures/test";
import { createShoot, makeEmail, showCsv, showEmail } from "./capture";

const shoot = createShoot("invite");

const NEW_PERSON = { name: "Jordan Lee", email: makeEmail("jordan.lee") };
const DECLINER = { email: makeEmail("sam.park") };
const ACCOUNT_HOLDER = { name: "Alex Morgan", email: makeEmail("alex.morgan") };

const IMPORTED = [
  { email: makeEmail("robin.tan"), role: "Agent", admin: "Yes" },
  { email: makeEmail("casey.lim"), role: "Council", admin: "No" },
  { email: makeEmail("morgan.ong"), role: "Council", admin: "No" },
];

test("invite", async ({ page, context }) => {
  await seedUser(ACCOUNT_HOLDER);

  await test.step("the admin invites them", async () => {
    await apiSignin({ page, email: "admin@graffiti.test", redirectPath: "/settings/estate" });

    const inviteButton = page.getByRole("button", { name: "Invite", exact: true }).first();
    const dialog = page.getByRole("dialog");

    await shoot(page, "members", { focus: inviteButton });
    await inviteButton.click();
    await expect(dialog).toBeVisible();
    await shoot(page, "dialog-empty");

    await dialog.getByRole("button", { name: "Invite", exact: true }).click();
    await expect(dialog.locator('[aria-invalid="true"]').first()).toBeVisible();
    await shoot(page, "dialog-invalid");

    const people = [NEW_PERSON, DECLINER, ACCOUNT_HOLDER];

    for (const [index, { email }] of people.entries()) {
      if (index > 0) {
        await dialog.getByRole("button", { name: "Add more" }).click();
      }

      await dialog.locator(`input[name="invitations.${index}.email"]`).fill(email);
    }

    await shoot(page, "dialog-filled");
    await dialog.getByRole("button", { name: "Invite", exact: true }).click();
    // A server that has just started takes a while to send its first emails.
    await expect(dialog).toBeHidden({ timeout: 30_000 });

    const invited = page.getByTestId("team-member-invites-list");
    const menuButton = page.getByRole("button", { name: `More for ${NEW_PERSON.email}` });

    await shoot(page, "invited", { focus: invited });
    await menuButton.click();
    await expect(page.getByRole("menuitem", { name: "Resend" })).toBeVisible();
    await shoot(page, "invited-menu", { focus: menuButton });
    await page.getByRole("menuitem", { name: "Resend" }).click();
    await expect(page.getByText("Invitation resent on")).toBeVisible();
    await shoot(page, "invited-resent", { focus: invited });
  });

  await context.clearCookies();

  await test.step("someone without an account joins", async () => {
    const link = await getDevInboxLink({ to: NEW_PERSON.email, pathIncludes: "/team/invite/" });

    await showEmail(page, await getDevInboxHtml({ to: NEW_PERSON.email }));
    await shoot(page, "email");
    await page.goto(link);
    await shoot(page, "join");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();
    await shoot(page, "join-invalid");
    await page.getByLabel("Full name").fill(NEW_PERSON.name);
    await page.getByRole("combobox", { name: "WhatsApp number", exact: true }).fill("00000001");
    await page.getByLabel("Password", { exact: true }).fill("Password123#");
    await shoot(page, "join-filled");
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForURL("/");
    await expect(page.getByText("Today").first()).toBeVisible();
    await shoot(page, "home");
    await page.goto(link);
    await shoot(page, "link-used");
  });

  await context.clearCookies();

  await test.step("someone who joined through a provider gives their number", async () => {
    const { user } = await seedUser({ name: "Taylor Goh", email: makeEmail("taylor.goh") });

    await apiSignin({ page, email: user.email });
    // As if they had joined with Google, which would need a real Google account.
    await db
      .update(accounts)
      .set({
        providerId: "google",
      })
      .where(eq(accounts.userId, user.id));
    await page.goto("/");
    await page.waitForURL(/\/welcome/);
    await shoot(page, "provider-number");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();
    await shoot(page, "provider-number-invalid");
    await page.getByRole("combobox", { name: "WhatsApp number", exact: true }).fill("00000001");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.waitForURL("/");
  });

  await context.clearCookies();

  await test.step("someone declines", async () => {
    await page.goto(await getDevInboxLink({ to: DECLINER.email, pathIncludes: "/team/decline/" }));
    await shoot(page, "decline");
    await page.getByRole("button", { name: "Decline" }).click();
    await expect(page.getByRole("heading", { name: "Invitation declined" })).toBeVisible();
    await shoot(page, "declined");
  });

  await test.step("someone with an account accepts", async () => {
    await apiSignin({ page, email: ACCOUNT_HOLDER.email, redirectPath: "/settings" });
    await expect(page.getByRole("button", { name: "View invites" })).toBeVisible();
    await shoot(page, "account-notice");
    await page.getByRole("button", { name: "View invites" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await shoot(page, "account-dialog");
    await page.goto(
      await getDevInboxLink({ to: ACCOUNT_HOLDER.email, pathIncludes: "/team/invite/" }),
    );
    await shoot(page, "account-link");
    await page.getByRole("button", { name: "Accept" }).click();
    await expect(page.getByRole("heading", { name: "Invitation accepted!" })).toBeVisible();
    await shoot(page, "account-accepted");
  });

  await context.clearCookies();

  await test.step("a link that doesn't work", async () => {
    await page.goto("/team/invite/not-a-real-link");
    await shoot(page, "link-invalid");
  });

  await test.step("the admin sees who joined", async () => {
    await apiSignin({ page, email: "admin@graffiti.test", redirectPath: "/settings/estate" });

    const search = page.getByPlaceholder("Search members");

    await search.fill(NEW_PERSON.email);
    await expect(page.getByText(NEW_PERSON.name, { exact: true })).toBeVisible();
    await shoot(page, "joined", { focus: search });
  });

  await test.step("the admin imports a CSV", async () => {
    await page.goto("/settings/estate");

    const dialog = page.getByRole("dialog");
    const invited = page.getByTestId("team-member-invites-list");

    await page.getByRole("button", { name: "Invite", exact: true }).first().click();
    await dialog.getByRole("tab", { name: "Bulk Import" }).click();
    await shoot(page, "import");

    const downloading = page.waitForEvent("download");

    await dialog.getByRole("button", { name: "Template" }).click();

    const template = await readFile(await (await downloading).path(), "utf8");
    const templatePage = await context.newPage();

    await showCsv(templatePage, template);
    await shoot(templatePage, "import-template");
    await templatePage.close();

    await chooseCsv(page, [{ ...IMPORTED[0], role: "Treasurer" }]);
    await expect(dialog.getByText("Please check the CSV file")).toBeVisible();
    await shoot(page, "import-invalid");

    await chooseCsv(page, IMPORTED);
    await expect(dialog.locator('input[name="invitations.2.email"]')).toHaveValue(
      IMPORTED[2].email,
    );
    await shoot(page, "import-filled");
    await dialog.getByRole("button", { name: "Invite", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(invited).toBeVisible();
    await shoot(page, "import-invited", { focus: invited });

    // Nobody answers these, so they would still be listed the next time the flow is taken.
    for (const { email } of IMPORTED) {
      await page.getByRole("button", { name: `More for ${email}` }).click();
      await page.getByRole("menuitem", { name: "Remove" }).click();
      await expect(page.getByText(email)).toHaveCount(0);
    }
  });
});

const chooseCsv = async (page: Page, people: ReadonlyArray<(typeof IMPORTED)[number]>) => {
  const rows = people.map(({ email, role, admin }) => `${email},${role},${admin}`);

  await page.locator('input[type="file"][accept=".csv"]').setInputFiles({
    name: "members.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(["Email address,Role,Admin", ...rows].join("\n")),
  });
};
