import { describe, expect, it } from "vite-plus/test";

import { isSidebarExpanded, readColorMode } from "./cookies";

describe("readColorMode", () => {
  it("reads a known theme from among other cookies", () => {
    expect(readColorMode("a=1; theme=dark; b=2")).toBe("dark");
  });

  it("ignores an unknown theme value", () => {
    expect(readColorMode("theme=purple")).toBe("auto");
  });

  it("treats a malformed percent-encoded value as absent", () => {
    expect(readColorMode("theme=%")).toBe("auto");
  });
});

describe("isSidebarExpanded", () => {
  it("is open until the person collapses it", () => {
    expect(isSidebarExpanded(null)).toBe(true);
    expect(isSidebarExpanded("theme=dark; sidebar-expanded=1")).toBe(true);
    expect(isSidebarExpanded("theme=dark; sidebar-expanded=0")).toBe(false);
  });
});
