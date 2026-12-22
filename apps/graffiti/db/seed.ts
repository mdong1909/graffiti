import { existsSync } from "node:fs";

import { seedDatabase as seedInitialData } from "@graffiti/db/seed/initial-seed";
import { seedDatabase as seedMediumAccount } from "@graffiti/db/seed/medium-account-seed";
import { seedReferenceData } from "@graffiti/db/seed/reference-data";
import { defineSeed } from "void/seed";

import { seedDeletedServiceAccount } from "./service-accounts-seed";

// The seeds write through `@graffiti/db/node`, the same client the E2E helpers use, which reads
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
