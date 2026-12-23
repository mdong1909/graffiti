import { describe, expect, it } from "vite-plus/test";

import { applyDocumentsSearchParams, parseDocumentsSearchParams } from "./documents-search-params";

describe("parseDocumentsSearchParams", () => {
  it("reads every documents filter from the URL", () => {
    const params = parseDocumentsSearchParams(
      new URLSearchParams(
        "status=PENDING&period=14d&senderIds=1,2&page=3&perPage=25&query=nda&sortBy=title&sortDirection=asc",
      ),
    );

    expect(params).toEqual({
      status: "PENDING",
      period: "14d",
      senderIds: [1, 2],
      page: 3,
      perPage: 25,
      query: "nda",
      sortBy: "title",
      sortDirection: "asc",
    });
  });

  it("treats unknown or malformed values as absent", () => {
    const params = parseDocumentsSearchParams(
      new URLSearchParams(
        "status=BOGUS&period=90d&senderIds=a,b&page=two&perPage=&query=&sortBy=password&sortDirection=up",
      ),
    );

    expect(params).toEqual({
      status: null,
      period: null,
      senderIds: null,
      page: null,
      perPage: null,
      query: null,
      sortBy: null,
      sortDirection: null,
    });
  });
});

describe("applyDocumentsSearchParams", () => {
  it("removes a key set to null and keeps the others", () => {
    const next = applyDocumentsSearchParams(new URLSearchParams("status=PENDING&page=4&other=x"), {
      page: null,
      period: "7d",
    });

    expect(next.toString()).toBe("status=PENDING&other=x&period=7d");
  });

  it("writes sender ids comma separated and drops an empty list", () => {
    const withSenders = applyDocumentsSearchParams(new URLSearchParams(), { senderIds: [3, 4] });

    expect(withSenders.get("senderIds")).toBe("3,4");
    expect(applyDocumentsSearchParams(withSenders, { senderIds: [] }).has("senderIds")).toBe(false);
  });
});
