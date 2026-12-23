import "../src/server/setup";
import { alphaid } from "@graffiti/shared/id.ts";
import { defineMiddleware } from "void";
import { env } from "void/env";

import { withAppDirectives } from "../src/server/content-policy";
import { readRequestInfo } from "../src/server/request-metadata";
import { setPageNonce, setRequestInfo } from "../src/server/request-state";
import { applyWorkerBindings } from "../src/server/runtime-bindings";

// Runs first: everything after it relies on the package setup and the per-request state set here.
export default defineMiddleware(async (c, next) => {
  applyWorkerBindings(c.env);

  setRequestInfo(readRequestInfo(c.req.raw.headers, alphaid));

  const nonce: unknown = c.get("secureHeadersNonce");

  setPageNonce(typeof nonce === "string" ? nonce : undefined);

  // Void sends the policy (`csp` in `void.config.ts`) with a nonce on every HTML response.
  const csp = c.get("csp");

  if (csp) {
    c.set("csp", {
      ...csp,
      directives: withAppDirectives(csp.directives, {
        hasTurnstile: Boolean(env.VITE_TURNSTILE_SITE_KEY),
      }),
    });
  }

  await next();
});
