import fs from "node:fs";

import { seedUser } from "@db/seed/users";
import { PDF, PdfDict, PdfName, PdfNumber, PdfStream } from "@libpdf/core";

import { apiSignin } from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";

/** One A4 page with a gray picture on it, kept as plain pixels, that is over the 50 MB an upload may be. */
const makeLargeScan = async () => {
  const [width, height] = [7000, 8000];
  const pdf = PDF.create();
  const page = pdf.addPage({ width: 595, height: 842 });
  const scan = PdfStream.fromDict(
    {
      Type: PdfName.of("XObject"),
      Subtype: PdfName.of("Image"),
      Width: PdfNumber.of(width),
      Height: PdfNumber.of(height),
      BitsPerComponent: PdfNumber.of(8),
      ColorSpace: PdfName.of("DeviceGray"),
    },
    new Uint8Array(width * height).fill(128),
  );

  page.drawText("Lift maintenance", { x: 40, y: 400, size: 12 });
  page.getResources().set("XObject", PdfDict.of({ Scan: pdf.register(scan) }));

  return await pdf.save({ compressStreams: false });
};

test("[FILES]: a scan over the upload limit is made smaller and uploaded", async ({
  page,
}, testInfo) => {
  const { user } = await seedUser();
  const path = testInfo.outputPath("Lift contract.pdf");
  const scan = await makeLargeScan();

  expect(scan.length).toBeGreaterThan(50_000_000);
  fs.writeFileSync(path, scan);

  await apiSignin({ page, email: user.email, redirectPath: "/files" });
  await waitForHydration(page, "main h1");
  await page.locator("input[type=file]").first().setInputFiles(path);
  await page.getByRole("article", { name: "Lift contract" }).click();

  const panel = page.getByRole("dialog", { name: "Lift contract" });

  await expect(panel.locator("[data-pdf-content] img").first()).toBeVisible({ timeout: 30_000 });

  const href = await panel.getByLabel("Download").getAttribute("href");
  const stored = await (await page.request.get(href ?? "")).body();
  const pdf = await PDF.load(stored);

  expect(stored.length).toBeLessThan(1_000_000);
  expect(pdf.getPage(0)?.extractText().text).toContain("Lift maintenance");

  await panel.getByText("Details", { exact: true }).click();
  await expect(panel.getByText(/Made smaller to upload, from \d+ MB to /)).toBeVisible();
});
