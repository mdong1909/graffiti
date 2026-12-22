import { describe, expect, it } from "vite-plus/test";

import { toSinkArguments } from "./logger.ts";

describe("toSinkArguments", () => {
  it("splits an object and a message into message and fields", () => {
    expect(toSinkArguments([{ userId: 1 }, "saved"])).toEqual({
      message: "saved",
      fields: { userId: 1 },
    });
  });

  it("keeps a message-only call and files extra arguments under args", () => {
    expect(toSinkArguments(["started"])).toEqual({ message: "started", fields: {} });
    expect(toSinkArguments(["started", 5, "x"])).toEqual({
      message: "started",
      fields: { args: [5, "x"] },
    });
  });

  it("lets call fields override child bindings and keeps the rest", () => {
    expect(toSinkArguments([{ a: 2 }, "m"], { a: 1, jobId: "j" })).toEqual({
      message: "m",
      fields: { a: 2, jobId: "j" },
    });
  });

  it("serialises errors so they survive JSON output", () => {
    const error = new Error("boom");

    const fromBare = toSinkArguments([error]);
    const fromField = toSinkArguments([{ err: error }, "failed"]);

    expect(fromBare.message).toBe("boom");
    expect(fromBare.fields).toMatchObject({ err: { name: "Error", message: "boom" } });
    expect(fromField.fields).toMatchObject({ err: { name: "Error", message: "boom" } });
  });

  it("falls back to a generic message for an object without one", () => {
    expect(toSinkArguments([{ input: { id: 1 } }]).message).toBe("log");
  });
});
