import { existsSync } from "node:fs";

import { defineSeed } from "void/seed";

import { closeNodeDb } from "./client";
import { seedDemo } from "./seed/demo/demo-seed";
import { seedDatabase as seedInitialData } from "./seed/initial-seed";
import { seedDatabase as seedMediumAccount } from "./seed/medium-account-seed";
import { seedReferenceData } from "./seed/reference-data";
import { clearSeedStorageObjects } from "./seed/storage-objects";

// The seeds write through `db/client.ts`, the same client the E2E helpers use, which reads
// `DATABASE_URL` from the process environment. `void db seed` reads `.env` for its own reset but
// does not put it there, so load it here; a value already set (Playwright, CI) wins.
export default defineSeed(async () => {
  if (existsSync(".env")) {
    process.loadEnvFile(".env");
  }

  clearSeedStorageObjects();

  try {
    await seedReferenceData();
    await seedInitialData();

    if (process.env.SKIP_MEDIUM_ACCOUNT_SEED !== "true") {
      await seedMediumAccount();
    }

    // After the medium account, whose 1,000 documents would otherwise be the newest of everything.
    if (process.env.SKIP_DEMO_SEED !== "true") {
      await seedDemo();
    }
  } finally {
    // An idle connection keeps the process, and an E2E run waiting for it, alive for another ten seconds.
    await closeNodeDb();
  }
});
