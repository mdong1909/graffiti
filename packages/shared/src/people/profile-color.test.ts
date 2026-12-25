import { describe, expect, it } from "vite-plus/test";

import {
  PROFILE_COLOR_SWATCHES,
  defaultProfileColor,
  profileColor,
  profileColorSchema,
  randomProfileColor,
} from "./profile-color.ts";

describe("profileColorSchema", () => {
  it("accepts six-digit hex colors and stores them lowercase", () => {
    expect(profileColorSchema.parse("#A800C2")).toBe("#a800c2");
    expect(profileColorSchema.parse("  #1c7ed6 ")).toBe("#1c7ed6");
  });

  it("rejects short hex, names, other formats and markup", () => {
    for (const input of ["#abc", "red", "rgb(0, 0, 0)", "a800c2", "#a800c2ff", "#a800c2;x", ""]) {
      expect(profileColorSchema.safeParse(input).success).toBe(false);
    }
  });
});

describe("defaultProfileColor", () => {
  it("is one of the swatches", () => {
    for (const username of ["jdoe", "cpojer", "a", "someone-with-a-long-name"]) {
      expect(PROFILE_COLOR_SWATCHES).toContain(defaultProfileColor(username));
    }
  });

  it("is the same every time for the same username, whatever its case", () => {
    expect(defaultProfileColor("jdoe")).toBe(defaultProfileColor("jdoe"));
    expect(defaultProfileColor("JDoe")).toBe(defaultProfileColor("jdoe"));
  });

  it("spreads usernames across the swatches", () => {
    const used = new Set(Array.from({ length: 200 }, (_, i) => defaultProfileColor(`user${i}`)));
    expect(used.size).toBe(PROFILE_COLOR_SWATCHES.length);
  });
});

describe("profileColor", () => {
  it("uses the stored color when it's valid", () => {
    expect(profileColor("#3B5BDB", "jdoe")).toBe("#3b5bdb");
  });

  it("falls back to the username's default when nothing is stored", () => {
    expect(profileColor(undefined, "jdoe")).toBe(defaultProfileColor("jdoe"));
    expect(profileColor(null, "jdoe")).toBe(defaultProfileColor("jdoe"));
  });

  it("falls back to the default when the stored value no longer fits the schema", () => {
    expect(profileColor("tomato", "jdoe")).toBe(defaultProfileColor("jdoe"));
    expect(profileColor(42, "jdoe")).toBe(defaultProfileColor("jdoe"));
  });
});

describe("randomProfileColor", () => {
  it("makes a color the schema accepts, at the ends of every range", () => {
    for (const value of [0, 0.25, 0.5, 0.999]) {
      const color = randomProfileColor(() => value);
      expect(profileColorSchema.parse(color)).toBe(color);
    }
  });

  it("turns the hue with the first number", () => {
    expect(randomProfileColor(() => 0)).toBe("#ab2b2b");
    expect(randomProfileColor(sequence([1 / 3, 0, 0]))).toBe("#2bab2b");
  });
});

function sequence(values: Array<number>) {
  let index = 0;
  return () => {
    const value = values[index++ % values.length];
    if (value === undefined) {
      throw new Error("A sequence needs at least one value");
    }
    return value;
  };
}
