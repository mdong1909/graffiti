import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { fileVersions } from "@db/schema/index";
import { seedUser } from "@db/seed/users";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { REPO_DIR } from "../fixtures/dev-server";
import { triggerScheduled } from "../fixtures/scheduled";
import { expect, test } from "../fixtures/test";

test("[FILES]: a PDF that came without a picture, as an emailed one does, is read by the server's browser", async ({
  page,
}) => {
  test.setTimeout(90_000);

  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/files" });

  const response = await page.request.post("/api/files/upload", {
    headers: { origin: new URL(page.url()).origin },
    multipart: {
      file: {
        name: "Lift contract.pdf",
        mimeType: "application/pdf",
        buffer: fs.readFileSync(path.join(REPO_DIR, "assets/field-meta.pdf")),
      },
    },
  });
  const { id } = (await response.json()) as { id: string };

  await triggerScheduled({ cron: "11 10 * * *" });

  await expect
    .poll(
      async () => {
        const [version] = await db.select().from(fileVersions).where(eq(fileVersions.fileId, id));

        return {
          hasPreview: version?.previewKey !== null,
          hasSample: version?.sampleKey !== null,
          text: version?.text?.includes("Signature Tests"),
        };
      },
      { timeout: 60_000 },
    )
    .toEqual({ hasPreview: true, hasSample: true, text: true });

  await page.reload();

  const picture = page.getByRole("article", { name: "Lift contract" }).locator("img").first();

  await expect
    .poll(async () => await picture.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
});
