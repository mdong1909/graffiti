import { db } from "@db/client";
import { searchLogs } from "@db/schema/index";
import { seedFile } from "@db/seed/files";
import { seedUser } from "@db/seed/users";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";

import { apiSignin } from "../fixtures/authentication";
import { openSearch } from "../fixtures/search";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

test("[SEARCH]: Enter opens the file it found, and finds it again once it's closed", async ({
  page,
}) => {
  const { user, team } = await seedUser();
  const name = `Lift ${nanoid()}`;

  const { id } = await seedFile({ estateId: team.id, name, vendor: "Up Example" });

  await seedFile({ estateId: team.id, name: "Garden contract", vendor: "Leafy Example" });
  await apiSignin({ page, email: user.email, redirectPath: "/settings" });

  const panel = page.getByRole("dialog", { name });

  await (await openSearch(page)).fill("up example signed");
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
          .where(eq(searchLogs.estateId, team.id))
          .orderBy(searchLogs.id),
    )
    .toEqual([
      { query: "up example signed", resultCount: 1, pickedId: id },
      { query: name, resultCount: 1, pickedId: id },
    ]);
});
