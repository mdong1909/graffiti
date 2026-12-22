import { describe, expect, it } from "vite-plus/test";

import { withAppDirectives } from "./content-policy";

describe("withAppDirectives", () => {
  it("lets the PDF viewer start its worker and keeps the baseline directives", () => {
    expect(withAppDirectives({ scriptSrc: ["'self'"] }, { hasTurnstile: false })).toEqual({
      scriptSrc: ["'self'"],
      workerSrc: ["'self'", "blob:"],
    });
  });

  it("works when Void sent no directives", () => {
    expect(withAppDirectives(undefined, { hasTurnstile: false })).toEqual({
      workerSrc: ["'self'", "blob:"],
    });
  });

  it("allows Turnstile's frame only where Turnstile is on", () => {
    expect(withAppDirectives({}, { hasTurnstile: true }).frameSrc).toEqual([
      "'self'",
      "https://challenges.cloudflare.com",
    ]);
  });
});
