import { seedFile } from "@db/seed/files";
import { seedNonAdmin } from "@db/seed/teams";

import { apiSignin } from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

test("[EQUIPMENT]: treadmills are added, one is replaced with its warranty kept, and it's all there after a reload", async ({
  page,
}) => {
  const { user: agent, team } = await seedNonAdmin();

  await seedFile({ estateId: team.id, name: "Treadmill warranty" });
  await apiSignin({ page, email: agent.email, redirectPath: "/equipment" });
  await waitForHydration(page, "main h1");

  await page.getByRole("button", { name: "Add equipment" }).click();

  const form = page.getByRole("dialog", { name: "Add equipment" });

  await form.getByLabel("Name").first().fill("Treadmills");
  await form.getByLabel("How many").fill("2");
  await form.getByRole("textbox", { name: "Serial number" }).first().fill("SN-1");
  await form.getByRole("button", { name: "Add equipment" }).click();

  await page
    .getByRole("dialog", { name: "Treadmills" })
    .getByRole("button", { name: /Treadmill 1/ })
    .click();

  const item = page.getByRole("dialog", { name: "Treadmill 1", exact: true });

  await item.getByRole("button", { name: "Link a file" }).click();

  const link = page.getByRole("dialog", { name: "Link a file" });

  await link.getByRole("combobox", { name: "File" }).click();
  await page.getByRole("option", { name: "Treadmill warranty" }).click();
  await link.getByLabel("Only about the one there now").check();
  await link.getByRole("button", { name: "Link file" }).click();
  await expect(item.getByText("Treadmill warranty")).toBeVisible();

  await item.getByRole("button", { name: "More actions" }).first().click();
  await page.getByRole("menuitem", { name: "Replace" }).click();

  const replace = page.getByRole("dialog", { name: "Replace Treadmill 1" });

  await replace.getByLabel("New serial number").fill("SN-9");
  await replace.getByRole("button", { name: "Replace" }).click();
  await expect(item.getByText("SN-9")).toBeVisible();

  await page.reload();
  await waitForHydration(page, "main h1");
  await page.getByRole("button", { name: /^Treadmills/ }).click();
  await page
    .getByRole("dialog", { name: "Treadmills" })
    .getByRole("button", { name: /Treadmill 1/ })
    .click();

  await expect(item.getByText("SN-9")).toBeVisible();
  await expect(item.getByText("SN-1")).toBeVisible();
  await expect(item.getByText(/About the one replaced/)).toBeVisible();
});
