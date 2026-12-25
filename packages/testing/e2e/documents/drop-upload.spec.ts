import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { files, fileVersions } from "@db/schema/index";
import { seedUser } from "@db/seed/users";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";
import type { Locator, Page } from "../fixtures/test";

type DroppedFile = {
  name: string;
  type: string;
};

const examplePdf = fs
  .readFileSync(path.join(import.meta.dirname, "../../../../assets/example.pdf"))
  .toString("base64");

const openDocuments = async (page: Page) => {
  const { user, team } = await seedUser();

  await apiSignin({
    page,
    email: user.email,
    redirectPath: "/files",
  });

  await waitForHydration(page, "main h1");

  return { team };
};

const dragFiles = async (page: Page, files: Array<DroppedFile>) =>
  await page.evaluateHandle(
    ({ files, content }) => {
      const bytes = Uint8Array.from(atob(content), (char) => char.charCodeAt(0));
      const transfer = new DataTransfer();

      for (const { name, type } of files) {
        transfer.items.add(new File([bytes], name, { type }));
      }

      return transfer;
    },
    { files, content: examplePdf },
  );

const findUploads = async (teamId: number) =>
  await db
    .select({
      name: files.name,
      previewKey: fileVersions.previewKey,
    })
    .from(files)
    .innerJoin(fileVersions, eq(fileVersions.fileId, files.id))
    .where(eq(files.teamId, teamId))
    .orderBy(files.name);

const DROP_TARGETS: Array<{ name: string; find: (page: Page) => Locator }> = [
  { name: "the header", find: (page) => page.getByRole("banner").first() },
  { name: "the sidebar", find: (page) => page.getByRole("complementary", { name: "Main" }) },
  {
    name: "the upload button",
    find: (page) => page.getByRole("button", { name: "Upload" }),
  },
];

for (const target of DROP_TARGETS) {
  test(`[DOCUMENTS]: a PDF dropped on ${target.name} becomes a file`, async ({ page }) => {
    const { team } = await openDocuments(page);
    // Some systems give a PDF no type.
    const dataTransfer = await dragFiles(page, [{ name: "lease.pdf", type: "" }]);

    await target.find(page).dispatchEvent("dragover", { dataTransfer });
    await expect(page.getByText("Drop to upload 1 file")).toBeVisible();

    await target.find(page).dispatchEvent("drop", { dataTransfer });
    await expect(page.getByRole("article", { name: "lease" })).toBeVisible();

    expect(await findUploads(team.id)).toEqual([
      { name: "lease", previewKey: expect.stringContaining("preview.webp") },
    ]);
  });
}

test("[DOCUMENTS]: several PDFs dropped at once each become a file", async ({ page }) => {
  const { team } = await openDocuments(page);
  const dataTransfer = await dragFiles(page, [
    { name: "lease.pdf", type: "application/pdf" },
    { name: "annex.pdf", type: "application/pdf" },
  ]);
  const header = page.getByRole("banner").first();

  await header.dispatchEvent("dragover", { dataTransfer });
  await expect(page.getByText("Drop to upload 2 files")).toBeVisible();

  await header.dispatchEvent("drop", { dataTransfer });
  await expect(page.getByRole("article")).toHaveCount(2);

  expect((await findUploads(team.id)).map(({ name }) => name)).toEqual(["annex", "lease"]);
});

test("[DOCUMENTS]: a dragged file that isn't a PDF is refused", async ({ page }) => {
  const { team } = await openDocuments(page);
  const dataTransfer = await dragFiles(page, [{ name: "photo.png", type: "image/png" }]);
  const header = page.getByRole("banner").first();

  await header.dispatchEvent("dragover", { dataTransfer });
  await expect(page.getByText("Only PDFs can be uploaded here")).toBeVisible();

  await header.dispatchEvent("drop", { dataTransfer });
  await expect(page.getByText("Only PDFs can be uploaded here")).toHaveCount(0);

  expect(await findUploads(team.id)).toHaveLength(0);
});

test("[DOCUMENTS]: files dragged over an open dialog aren't uploaded", async ({ page }) => {
  const { team } = await openDocuments(page);
  const dataTransfer = await dragFiles(page, [{ name: "lease.pdf", type: "application/pdf" }]);

  await page.getByRole("button", { name: "Feedback" }).click();
  const dialog = page.getByRole("dialog").first();
  await expect(dialog).toBeVisible();

  await dialog.dispatchEvent("dragover", { dataTransfer });
  await dialog.dispatchEvent("drop", { dataTransfer });

  await expect(page.getByText("Drop to upload")).toHaveCount(0);
  await expect(page).toHaveURL("/files");
  expect(await findUploads(team.id)).toHaveLength(0);
});
