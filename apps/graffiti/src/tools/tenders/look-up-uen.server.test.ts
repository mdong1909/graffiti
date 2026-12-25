import { describe, expect, it, vi } from "vite-plus/test";

import { lookUpUen } from "./look-up-uen.server";

const answerWith = (body: unknown, status = 200) => {
  const register = vi.fn(async (_url: URL) => Response.json(body, { status }));

  vi.stubGlobal("fetch", register);

  return register;
};

const record = (status: string) => ({
  success: true,
  result: { records: [{ entity_name: "UP EXAMPLE PTE. LTD.", uen_status_desc: status }] },
});

describe("lookUpUen", () => {
  it("gives the registered name and whether the company still is", async () => {
    const register = answerWith(record("Registered"));

    expect(await lookUpUen("201912345K")).toEqual({
      acraStatus: "registered",
      acraName: "UP EXAMPLE PTE. LTD.",
    });
    expect(register.mock.calls[0][0].searchParams.get("filters")).toBe('{"uen":"201912345K"}');

    answerWith(record("Deregistered"));

    expect(await lookUpUen("201912345K")).toMatchObject({ acraStatus: "deregistered" });
  });

  it("says when nobody has the number", async () => {
    answerWith({ success: true, result: { records: [] } });

    expect(await lookUpUen("201912345K")).toEqual({ acraStatus: "not-found", acraName: null });
  });

  it("says nothing, rather than not found, when the register is busy, broken or down", async () => {
    answerWith({ code: 429 }, 429);
    expect(await lookUpUen("201912345K")).toBeNull();

    answerWith({ success: false });
    expect(await lookUpUen("201912345K")).toBeNull();

    vi.stubGlobal("fetch", async () => await Promise.reject(new TypeError("down")));
    expect(await lookUpUen("201912345K")).toBeNull();
  });
});
