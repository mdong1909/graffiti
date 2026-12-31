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

test("[VENDORS]: one made by mistake is deleted from its edit panel", async ({ page }) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/vendors" });
  await waitForHydration(page, "main h1");
  await page.getByRole("button", { name: "Add vendor" }).click();

  const form = page.getByRole("dialog", { name: "Add vendor" });

  await form.getByRole("textbox", { name: "Name", exact: true }).fill("Mistake Example");
  await form.getByRole("button", { name: "Add vendor" }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();

  const edit = page.getByRole("dialog", { name: "Edit Mistake Example" });

  await edit.getByRole("button", { name: "Delete…" }).click();
  await page
    .getByRole("dialog", { name: "Delete Mistake Example?" })
    .getByRole("button", { name: "Delete", exact: true })
    .click();

  await expect(page.getByText("No vendors yet")).toBeVisible();
  await expect(edit).toBeHidden();
});

test("[VENDORS]: a comment, a reply and a reaction are saved, then edited and deleted", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  await seedFile({ estateId: team.id, name: "Lift contract", vendor: "Example Lifts" });
  await apiSignin({ page, email: user.email, redirectPath: "/vendors" });
  await waitForHydration(page, "main h1");
  await page.getByRole("link", { name: /Example Lifts/ }).click();

  const comments = page.locator("#comments");
  const box = comments.getByRole("textbox", { name: "Comment on Example Lifts…" });

  await box.fill("They came in two hours");
  await box.press("ControlOrMeta+Enter");
  await expect(comments.getByText("They came in two hours")).toBeVisible();
  await expect(box).toHaveValue("");

  await comments.getByRole("button", { name: "Reply", exact: true }).click();
  await page.keyboard.type("At no charge");
  await page.keyboard.press("ControlOrMeta+Enter");
  await expect(comments.getByText("At no charge")).toBeVisible();

  await comments.getByRole("button", { name: "Add reaction" }).first().click();
  await page.getByRole("button", { name: "React with 👍" }).click();
  await expect(comments.getByRole("button", { name: /👍/ })).toBeVisible();

  await comments.getByRole("button", { name: "More for your comment" }).click();
  await page.getByRole("menuitem", { name: "Edit" }).click();
  await page.keyboard.type(" flat");
  await comments.getByRole("button", { name: "Save", exact: true }).click();
  await expect(comments.getByText("(edited)")).toBeVisible();

  await page.reload();
  await waitForHydration(page, "main h1");
  await expect(comments.getByText("They came in two hours flat")).toBeVisible();
  await expect(comments.getByText("At no charge")).toBeVisible();
  await expect(comments.getByRole("button", { name: /👍/ })).toBeVisible();

  await comments.getByRole("button", { name: "More for your comment" }).click();
  await page.getByRole("menuitem", { name: "Delete comment" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete", exact: true }).click();
  await expect(comments.getByText("They came in two hours flat")).toBeHidden();
  await expect(comments.getByText("At no charge")).toBeHidden();

  await page.reload();
  await waitForHydration(page, "main h1");
  await expect(box).toBeVisible();
  await expect(comments.getByText("They came in two hours flat")).toBeHidden();
});
