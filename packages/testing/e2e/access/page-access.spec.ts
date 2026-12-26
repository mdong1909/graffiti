import { seedPendingDocument } from "@db/seed/documents";
import { seedUser } from "@db/seed/users";

import { apiSignInAs } from "../fixtures/api-seeds";
import { apiSignin, apiSignout } from "../fixtures/authentication";
import { findFileEditPath, findFilePath } from "../fixtures/file-paths";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

test.describe.configure({ mode: "parallel" });

const VENDOR = "vendor@test.graffiti.test";
const TITLE = "Lift maintenance contract";

const seedEstateDocument = async () => {
  const { user: owner, team } = await seedUser();
  const document = await seedPendingDocument(owner, team.id, [VENDOR], {
    createDocumentOptions: {
      title: TITLE,
    },
  });

  return {
    owner,
    /** Where emails already sent lead. */
    oldPath: `/esignature/${document.id}`,
    path: await findFilePath(document.id),
    editor: await findFileEditPath(document.id),
  };
};

const signInOnPage = async (page: Page, email: string) => {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("password");
  await page.getByRole("button", { name: "Sign In" }).click();
};

test("[ACCESS]: a member of another team sees none of this team's documents", async () => {
  const { oldPath, path, editor } = await seedEstateDocument();
  const { user: outsider, team: outsiderTeam } = await seedUser();
  const api = await apiSignInAs(outsider, outsiderTeam);

  for (const page of ["/", oldPath, `${oldPath}/edit`, path, editor, "/files"]) {
    expect(await (await api.get(page)).text(), page).not.toContain(TITLE);
  }
});

test("[ACCESS]: a signed-out visitor to a deep link comes back to it after signing in", async ({
  page,
}) => {
  const { owner, oldPath, editor } = await seedEstateDocument();

  await page.goto(`${oldPath}/edit?step=addFields`);
  await expect(page).toHaveURL(/\/signin\?/);
  await signInOnPage(page, owner.email);

  await expect(page).toHaveURL(`${editor}?step=addFields`);
});

test("[ACCESS]: a link followed after the session ended comes back to that page, not to its data", async ({
  page,
}) => {
  const { owner } = await seedEstateDocument();

  await apiSignin({ page, email: owner.email, redirectPath: "/" });
  await apiSignout({ page });
  await page.getByRole("link", { name: "Files" }).click();

  await expect(page).toHaveURL("/signin?returnTo=%2Ffiles");
  // The page was loaded afresh, and what is typed before it is ready is lost.
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "true");
  await signInOnPage(page, owner.email);
  await expect(page).toHaveURL("/files");
});
