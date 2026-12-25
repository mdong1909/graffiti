import { seedBlankDocument, seedPendingDocument } from "@db/seed/documents";
import { seedTestEmail, seedUser } from "@db/seed/users";

import { apiEnableTwoFactor, apiSignin } from "../fixtures/authentication";
import { clickEnvelopeEditorStep } from "../fixtures/envelope-editor";
import { findFileEditPath } from "../fixtures/file-paths";
import { waitForHydration } from "../fixtures/hydration";
import { openPasswordForm } from "../fixtures/settings";
import { expect, test } from "../fixtures/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("[CONTENT_POLICY]: the main screens, a dialog, the site banner and a code field do nothing the policy would block", async ({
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
  await page.goto(await findFileEditPath(draft.id));
  await clickEnvelopeEditorStep(page, "addFields");
  await expect(page.locator("canvas").first()).toBeVisible();

  await page.goto("/settings/team");
  await page
    .getByRole("button", { name: /invite/i })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();

  await page.goto("/admin/site-settings");
  await waitForHydration(page, '[aria-label="Change Tone"]');
  await page.getByRole("button", { name: "Change Tone" }).click();
  await page.getByRole("combobox", { name: "Tone" }).click();
  await expect(page.getByRole("option", { name: "Urgent" })).toBeVisible();

  await apiEnableTwoFactor({ page, password: "password" });
  await page.goto("/settings");
  await openPasswordForm(page);
  await page.getByLabel("Current password").fill("password");
  await page.getByLabel("New password").fill("Test123!");
  await page.getByLabel("Repeat password").fill("Test123!");
  await page.getByRole("button", { name: "Update password" }).click();
  await page.getByRole("dialog").locator("input").first().fill("123");
  await expect(page.getByRole("dialog").getByText("3", { exact: true })).toBeVisible();

  expect(violations).toEqual([]);
});
