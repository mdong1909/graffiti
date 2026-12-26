import { db } from "@db/client";
import { searchLogs } from "@db/schema/index";
import { seedFile } from "@db/seed/files";
import { seedUser } from "@db/seed/users";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import { apiSignin } from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { openSearch } from "../fixtures/search";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

test("[SEARCH]: Enter opens the file it found, and finds it again once it's closed", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const name = `Lift ${nanoid()}`;

  const { id } = await seedFile({ teamId: team.id, name, vendor: "Up Example" });

  await seedFile({ teamId: team.id, name: "Garden contract", vendor: "Leafy Example" });
  await apiSignin({ page, email: user.email, redirectPath: "/settings" });

  const panel = page.getByRole("dialog", { name });

  await (await openSearch(page)).fill("up example ongoing");
  await expect(page.getByRole("option", { name })).toBeVisible();
  await expect(page.getByRole("option", { name: "Garden contract" })).toHaveCount(0);
  await page.keyboard.press("Enter");

  await expect(panel).toBeVisible();
  await panel.getByRole("button", { name: "Close" }).click();
  await expect(panel).toHaveCount(0);

  await (await openSearch(page)).fill(name);
  await page.getByRole("option", { name }).click();
  await expect(panel).toBeVisible();

  await expect
    .poll(
      async () =>
        await db
          .select({
            query: searchLogs.query,
            resultCount: searchLogs.resultCount,
            pickedId: searchLogs.pickedId,
          })
          .from(searchLogs)
          .where(eq(searchLogs.teamId, team.id))
          .orderBy(searchLogs.id),
    )
    .toEqual([
      { query: "up example ongoing", resultCount: 1, pickedId: id },
      { query: name, resultCount: 1, pickedId: id },
    ]);
});

test("[SEARCH]: the shortcut puts the cursor in the box, and a phone gives the box the whole header while it is used and keeps the page shortcuts", async ({
  page,
}) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/" });
  await waitForHydration(page, 'input[aria-label="Search"]');

  const search = page.getByRole("combobox", { name: "Search", exact: true });
  const menuButton = page.getByRole("button", { name: "Menu", exact: true });

  await page.keyboard.press("ControlOrMeta+K");
  await expect(search).toBeFocused();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(menuButton).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(menuButton).toBeVisible();

  await page.keyboard.press("g");
  await page.keyboard.press("f");
  await expect(page).toHaveURL("/files");
  await expect(page.getByRole("banner").getByText("Files", { exact: true })).toHaveCSS(
    "width",
    "1px",
  );

  await search.click();
  await expect(menuButton).toBeHidden();
  await search.fill("profile");
  await page.getByRole("option", { name: "Profile" }).click();
  await page.waitForURL("/settings");
  await expect(menuButton).toBeVisible();
});

test("[SEARCH]: changes the theme", async ({ page }) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/settings" });
  await (await openSearch(page)).fill("dark");
  await page.getByRole("option", { name: "Dark theme" }).click();

  await expect(page.locator("html")).toHaveAttribute("data-mantine-color-scheme", "dark");
});
