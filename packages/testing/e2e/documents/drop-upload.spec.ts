import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { files, fileVersions } from "@db/schema/index";
import { seedFile } from "@db/seed/files";
import { seedUser } from "@db/seed/users";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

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
      sampleKey: fileVersions.sampleKey,
    })
    .from(files)
    .innerJoin(fileVersions, eq(fileVersions.fileId, files.id))
    .where(eq(files.teamId, teamId))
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
    },
  ]);

  await page.getByRole("link", { name: "Show files" }).click();
  await expect(page.getByRole("article", { name: "lease" })).toBeVisible();
});

test("[DOCUMENTS]: a PDF dropped while a file is open is uploaded, and the file stays open", async ({
  page,
}) => {
  const { team } = await openDocuments(page);

  await seedFile({ teamId: team.id, name: "Lift contract" });
  await page.reload();
  await waitForHydration(page, "main h1");
  await page.getByRole("article", { name: "Lift contract" }).click();

  const panel = page.getByRole("dialog", { name: "Lift contract" });
  const dataTransfer = await dragFiles(page, [{ name: "lease.pdf", type: "application/pdf" }]);

  await panel.dispatchEvent("dragover", { dataTransfer });
  await panel.dispatchEvent("drop", { dataTransfer });
  await expect(page.getByText("1 file uploaded")).toBeVisible();
  await page.getByRole("button", { name: "Dismiss" }).click();

  await expect(page.getByText("1 file uploaded")).toHaveCount(0);
  await expect(panel).toBeVisible();
  await expect(page.getByRole("article", { name: "lease" })).toBeVisible();
});
