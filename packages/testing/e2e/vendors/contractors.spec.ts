import { seedTestEmail, seedUser } from "@db/seed/users";

import { apiSignin, apiSignout } from "../fixtures/authentication";
import { getDevInboxLink } from "../fixtures/dev-inbox";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

test("[CONTRACTORS]: someone invited from their vendor's page works in Issues until access ends", async ({
  page,
}) => {
  const { user: admin } = await seedUser();
  const email = seedTestEmail();

  await apiSignin({ page, email: admin.email, redirectPath: "/vendors" });
  await waitForHydration(page, "main h1");
  await page.getByRole("button", { name: "Add vendor" }).click();

  const form = page.getByRole("dialog", { name: "Add vendor" });

  await form.getByRole("textbox", { name: "Name", exact: true }).fill("Example Consultants");
  await form.getByRole("textbox", { name: "Contact 1 name" }).fill("Casey Example");
  await form.getByRole("textbox", { name: "Contact 1 email" }).fill(email);
  await form.getByRole("button", { name: "Add vendor" }).click();
  await expect(page.getByText("Nobody from Example Consultants has access")).toBeVisible();

  const { pathname, search } = new URL(page.url());

  await page.getByRole("button", { name: "Invite…" }).click();
  await page.getByRole("checkbox", { name: "Casey Example" }).check();
  await page.getByRole("dialog").getByRole("button", { name: "Invite", exact: true }).click();
  await expect(page.getByText("Invited", { exact: true })).toBeVisible();

  await page.getByRole("button", { name: "Add to project…" }).click();
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "New project’s name" })
    .fill("Repainting");
  await page.getByRole("dialog").getByRole("button", { name: "Create project" }).click();
  await expect(page.getByRole("link", { name: /Repainting.*0 issues/ })).toBeVisible();

  const link = await getDevInboxLink({ to: email, pathIncludes: "/team/invite/" });

  await apiSignout({ page });
  await page.goto(link);
  await page.getByLabel("Full name").fill("Casey Example");
  await page.getByRole("combobox", { name: "WhatsApp number", exact: true }).fill("00000001");
  await page.getByLabel("Password", { exact: true }).fill("Password123#");
  await page.getByRole("button", { name: "Create account" }).click();

  await page.waitForURL("/");
  await expect(page.getByRole("link", { name: "Vendors" })).toHaveCount(0);

  await apiSignout({ page });
  await apiSignin({ page, email: admin.email, redirectPath: `${pathname}${search}` });
  await waitForHydration(page, "main h1");
  await expect(page.getByText("Casey Example").last()).toBeVisible();
  await page.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "End everyone’s access…" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "End access", exact: true }).click();
  await expect(page.getByText("Nobody from Example Consultants has access")).toBeVisible();
  await expect(page.getByRole("button", { name: "More for Repainting" })).toHaveCount(0);

  await apiSignout({ page });
  await page.goto("/signin");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Password123#");
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(page.getByText("This account has been switched off")).toBeVisible();
});
