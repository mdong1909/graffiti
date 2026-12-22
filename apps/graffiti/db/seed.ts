import { existsSync } from "node:fs";

import { defineSeed } from "void/seed";

import { seedDatabase as seedInitialData } from "./seed/initial-seed";
import { seedDatabase as seedMediumAccount } from "./seed/medium-account-seed";
import { seedReferenceData } from "./seed/reference-data";
import { seedDeletedServiceAccount } from "./service-accounts-seed";

// The seeds write through `db/client.ts`, the same client the E2E helpers use, which reads
// `DATABASE_URL` from the process environment. `void db seed` reads `.env` for its own reset but
// does not put it there, so load it here; a value already set (Playwright, CI) wins.
export default defineSeed(async () => {
  if (existsSync(".env")) {
    process.loadEnvFile(".env");
  }

  await seedReferenceData();
  await seedInitialData();
  await seedMediumAccount();
  await seedDeletedServiceAccount();
});
