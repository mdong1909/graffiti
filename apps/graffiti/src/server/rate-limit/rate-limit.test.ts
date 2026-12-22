import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";

import { createTestDb } from "../../../db/testing/test-db";
import { createRateLimit } from "./rate-limit";

let testDb: Awaited<ReturnType<typeof createTestDb>>;

beforeAll(async () => {
  testDb = await createTestDb();
});

afterAll(async () => {
  await testDb.dispose();
});

describe("createRateLimit", () => {
  it("limits each address on its own", async () => {
    const limit = createRateLimit({ action: "test.address", max: 1, window: "1d" });

    expect((await limit.check({ ip: "203.0.113.7" })).isLimited).toBe(false);
    expect((await limit.check({ ip: "203.0.113.7" })).isLimited).toBe(true);
    expect((await limit.check({ ip: "203.0.113.8" })).isLimited).toBe(false);
  });

  it("does not make callers without a known address share one limit", async () => {
    const limit = createRateLimit({ action: "test.unknown", max: 1, globalMax: 1, window: "1d" });

    expect((await limit.check({ ip: undefined, identifier: "first" })).isLimited).toBe(false);
    expect((await limit.check({ ip: undefined, identifier: "second" })).isLimited).toBe(false);
    expect((await limit.check({ ip: undefined })).isLimited).toBe(false);
  });

  it("still limits a person whose address is unknown", async () => {
    const limit = createRateLimit({ action: "test.person", max: 1, globalMax: 9, window: "1d" });

    await limit.check({ ip: undefined, identifier: "first" });

    expect((await limit.check({ ip: undefined, identifier: "first" })).isLimited).toBe(true);
  });
});
