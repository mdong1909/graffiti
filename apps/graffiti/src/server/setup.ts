import { setDbConnectionProvider } from "@graffiti/db";
import { setEmailSender } from "@graffiti/email/mailer";
import { jobs } from "@graffiti/lib/jobs/client";
import { setRateLimitBypass } from "@graffiti/lib/server-only/rate-limit/rate-limit";
import { setSiteSettingsCache } from "@graffiti/lib/server-only/site-settings/cache";
import { setStorageProvider } from "@graffiti/lib/universal/upload/providers";
import { setDevAuthSecret } from "@graffiti/lib/utils/auth-secret";
import { setConfigSource } from "@graffiti/lib/utils/config";
import { setLogSink } from "@graffiti/lib/utils/logger";
import { setHarfbuzzWasm } from "@graffiti/pdf-canvas";
import { setDevCertificateLoader } from "@graffiti/signing/transports/local";
import type { NodePgClient } from "drizzle-orm/node-postgres";
import harfbuzzWasm from "harfbuzzjs/dist/harfbuzz.wasm?module";
import { db } from "void/db";
import { sendEmail } from "void/email";
import { env } from "void/env";
import { logger } from "void/log";

import { voidJobProvider } from "./jobs/void-job-provider";
import { r2StorageProvider } from "./r2-storage-provider";
import { kvSiteSettingsCache } from "./site-settings-cache";

// Packages never import `void/*` (its types pull Worker globals into every package program), so the
// app hands them the real implementations here, once per isolate. Request middleware imports this,
// and so must every workflow and cron entry, since those never pass through middleware.

// Packages read their settings through `getConfig()`, which calls this per read: in a Worker the
// environment only exists inside a request, so nothing may copy it at import.
setConfigSource(() => env);

// void/log has no debug level, so debug lines are dropped, as the old logger did at level `info`.
setLogSink((level, message, fields) => {
  if (level === "debug") {
    return;
  }

  logger[level](message, fields);
});

// `void/db`'s Drizzle client is built from `db/schema.ts`, which leaves out the Better Auth tables, so
// packages wrap its connection in a client built from their full schema and relations. `$client` is
// a proxy that resolves to the current request's pool, so one wrapper serves every request.
// VOID-WORKAROUND(db-client): `void/db`'s type omits drizzle's `$client`; read it once the type has it.
// oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the runtime object is drizzle's node-postgres client
const voidDb = db as typeof db & { $client: NodePgClient };

setDbConnectionProvider(() => voidDb.$client);

setEmailSender(
  async (message) => await sendEmail({ ...message, from: message.from ?? env.EMAIL_FROM }),
);

setStorageProvider(r2StorageProvider);

jobs.setProvider(voidJobProvider);

setHarfbuzzWasm(harfbuzzWasm);

setSiteSettingsCache(kvSiteSettingsCache);

// Read per check: Worker env is only available inside a request. A build drops the flag, so
// production can never skip the limiter whatever its env says.
setRateLimitBypass(() => {
  return (
    (import.meta.env.DEV || import.meta.env.MODE === "test") && env.DANGEROUS_BYPASS_RATE_LIMITS
  );
});

// Vite turns `import.meta.env.DEV` into `false` in a build and drops the example certificate.
if (import.meta.env.DEV) {
  // Void signs Better Auth with this secret in `void dev` when BETTER_AUTH_SECRET is unset.
  setDevAuthSecret("void-dev-better-auth-secret-1234567890");

  setDevCertificateLoader(async () => {
    const { loadDevCertificate } = await import("@graffiti/signing/transports/dev-certificate");

    return await loadDevCertificate();
  });
}
