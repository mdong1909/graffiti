import { setEmailSender } from "@graffiti/email/mailer";
import { setHarfbuzzWasm } from "@graffiti/pdf-canvas/src/fonts";
import { setClefFlash } from "@graffiti/server/ai/clef-flash.ts";
import { setGemma } from "@graffiti/server/ai/gemma.ts";
import { setWhisper } from "@graffiti/server/ai/whisper.ts";
import { setDevAuthSecret } from "@graffiti/server/auth/auth-secret.ts";
import { setWebpCodec } from "@graffiti/server/images/crop-webp.ts";
import { setSiteSettingsCache } from "@graffiti/server/site-settings/cache.ts";
import { setStorageProvider } from "@graffiti/server/upload/providers/index.ts";
import { setConfigSource } from "@graffiti/shared/utils/config.ts";
import { setLogSink } from "@graffiti/shared/utils/logger.ts";
import { setDevCertificateLoader } from "@graffiti/signing/transports/local";
import type { NodePgClient } from "drizzle-orm/node-postgres";
import harfbuzzWasm from "harfbuzzjs/dist/harfbuzz.wasm?module";
import { ai } from "void/ai";
import { db } from "void/db";
import { sendEmail } from "void/email";
import { env } from "void/env";
import { logger } from "void/log";

import { setDbConnectionProvider } from "../../db/client";
import { jobs } from "./jobs/client";
import { voidJobProvider } from "./jobs/void-job-provider";
import { r2StorageProvider } from "./r2-storage-provider";
import { setRateLimitBypass } from "./rate-limit/rate-limit";
import { kvSiteSettingsCache } from "./site-settings-cache";

// Packages never import `void/*` (its types pull Worker globals into every package program), so the
// app hands them the real implementations here, once per isolate. Request middleware imports this,
// and so must every workflow and cron entry, since those never pass through middleware. All of it loads
// each time a Worker starts, while someone waits for a page, so what it imports loads large libraries on first use.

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

// Workers AI has no local version, so in development each upload would go to someone's Cloudflare account.
setClefFlash({
  isOn: () => !import.meta.env.DEV || env.CATEGORIZE_UPLOADS_IN_DEV,
  run: async (request) => JSON.stringify(await ai.run("@cf/cloudflare/clef-flash", request)),
});

setGemma({
  isOn: () => !import.meta.env.DEV || env.DRAFT_ISSUES_IN_DEV,
  run: async (request, signal) =>
    JSON.stringify(await ai.run("@cf/google/gemma-4-26b-a4b-it", request, { signal })),
});

setWhisper({
  isOn: () => !import.meta.env.DEV || env.TRANSCRIBE_IN_DEV,
  run: async (request, signal) =>
    JSON.stringify(await ai.run("@cf/openai/whisper-large-v3-turbo", request, { signal })),
});

setHarfbuzzWasm(harfbuzzWasm);

setWebpCodec(async () => {
  const [decoder, encoder] = await Promise.all([
    import("@jsquash/webp/codec/dec/webp_dec.wasm?module"),
    import("@jsquash/webp/codec/enc/webp_enc_simd.wasm?module"),
  ]);

  return { decoder: decoder.default, encoder: encoder.default };
});

setSiteSettingsCache(kvSiteSettingsCache);

// Read per check: Worker env is only available inside a request. A build drops the flag, so
// production can never skip the limiter whatever its env says.
setRateLimitBypass(() => import.meta.env.DEV && env.DANGEROUS_BYPASS_RATE_LIMITS);

// Vite turns `import.meta.env.DEV` into `false` in a build and drops the example certificate.
if (import.meta.env.DEV) {
  // Void signs Better Auth with this secret in `void dev` when BETTER_AUTH_SECRET is unset.
  setDevAuthSecret("void-dev-better-auth-secret-1234567890");

  setDevCertificateLoader(async () => {
    const { loadDevCertificate } = await import("@graffiti/signing/transports/dev-certificate");

    return await loadDevCertificate();
  });
}
