import { uploadSeedStorageObjects } from "@db/seed/storage-objects";
import type { Page } from "@playwright/test";
import { chromium } from "@playwright/test";

import { apiSignin } from "./authentication";
import { E2E_BASE_URL } from "./dev-server";

const globalSetup = async () => {
  await uploadSeedFiles();
  await warmUpDevServer();
};

// The dev server uploads these as it starts, but does not wait for them before it answers. Specs need them
// there, so upload them again and wait.
const uploadSeedFiles = async () => {
  const trustedKey = process.env.AUTH_TRUSTED_KEY;

  if (!trustedKey) {
    throw new Error(
      "AUTH_TRUSTED_KEY must be set in apps/graffiti/.env to upload the seeded files.",
    );
  }

  await uploadSeedStorageObjects({
    baseUrl: E2E_BASE_URL,
    trustedKey,
  });
};

// `vp dev` transforms each module on its first request. On a CI runner, a cold page took 30s to load
// its modules while every worker asked at once, which outran the hydration wait in `fixtures/test.ts`.
// Loading a signed-out and a signed-in page once here fills the transform cache before workers start.
const WARM_UP_TIMEOUT = 180_000;

const warmUpDevServer = async () => {
  const browser = await chromium.launch();

  try {
    const page = await browser.newPage();

    await page.goto(`${E2E_BASE_URL}/signin`, { timeout: WARM_UP_TIMEOUT });
    await waitForHydration(page);

    await apiSignin({ page });
    await waitForHydration(page);
  } finally {
    await browser.close();
  }
};

const waitForHydration = async (page: Page) => {
  await page.waitForFunction(
    () => document.documentElement.dataset.hydrated === "true",
    undefined,
    {
      timeout: WARM_UP_TIMEOUT,
    },
  );
};

export default globalSetup;
