import type { BrowserCommand } from "vite-plus/test/node";

/**
 * Playwright's mouse for a test in Chromium, which can only click and drag elements by itself. Called through
 * `mouse.ts`. A test's page is in an iframe, so its own coordinates are moved by where that sits.
 */
const mouseMove: BrowserCommand<[x: number, y: number, steps: number]> = async (
  { page, iframe },
  x,
  y,
  steps,
) => {
  const frame = await iframe.owner().boundingBox();

  await page.mouse.move((frame?.x ?? 0) + x, (frame?.y ?? 0) + y, { steps });
};

const mouseDown: BrowserCommand<[]> = async ({ page }) => {
  await page.mouse.down();
};

const mouseUp: BrowserCommand<[]> = async ({ page }) => {
  await page.mouse.up();
};

export const mouseCommands = { mouseMove, mouseDown, mouseUp };
