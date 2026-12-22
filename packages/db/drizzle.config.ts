import { existsSync } from "node:fs";

import { defineConfig } from "drizzle-kit";

// drizzle-kit is not run through `tsx --env-file`, so it loads the app's `.env` itself.
if (existsSync("../../apps/graffiti/.env")) {
  process.loadEnvFile("../../apps/graffiti/.env");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema/index.ts",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
});
