import { describe, expect, it } from "vite-plus/test";

import { withAppDirectives } from "./content-policy";

describe("withAppDirectives", () => {
  it("lets the PDF viewer start its worker and keeps the baseline directives", () => {
    expect(withAppDirectives({ scriptSrc: ["'self'"] })).toEqual({
      scriptSrc: ["'self'"],
      workerSrc: ["'self'", "blob:"],
    });
  });

  it("works when Void sent no directives", () => {
    expect(withAppDirectives(undefined)).toEqual({ workerSrc: ["'self'", "blob:"] });
  });
});
