import { existsSync } from "node:fs";

import { defineSeed } from "void/seed";

import { closeNodeDb } from "./client";
import { seedDatabase as seedInitialData } from "./seed/initial-seed";
import { seedDatabase as seedMediumAccount } from "./seed/medium-account-seed";
import { seedReferenceData } from "./seed/reference-data";

// The seeds write through `db/client.ts`, the same client the E2E helpers use, which reads
// `DATABASE_URL` from the process environment. `void db seed` reads `.env` for its own reset but
// does not put it there, so load it here; a value already set (Playwright, CI) wins.
export default defineSeed(async () => {
  if (existsSync(".env")) {
    process.loadEnvFile(".env");
  }

  try {
    await seedReferenceData();
    await seedInitialData();

    if (process.env.SKIP_MEDIUM_ACCOUNT_SEED !== "true") {
      await seedMediumAccount();
    }
  } finally {
    // An idle connection keeps the process, and an E2E run waiting for it, alive for another ten seconds.
    await closeNodeDb();
  }
});
