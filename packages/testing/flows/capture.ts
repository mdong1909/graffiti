import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import type { Locator, Page } from "@playwright/test";

import { REPO_DIR } from "../e2e/fixtures/dev-server";

const VIEWPORTS = {
  phone: { width: 390, height: 844 },
  desktop: { width: 1440, height: 900 },
} as const;

type ShootOptions = {
  /** What the picture is about, scrolled to the middle at each size. */
  focus?: Locator;
};

/**
 * Takes one screen of a flow at both sizes, as `apps/design/public/flows/<slug>/<file>-<device>.webp`.
 * It resizes the page rather than opening a second one, so both pictures show the same moment.
 */
export const createShoot = (slug: string) => {
  const directory = path.join(REPO_DIR, "apps/design/public/flows", slug);

  return async (page: Page, file: string, { focus }: ShootOptions = {}) => {
    await mkdir(directory, { recursive: true });

    // Desktop is last, so the flow carries on at that size.
    for (const device of ["phone", "desktop"] as const) {
      await page.setViewportSize(VIEWPORTS[device]);
      await focus?.evaluate((element) => element.scrollIntoView({ block: "center" }));

      const png = await takeSettled(page);

      await writeFile(path.join(directory, `${file}-${device}.webp`), await toWebp(page, png));
    }
  };
};

/** Shows an email's HTML the way a mail app would, on a page of its own. */
export const showEmail = async (page: Page, html: string) => {
  await page.setContent(html, { waitUntil: "load" });
};

/** Shows a CSV file as the rows and columns a spreadsheet app would. Its values can't contain commas. */
export const showCsv = async (page: Page, csv: string) => {
  const rows = csv
    .trim()
    .split("\n")
    .map((line) => `<tr><td>${line.split(",").join("</td><td>")}</td></tr>`);

  await page.setContent(
    `<meta name="viewport" content="width=device-width">
    <style>
      body { margin: 24px; font: 14px system-ui; }
      table { border-collapse: collapse; }
      td { border: 1px solid #ccc; padding: 6px 12px; }
    </style>
    <table>${rows.join("")}</table>`,
  );
};

/** An address nobody has yet, so a flow can be taken again without resetting the database. */
export const makeEmail = (name: string) => `${name}.${Date.now() % 10_000}@example.com`;

const SETTLE_INTERVAL = 150;
const SETTLE_ATTEMPTS = 40;

/** The page once it has stopped changing: placeholders gone, pictures in, and laid out for its new size. */
const takeSettled = async (page: Page) => {
  let previous: Buffer | null = null;

  for (let attempt = 0; attempt < SETTLE_ATTEMPTS; attempt += 1) {
    const current = await page.screenshot({ animations: "disabled", caret: "hide" });

    if (previous?.equals(current)) {
      return current;
    }

    previous = current;
    await page.waitForTimeout(SETTLE_INTERVAL);
  }

  throw new Error(`${page.url()} never stopped changing, so it can't be photographed`);
};

/** Playwright only writes PNG and JPEG, so a blank page in the same browser encodes it. */
const toWebp = async (page: Page, png: Buffer) => {
  const encoder = await page.context().newPage();

  try {
    const base64 = await encoder.evaluate(async (source) => {
      const image = new Image();

      image.src = `data:image/png;base64,${source}`;
      await image.decode();

      const canvas = document.createElement("canvas");

      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      canvas.getContext("2d")?.drawImage(image, 0, 0);

      return canvas.toDataURL("image/webp", 0.85).split(",")[1] ?? "";
    }, png.toString("base64"));

    return Buffer.from(base64, "base64");
  } finally {
    await encoder.close();
  }
};
