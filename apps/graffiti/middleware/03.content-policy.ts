import { defineMiddleware } from "void";

import { withAppDirectives } from "../src/server/content-policy";

// Void sends the policy (`csp` in `void.config.ts`) with a nonce on every HTML response. This adds
// the directives Graffiti needs on top of its baseline.
export default defineMiddleware(async (c, next) => {
  const csp = c.get("csp");

  if (csp) {
    c.set("csp", {
      ...csp,
      directives: withAppDirectives(csp.directives),
    });
  }

  await next();
});
