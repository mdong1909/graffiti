import { seedBlankDocument, seedPendingDocument } from "@db/seed/documents";
import { seedTestEmail, seedUser } from "@db/seed/users";

import { apiEnableTwoFactor, apiSignin } from "../fixtures/authentication";
import { clickEnvelopeEditorStep } from "../fixtures/envelope-editor";
import { expect, test } from "../fixtures/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("[CONTENT_POLICY]: the main screens, a dialog, a colour picker and a code field do nothing the policy would block", async ({
  page,
}) => {
  const violations: Array<string> = [];

  page.on("console", (message) => {
    if (message.text().startsWith("[blocked]")) {
      violations.push(message.text());
    }
  });

  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      console.log(
        `[blocked] ${event.effectiveDirective} ${event.blockedURI} on ${location.pathname}`,
      );
    });
  });

  const { user, team } = await seedUser();
  const { recipients } = await seedPendingDocument(user, team.id, [seedTestEmail()]);
  const draft = await seedBlankDocument(user, team.id);

  await page.goto("/signin");
  await page.goto(`/sign/${recipients[0].token}`);
  await expect(page.locator("canvas").first()).toBeVisible();

  await apiSignin({ page, email: user.email, redirectPath: "/esignature" });
  await page.goto(`/esignature/${draft.id}/edit`);
  await clickEnvelopeEditorStep(page, "addFields");
  await expect(page.locator("canvas").first()).toBeVisible();

  await page.goto("/settings/members");
  await page
    .getByRole("button", { name: /invite/i })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();

  await page.goto("/admin/site-settings");
  await page.getByRole("switch").first().click();
  await page.getByText("Background Color").locator("..").getByRole("button").click();
  await expect(page.locator(".react-colorful")).toHaveCSS("position", "relative");

  await apiEnableTwoFactor({ page, password: "password" });
  await page.goto("/settings/security");
  await page.getByLabel("Current password").fill("password");
  await page.getByLabel("New password").fill("Test123!");
  await page.getByLabel("Repeat password").fill("Test123!");
  await page.getByRole("button", { name: "Update password" }).click();
  await page.getByRole("dialog").locator("input").first().fill("123");
  await expect(page.getByRole("dialog").getByText("3", { exact: true })).toBeVisible();

  expect(violations).toEqual([]);
});
