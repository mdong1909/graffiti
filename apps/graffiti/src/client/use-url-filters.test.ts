import { describe, expect, it } from "vite-plus/test";

import {
  applyUrlFilters,
  parseUrlFilters,
  urlBoolean,
  urlInteger,
  urlLiteral,
  urlString,
} from "./use-url-filters";

const parsers = {
  query: urlString,
  page: urlInteger,
  mode: urlLiteral(["ENFORCED", "MONITOR"]),
  blockedOnly: urlBoolean,
};

describe("parseUrlFilters", () => {
  it("reads each param with its parser and falls back for unknown or malformed values", () => {
    const values = parseUrlFilters(
      parsers,
      new URLSearchParams("query=acme&page=abc&mode=HACKED&blockedOnly=true"),
    );

    expect(values).toEqual({ query: "acme", page: null, mode: null, blockedOnly: true });
  });

  it("uses the defaults for an empty query string", () => {
    expect(parseUrlFilters(parsers, new URLSearchParams())).toEqual({
      query: "",
      page: null,
      mode: null,
      blockedOnly: false,
    });
  });
});

describe("applyUrlFilters", () => {
  it("writes new values, removes cleared ones and keeps params it does not own", () => {
    const next = applyUrlFilters(parsers, new URLSearchParams("query=old&page=3&claimId=abc"), {
      query: "",
      page: null,
      mode: "MONITOR",
    });

    expect(next.toString()).toBe("claimId=abc&mode=MONITOR");
  });
});
