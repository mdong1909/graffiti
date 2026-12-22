import path from "node:path";

// Override when port 3000 already serves another checkout: `reuseExistingServer` would test that one.
export const E2E_PORT = Number(process.env.E2E_PORT ?? 3000);
export const E2E_BASE_URL = `http://localhost:${E2E_PORT}`;

// Local Postgres from `docker/development/compose.yml`.
export const E2E_DEFAULT_DATABASE_URL = "postgres://documenso:password@127.0.0.1:54320/documenso";

export const APP_DIR = path.join(import.meta.dirname, "../../../../apps/graffiti");

/** The stand-in for an organisation's identity provider (`oidc-provider.ts`). */
export const OIDC_PROVIDER_PORT = E2E_PORT + 1000;
export const OIDC_PROVIDER_URL = `http://localhost:${OIDC_PROVIDER_PORT}`;
