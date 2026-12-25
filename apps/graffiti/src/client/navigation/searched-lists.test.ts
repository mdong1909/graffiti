import { describe, expect, it } from "vite-plus/test";

import { ADMIN_LISTS, findSearchedList, formatListSearchPath } from "./searched-lists";

describe("findSearchedList", () => {
  it("finds the list that's open, and nothing on a page of one of its rows", () => {
    expect(findSearchedList("/admin/users")?.name).toBe("people");
    expect(findSearchedList("/admin/users/7")).toBeNull();
    expect(findSearchedList("/")).toBeNull();
  });
});

describe("formatListSearchPath", () => {
  it("keeps the list's filters and goes back to its first page", () => {
    expect(
      formatListSearchPath(
        ADMIN_LISTS.users,
        "ana & co",
        new URLSearchParams("query=old&role=ADMIN&page=3"),
      ),
    ).toBe("/admin/users?query=ana+%26+co&role=ADMIN");
  });

  it("takes the search out of the address when there are no words", () => {
    expect(
      formatListSearchPath(ADMIN_LISTS.documents, "", new URLSearchParams("term=lift&page=2")),
    ).toBe("/admin/documents");
  });
});
