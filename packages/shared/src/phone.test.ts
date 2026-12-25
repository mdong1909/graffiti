import { describe, expect, it } from "vite-plus/test";

import { formatPhone, formatPhoneText, getPhoneError, parsePhone, readPhone } from "./phone";

describe("parsePhone", () => {
  it("spaces a number for the country already picked and drops extra digits", () => {
    expect(parsePhone("0000-00019", "SG")).toEqual({ countryId: "SG", number: "0000 0001" });
  });

  it("switches country when the pasted number has its own code", () => {
    expect(parsePhone("+852 0000 0001", "SG")).toEqual({ countryId: "HK", number: "0000 0001" });
  });

  it("drops the 0 dialled inside a country", () => {
    const expected = { countryId: "GB", number: "2000 000000" };

    expect(parsePhone("02000000000", "GB")).toEqual(expected);
    expect(parsePhone("+44 (0)2000 000000", "SG")).toEqual(expected);
  });

  it("keeps the picked country when the code isn’t one we list", () => {
    expect(parsePhone("+999 1", "MY").countryId).toBe("MY");
  });
});

describe("getPhoneError", () => {
  it("counts digits where every number is the same length", () => {
    expect(getPhoneError({ countryId: "SG", number: "0000 000" })).toBe("7 of 8 digits");
  });

  it("accepts any length a country allows", () => {
    expect(getPhoneError({ countryId: "MY", number: "00 0000 000" })).toBeUndefined();
    expect(getPhoneError({ countryId: "MY", number: "00 000" })).toBe(
      "Too short for a number in Malaysia",
    );
  });

  it("says nothing about an empty number", () => {
    expect(getPhoneError({ countryId: "SG", number: "" })).toBeUndefined();
  });
});

describe("formatPhone", () => {
  it("is read back as the same number, spaced for its country", () => {
    const phone = { countryId: "GB", number: "2000 000000" };

    expect(formatPhone(phone)).toBe("+442000000000");
    expect(readPhone("+442000000000")).toEqual(phone);
    expect(formatPhoneText("+442000000000")).toBe("+44 2000 000000");
  });
});
