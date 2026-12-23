import { db } from "@db/client";
import { users } from "@db/schema/index";
import { seedUser } from "@db/seed/users";
import { assertFound } from "@db/seed/utils";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

test("[USER] update full name, and keep the signature", async ({ page }) => {
  const { user } = await seedUser();

  await db
    .update(users)
    .set({
      signature: "Jane Doe",
    })
    .where(eq(users.id, user.id));

  await apiSignin({ page, email: user.email, redirectPath: "/settings" });

  await waitForHydration(page, '[aria-label="Change Name"]');
  await page.getByRole("button", { name: "Change Name" }).click();
  await page.getByRole("textbox", { name: "Name" }).fill("John Doe");
  await page.getByRole("button", { name: "Save", exact: true }).click();

  await expect(page.getByRole("button", { name: "Change Name" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Profile" }).getByText("John Doe")).toBeVisible();

  const updatedUser = assertFound(
    await db.query.users.findFirst({
      where: eq(users.email, user.email),
    }),
    "user",
  );

  expect(updatedUser.name).toEqual("John Doe");
  expect(updatedUser.signature).toEqual("Jane Doe");
});
