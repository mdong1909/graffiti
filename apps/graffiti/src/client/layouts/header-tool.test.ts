import { describe, expect, it } from "vite-plus/test";

import { getHeaderTool } from "./header-tool";

const headerFor = (path: string) => {
  const tool = getHeaderTool(path);

  return tool && { name: tool.name(), back: tool.back };
};

describe("getHeaderTool", () => {
  it("has no way back on a tool's home", () => {
    expect(headerFor("/")).toEqual({ name: "Home", back: false });
    expect(headerFor("/files")).toEqual({ name: "Files", back: false });
  });

  it("has no way back on either side of the settings switch", () => {
    expect(headerFor("/settings")).toEqual({ name: "Settings", back: false });
    expect(headerFor("/settings/estate")).toEqual({ name: "Settings", back: false });
  });

  it("leads back from a page opened from the settings", () => {
    expect(headerFor("/settings/security/sessions")).toEqual({ name: "Settings", back: true });
  });

  it("is null for the editor, which has its own header, and for a page of no tool", () => {
    expect(getHeaderTool("/files/file_1/edit")).toBeNull();
    expect(getHeaderTool("/sign/token")).toBeNull();
  });
});
