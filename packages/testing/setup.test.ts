import { describe, expect, it, vi } from "vite-plus/test";

describe("setup", () => {
  it("makes fetch reject, naming the URL", async () => {
    await expect(fetch("https://example.com/api")).rejects.toThrow("fetch https://example.com/api");
  });

  it("lets a test stub fetch", async () => {
    vi.stubGlobal("fetch", async () => new Response("stubbed"));

    const response = await fetch("https://example.com/api");

    expect(await response.text()).toBe("stubbed");
  });

  it("puts the rejecting fetch back after a stub", async () => {
    await expect(fetch("https://example.com/api")).rejects.toThrow(
      "Unit tests don't reach the network",
    );
  });
});
