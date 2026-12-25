import { describe, expect, it } from "vite-plus/test";

import { clockCookie, readClockCookie } from "./time.ts";

describe("readClockCookie", () => {
  it("reads the zone the browser saved", () => {
    const [saved] = clockCookie("clock", { timeZone: "Asia/Singapore" }).split(";");

    expect(readClockCookie(`theme=dark; ${saved}`, "clock")).toEqual({
      timeZone: "Asia/Singapore",
    });
  });

  it("goes by the fallback when there is no cookie, or one that names no zone", () => {
    const fallback = { timeZone: "Asia/Singapore" };

    expect(readClockCookie(undefined, "clock", "Asia/Singapore")).toEqual(fallback);
    expect(readClockCookie("clock=Nowhere%2FLand", "clock", "Asia/Singapore")).toEqual(fallback);
    expect(readClockCookie("clock=%E0%A4%A", "clock", "Asia/Singapore")).toEqual(fallback);
  });
});
