import { seedFile } from "@db/seed/files";
import { seedUser } from "@db/seed/users";

import { apiSignin } from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

test("[VENDORS]: one listed twice is merged, with its contract and contacts, and stays so after a reload", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  await seedFile({ estateId: team.id, name: "Treadmill contract", vendor: "Runwell Pte Ltd" });
  await apiSignin({ page, email: user.email, redirectPath: "/vendors" });
  await waitForHydration(page, "main h1");

  await page.getByRole("button", { name: "Add vendor" }).click();

  const form = page.getByRole("dialog", { name: "Add vendor" });

  await form.getByRole("textbox", { name: "Name", exact: true }).fill("Runwell");
  await form.getByRole("textbox", { name: "Contact 1 email" }).fill("casey@example.com");
  await form.getByRole("textbox", { name: "Contact 1 email" }).press("ControlOrMeta+Enter");

  await expect(page.getByRole("heading", { name: "Runwell", exact: true })).toBeVisible();
  await expect(page.getByText("This may be the same company as")).toBeVisible();
  await page.getByRole("button", { name: "Merge", exact: true }).click();

  const merge = page.getByRole("dialog", { name: "Merge vendors" });

  await expect(merge.getByText("Treadmill contract")).toBeVisible();
  await merge.getByRole("button", { name: "Merge", exact: true }).click();
  await expect(merge).toBeHidden();
  await expect(page.getByRole("link", { name: /Treadmill contract/ }).first()).toBeVisible();

  await page.reload();
  await waitForHydration(page, "main h1");
  await expect(page.getByText("Runwell Pte Ltd")).toBeVisible();
  await expect(page.getByRole("link", { name: "casey@example.com" })).toBeVisible();

  await page.goto("/vendors");
  await expect(page.getByRole("link", { name: /Runwell/ })).toHaveCount(1);
});

test("[VENDORS]: one made by mistake is archived, put back and deleted from its edit panel", async ({
  page,
}) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/vendors" });
  await waitForHydration(page, "main h1");
  await page.getByRole("button", { name: "Add vendor" }).click();

  const form = page.getByRole("dialog", { name: "Add vendor" });

  await form.getByRole("textbox", { name: "Name", exact: true }).fill("Mistake Example");
  await form.getByRole("button", { name: "Add vendor" }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();

  const edit = page.getByRole("dialog", { name: "Edit Mistake Example" });

  await edit.getByRole("button", { name: "Archive", exact: true }).click();
  await edit.getByRole("button", { name: "Put back in the list" }).click();
  await expect(edit.getByRole("button", { name: "Archive", exact: true })).toBeVisible();

  await edit.getByRole("button", { name: "Delete…" }).click();
  await page
    .getByRole("dialog", { name: "Delete Mistake Example?" })
    .getByRole("button", { name: "Delete", exact: true })
    .click();

  await expect(page.getByText("No vendors yet")).toBeVisible();
  await expect(edit).toBeHidden();
});
