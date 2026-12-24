import type { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import { getDocumentActions } from "./document-actions";

const actionsAt = (status: DocumentStatus, { canManage = false } = {}) =>
  getDocumentActions({ status, canManage });

describe("getDocumentActions", () => {
  it("lets only an admin or agent edit or delete a draft", () => {
    expect(actionsAt("DRAFT", { canManage: true })).toEqual([
      "edit",
      "download",
      "duplicate",
      "delete",
    ]);
    expect(actionsAt("DRAFT")).toEqual(["download"]);
  });

  it("keeps the sender's actions on a pending document from everyone else", () => {
    expect(actionsAt("PENDING", { canManage: true })).toEqual([
      "resend",
      "links",
      "setup",
      "download",
      "duplicate",
      "cancel",
    ]);
    expect(actionsAt("PENDING")).toEqual(["download"]);
  });

  it("offers a completed document for download, and a copy to whoever can send", () => {
    expect(actionsAt("COMPLETED", { canManage: true })).toEqual(["download", "duplicate"]);
    expect(actionsAt("COMPLETED")).toEqual(["download"]);
  });

  it("offers only a copy once rejected or cancelled, to whoever can send", () => {
    expect(actionsAt("REJECTED", { canManage: true })).toEqual(["duplicate"]);
    expect(actionsAt("CANCELLED", { canManage: true })).toEqual(["duplicate"]);
    expect(actionsAt("REJECTED")).toEqual([]);
  });
});
