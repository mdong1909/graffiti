import { existsSync } from "node:fs";
import path from "node:path";

export const REPO_DIR = path.join(import.meta.dirname, "../../../..");
export const APP_DIR = path.join(REPO_DIR, "apps/graffiti");

// The app's own `.env`, the one Void reads, so the helpers and the dev server see the same values, and
// a worktree's `E2E_PORT` applies below. A value already in the shell wins: `loadEnvFile` overwrites nothing.
const envFile = path.join(APP_DIR, ".env");

if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

// Override when port 3000 already serves another checkout: `reuseExistingServer` would test that one.
export const E2E_PORT = Number(process.env.E2E_PORT ?? 3000);
export const E2E_BASE_URL = `http://localhost:${E2E_PORT}`;

/** The stand-in for an organisation's identity provider (`oidc-provider.ts`). */
export const OIDC_PROVIDER_PORT = E2E_PORT + 1000;
export const OIDC_PROVIDER_URL = `http://localhost:${OIDC_PROVIDER_PORT}`;
/** Stands in for ACRA's register, on the same test server. */
export const ACRA_REGISTER_URL = `${OIDC_PROVIDER_URL}/acra`;
