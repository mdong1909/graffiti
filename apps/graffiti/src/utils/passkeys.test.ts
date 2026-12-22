import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { listUserPasskeys } from "./passkeys";

describe("listUserPasskeys", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("normalises ids to numbers and missing names to null", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json([{ id: "7", name: "Laptop" }, { id: 8 }])),
    );

    await expect(listUserPasskeys()).resolves.toEqual([
      { id: 7, name: "Laptop" },
      { id: 8, name: null },
    ]);
  });

  it("rejects when the endpoint answers with an error status", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("nope", { status: 401 })));

    await expect(listUserPasskeys()).rejects.toThrow("Unable to load passkeys");
  });
});
