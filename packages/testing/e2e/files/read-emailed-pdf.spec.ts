import fs from "node:fs";
import path from "node:path";

import { db } from "@db/client";
import { fileVersions } from "@db/schema/index";
import { seedUser } from "@db/seed/users";
import { createFileDownloadToken } from "@graffiti/server/storage/file-download-token.ts";
import { setConfigSource } from "@graffiti/shared/utils/config.ts";
import { eq } from "drizzle-orm";

import { apiSignin } from "../fixtures/authentication";
import { E2E_BASE_URL, REPO_DIR } from "../fixtures/dev-server";
import { expect, test } from "../fixtures/test";

// Opened as the server's browser opens it, without the daily job, which would read the files of every other test too.
test("[FILES]: a link to one PDF has a browser with no session read it, and a wrong link reads nothing", async ({
  page,
  browser,
}) => {
  setConfigSource(() => ({
    APP_URL: E2E_BASE_URL,
    ENCRYPTION_SECONDARY_KEY: process.env.ENCRYPTION_SECONDARY_KEY,
  }));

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
  const [version] = await db.select().from(fileVersions).where(eq(fileVersions.fileId, id));
  const token = createFileDownloadToken({ key: version?.storageKey ?? "", now: Date.now() });

  const context = await browser.newContext({ storageState: undefined });
  const reader = await context.newPage();

  expect((await reader.goto(`/read-pdf/${token.slice(0, -4)}beef`))?.status()).toBe(404);

  await reader.goto(`/read-pdf/${token}`);

  const read = reader.locator("#read-pdf");

  await expect(read).toContainText("Signature Tests", { timeout: 30_000 });
  expect(JSON.parse((await read.textContent()) ?? "")).toMatchObject({
    preview: expect.stringMatching(/^\/9j\//),
    sample: expect.stringContaining("A PDF with 7 pages"),
  });

  await context.close();
});
