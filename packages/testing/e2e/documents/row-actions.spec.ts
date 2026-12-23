import { seedCompletedDocument, seedDraftDocument, seedPendingDocument } from "@db/seed/documents";
import { seedTeamMember } from "@db/seed/teams";
import { seedUser } from "@db/seed/users";
import { TeamMemberRole } from "@graffiti/shared/records/enums.ts";
import type { Page } from "@playwright/test";

import { apiSignin } from "../fixtures/authentication";
import { expect, test } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

const PHONE = { width: 390, height: 844 };

const titled = (title: string) => ({
  createDocumentOptions: {
    title,
  },
});

const openDocuments = async (page: Page) => {
  const { user, team } = await seedUser();

  await seedDraftDocument(user, team.id, [], titled("Draft contract"));
  await seedCompletedDocument(user, team.id, [user], titled("Completed contract"));
  await seedPendingDocument(user, team.id, [user], titled("Contract to sign"));

  await apiSignin({
    page,
    email: user.email,
    redirectPath: "/esignature",
  });
};

const openMenu = async (page: Page, title: string) => {
  await page.getByRole("button", { name: `More for ${title}` }).click();

  const menu = page.getByRole("menu");

  await expect(menu).toBeInViewport({ ratio: 1 });

  return menu;
};

const expectClearOfIcons = async (page: Page) => {
  const menu = await page.getByRole("menu").boundingBox();
  const strips = await page.locator("tbody").getByRole("group").all();

  expect(strips).toHaveLength(3);

  for (const strip of strips) {
    const icons = await strip.boundingBox();

    expect((menu?.x ?? 0) + (menu?.width ?? 0)).toBeLessThanOrEqual(icons?.x ?? 0);
  }
};

test("[ROW_ACTIONS]: a row's menu opens clear of every row's icons and repeats none of them", async ({
  page,
}) => {
  await openDocuments(page);

  // Fewer icons than the rows around it, so its own strip starts further in than theirs.
  const menu = await openMenu(page, "Completed contract");

  await expectClearOfIcons(page);
  await expect(menu.getByRole("menuitem", { name: "Duplicate" })).toHaveCount(0);
  await expect(menu.getByRole("menuitem", { name: "Download" })).toHaveCount(0);
  await expect(menu.getByRole("menuitem", { name: "Share Signing Card" })).toBeVisible();
});

test("[ROW_ACTIONS]: a phone keeps the main icon and moves the others into the menu", async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await openDocuments(page);

  const strip = page.getByRole("group", { name: "Actions for Contract to sign" });

  await expect(strip.getByRole("link", { name: "Sign" })).toBeVisible();
  await expect(strip.getByRole("button", { name: "Duplicate" })).toBeHidden();
  await expect(strip.getByRole("button", { name: "Download" })).toBeHidden();

  const menu = await openMenu(page, "Contract to sign");

  await expectClearOfIcons(page);
  await expect(menu.getByRole("menuitem", { name: "Sign", exact: true })).toHaveCount(0);

  await menu.getByRole("menuitem", { name: "Duplicate" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("[ROW_ACTIONS]: a phone shows the action itself when the row has only one", async ({
  page,
}) => {
  const { user: owner, team } = await seedUser();
  const council = await seedTeamMember({ teamId: team.id, role: TeamMemberRole.COUNCIL });

  await seedDraftDocument(owner, team.id, [], titled("Read-only contract"));
  await page.setViewportSize(PHONE);
  await apiSignin({
    page,
    email: council.email,
    redirectPath: "/esignature",
  });

  const strip = page.getByRole("group", { name: "Actions for Read-only contract" });

  await expect(strip.getByRole("button")).toHaveAccessibleName("Download");
});
