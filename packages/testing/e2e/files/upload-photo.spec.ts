import { seedUser } from "@db/seed/users";

import { apiSignin } from "../fixtures/authentication";
import { waitForHydration } from "../fixtures/hydration";
import { expect, test } from "../fixtures/test";
import type { Page } from "../fixtures/test";

/** A JPEG as a phone writes one: `Exif` with a GPS position in it, right after the first two bytes. */
const takePhoto = async (page: Page) => {
  const jpeg = Buffer.from(
    await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");

      canvas.width = 600;
      canvas.height = 400;

      if (context) {
        context.fillStyle = "teal";
        context.fillRect(0, 0, 600, 400);
      }

      return canvas.toDataURL("image/jpeg").split(",")[1];
    }),
    "base64",
  );

  // Big-endian TIFF: one entry pointing at the GPS directory, whose one entry says "N" for north, then a note.
  const exif = Buffer.concat([
    Buffer.from("Exif\0\0MM\0*\0\0\0\b", "latin1"),
    Buffer.from("0001" + "8825" + "0004" + "00000001" + "0000001a" + "00000000", "hex"),
    Buffer.from("0001" + "0001" + "0002" + "00000002" + "4e000000" + "00000000", "hex"),
    Buffer.from("GPS 1.3521,103.8198"),
  ]);
  const length = Buffer.alloc(2);

  length.writeUInt16BE(exif.length + 2);

  return Buffer.concat([
    jpeg.subarray(0, 2),
    Buffer.from([0xff, 0xe1]),
    length,
    exif,
    jpeg.subarray(2),
  ]);
};

test("[FILES]: a photo is uploaded without where it was taken, and opens in the panel", async ({
  page,
}) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/files" });
  await waitForHydration(page, "main h1");

  const photo = await takePhoto(page);

  expect(photo.includes("GPS 1.3521")).toBe(true);

  await page.locator('input[type="file"]').first().setInputFiles({
    name: "Leak at B2.jpg",
    mimeType: "image/jpeg",
    buffer: photo,
  });

  await page.getByRole("article", { name: "Leak at B2" }).click();

  const panel = page.getByRole("dialog", { name: "Leak at B2" });
  const shown = panel.getByRole("img", { name: "Leak at B2" });

  await expect(shown).toBeVisible();
  await expect
    .poll(async () => await shown.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBe(600);

  const opened = await page.request.get((await shown.getAttribute("src")) ?? "");

  expect(opened.headers()["content-disposition"]).toBe('attachment; filename="Leak at B2.jpg"');

  const href = await panel.getByRole("link", { name: "Download" }).getAttribute("href");
  const download = await page.request.get(href ?? "");
  const body = await download.body();

  expect(download.headers()["content-type"]).toBe("image/jpeg");
  expect(download.headers()["content-disposition"]).toBe('attachment; filename="Leak at B2.jpg"');
  expect(body.includes("GPS")).toBe(false);
  expect(body.includes("Exif")).toBe(false);
});

test("[FILES]: a web page named as a photo is refused", async ({ page }) => {
  const { user } = await seedUser();

  await apiSignin({ page, email: user.email, redirectPath: "/files" });
  await waitForHydration(page, "main h1");

  await page
    .locator('input[type="file"]')
    .first()
    .setInputFiles({
      name: "photo.jpg",
      mimeType: "image/jpeg",
      buffer: Buffer.from("<!doctype html><script>alert(1)</script>"),
    });

  await expect(page.getByText("Only PDFs and photos can be uploaded")).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
});
