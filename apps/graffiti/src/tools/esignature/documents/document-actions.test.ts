import type { DocumentStatus } from "@graffiti/shared/records/enums.ts";
import { describe, expect, it } from "vite-plus/test";

import { getDocumentActions } from "./document-actions";

const actionsAt = (status: DocumentStatus, { canManage = false } = {}) =>
  getDocumentActions({ status, canManage });

describe("getDocumentActions", () => {
  it("lets only an admin or agent edit or delete a draft", () => {
    expect(actionsAt("DRAFT", { canManage: true })).toEqual(["edit", "download", "delete"]);
    expect(actionsAt("DRAFT")).toEqual(["download"]);
  });

  it("keeps the sender's actions on a pending document from everyone else", () => {
    expect(actionsAt("PENDING", { canManage: true })).toEqual([
      "resend",
      "links",
      "setup",
      "download",
      "cancel",
    ]);
    expect(actionsAt("PENDING")).toEqual(["download"]);
  });

  it("offers only download once completed, whoever asks", () => {
    expect(actionsAt("COMPLETED", { canManage: true })).toEqual(["download"]);
  });

  it("offers nothing once rejected or cancelled, whoever asks", () => {
    expect(actionsAt("REJECTED", { canManage: true })).toEqual([]);
    expect(actionsAt("CANCELLED", { canManage: true })).toEqual([]);
  });
});
