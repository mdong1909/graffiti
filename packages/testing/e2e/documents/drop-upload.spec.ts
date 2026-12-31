import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { files, fileVersions } from "@db/schema/index";
import { seedUser } from "@db/seed/users";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

type DroppedFile = {
  name: string;
  type: string;
  /** Its contents, when it isn't a PDF. */
  text?: string;
};

const examplePdf = fs
  .readFileSync(path.join(import.meta.dirname, "../../../../assets/example.pdf"))
  .toString("base64");

const findUploadNames = async (estateId: number) =>
  (await findUploads(estateId)).map(({ name }) => name);

const dragFiles = async (page: Page, files: Array<DroppedFile>) =>
  await page.evaluateHandle(
    ({ files, content }) => {
      const bytes = Uint8Array.from(atob(content), (char) => char.charCodeAt(0));
      const transfer = new DataTransfer();

      for (const { name, type, text } of files) {
        transfer.items.add(new File([text ?? bytes], name, { type }));
      }

      return transfer;
    },
    { files, content: examplePdf },
  );

const findUploads = async (estateId: number) =>
  await db
    .select({
      name: files.name,
      previewKey: fileVersions.previewKey,
      sampleKey: fileVersions.sampleKey,
      text: fileVersions.text,
    })
    .from(files)
    .innerJoin(fileVersions, eq(fileVersions.fileId, files.id))
    .where(eq(files.estateId, estateId))
    .orderBy(files.name);

test("[DOCUMENTS]: a PDF dropped away from the files page becomes a file, and the notice leads to it", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/settings" });
  await waitForHydration(page, "main h1");

  const dataTransfer = await dragFiles(page, [{ name: "lease.pdf", type: "application/pdf" }]);

  await page.getByRole("main").dispatchEvent("dragover", { dataTransfer });
  await expect(page.getByText("Drop to upload 1 file")).toBeVisible();
  await page.getByRole("main").dispatchEvent("drop", { dataTransfer });

  await expect(page.getByText("1 file uploaded")).toBeVisible();
  expect(await findUploads(team.id)).toEqual([
    {
      name: "lease",
      previewKey: expect.stringContaining("preview.webp"),
      sampleKey: expect.stringContaining("sample.json"),
      text: expect.stringMatching(/\w{3,}/),
    },
  ]);

  await page.getByRole("link", { name: "Show files" }).click();
  await expect(page.getByRole("article", { name: "lease" })).toBeVisible();
});

test("[DOCUMENTS]: a file of the wrong type dropped with a PDF is refused by name, and the PDF is uploaded", async ({
  page,
}) => {
  const { user, team } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/settings" });
  await waitForHydration(page, "main h1");

  const dataTransfer = await dragFiles(page, [
    { name: "tour.mp4", type: "video/mp4", text: "not a PDF" },
    { name: "lease.pdf", type: "application/pdf" },
  ]);

  await page.getByRole("main").dispatchEvent("dragover", { dataTransfer });
  await expect(page.getByText("Drop to upload 1 file")).toBeVisible();
  await page.getByRole("main").dispatchEvent("drop", { dataTransfer });

  await expect(page.getByText("Couldn’t upload 1 of 2 files")).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "tour.mp4" })).toContainText(
    "Only PDFs and photos can be uploaded",
  );
  expect(await findUploadNames(team.id)).toEqual(["lease"]);
});
