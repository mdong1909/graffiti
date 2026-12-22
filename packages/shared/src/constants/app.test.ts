import { afterEach, describe, expect, it } from "vite-plus/test";

import { setConfigSource } from "../utils/config.ts";
import { getSigningReason } from "./app.ts";

describe("getSigningReason", () => {
  afterEach(() => {
    setConfigSource(() => ({}));
  });

  it("defaults to the Graffiti signing reason", () => {
    setConfigSource(() => ({}));

    expect(getSigningReason()).toBe("Signed by Graffiti");
  });

  it("uses the default for an empty signing reason", () => {
    setConfigSource(() => ({ SIGNING_REASON: "" }));

    expect(getSigningReason()).toBe("Signed by Graffiti");
  });

  it("uses the configured signing reason verbatim", () => {
    setConfigSource(() => ({ SIGNING_REASON: "Signed by Objective" }));

    expect(getSigningReason()).toBe("Signed by Objective");
  });
});
