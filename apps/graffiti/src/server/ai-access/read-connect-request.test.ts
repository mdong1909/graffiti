import { describe, expect, it } from "vite-plus/test";

import { describeDestination } from "./read-connect-request";

describe("describeDestination", () => {
  it("names the website that gets the key, whatever its address claims", () => {
    expect(describeDestination("https://claude.ai/api/callback")).toBe("claude.ai");
    expect(describeDestination("https://claude.ai@evil.example/claude.ai")).toBe("evil.example");
  });

  it("says when it's an app on the person's computer, and shows any other address whole", () => {
    expect(describeDestination("http://127.0.0.1:4321/callback")).toBe("an app on this computer");
    expect(describeDestination("cursor://callback")).toBe("cursor://callback");
  });
});
