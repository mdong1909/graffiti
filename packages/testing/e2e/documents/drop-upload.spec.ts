import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { envelopeItems, envelopes, fileVersions } from "@db/schema/index";
import { seedUser } from "@db/seed/users";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { EDITOR_PATH } from "../fixtures/file-paths";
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
    redirectPath: "/esignature",
  });

  await waitForHydration(page, '[aria-label="Upload Document"]');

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
      envelopeId: envelopes.id,
      title: envelopeItems.title,
      previewKey: fileVersions.previewKey,
    })
    .from(envelopes)
    .innerJoin(envelopeItems, eq(envelopeItems.envelopeId, envelopes.id))
    .innerJoin(fileVersions, eq(fileVersions.fileId, envelopeItems.fileId))
    .where(eq(envelopes.teamId, teamId));

const DROP_TARGETS: Array<{ name: string; find: (page: Page) => Locator }> = [
  { name: "the header", find: (page) => page.getByRole("banner").first() },
  { name: "the sidebar", find: (page) => page.getByRole("complementary", { name: "Main" }) },
  {
    name: "the upload button",
    find: (page) => page.getByRole("button", { name: "Upload Document" }),
  },
];

for (const target of DROP_TARGETS) {
  test(`[DOCUMENTS]: a PDF dropped on ${target.name} becomes a document`, async ({ page }) => {
    const { team } = await openDocuments(page);
    // Some systems give a PDF no type.
    const dataTransfer = await dragFiles(page, [{ name: "lease.pdf", type: "" }]);

    await target.find(page).dispatchEvent("dragover", { dataTransfer });
    await expect(page.getByText("Drop to upload 1 PDF")).toBeVisible();

    await target.find(page).dispatchEvent("drop", { dataTransfer });
    await page.waitForURL(EDITOR_PATH);

    expect(await findUploads(team.id)).toEqual([
      expect.objectContaining({ previewKey: expect.stringContaining("preview.webp") }),
    ]);
  });
}

test("[DOCUMENTS]: several PDFs dropped at once are refused", async ({ page }) => {
  const { team } = await openDocuments(page);
  const dataTransfer = await dragFiles(page, [
    { name: "lease.pdf", type: "application/pdf" },
    { name: "annex.pdf", type: "application/pdf" },
  ]);
  const header = page.getByRole("banner").first();

  await header.dispatchEvent("dragover", { dataTransfer });
  await expect(page.getByText("Upload one PDF at a time")).toBeVisible();

  await header.dispatchEvent("drop", { dataTransfer });
  await expect(page.getByText("Upload failed: Upload one PDF at a time")).toBeVisible();

  expect(await findUploads(team.id)).toHaveLength(0);
});

test("[DOCUMENTS]: a dragged file that isn't a PDF is refused", async ({ page }) => {
  const { team } = await openDocuments(page);
  const dataTransfer = await dragFiles(page, [{ name: "photo.png", type: "image/png" }]);
  const header = page.getByRole("banner").first();

  await header.dispatchEvent("dragover", { dataTransfer });
  await expect(page.getByText("Only PDF files can be uploaded here")).toBeVisible();

  await header.dispatchEvent("drop", { dataTransfer });
  await expect(page.getByText("Upload failed: Only PDF files are allowed")).toBeVisible();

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
  await expect(page).toHaveURL(/\/esignature$/);
  expect(await findUploads(team.id)).toHaveLength(0);
});
