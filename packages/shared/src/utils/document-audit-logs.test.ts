import { describe, expect, it } from "vite-plus/test";

import type { DocumentAuditLog } from "../records/rows.ts";
import {
  formatDocumentAuditLogAction,
  getAuditLogFileHash,
  parseDocumentAuditLogData,
} from "./document-audit-logs.ts";

const SHA_256 = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

const log = (type: string, data: DocumentAuditLog["data"]) =>
  parseDocumentAuditLogData({
    id: "log",
    envelopeId: "envelope",
    createdAt: new Date("2026-12-25T00:00:00Z"),
    type,
    data,
    name: "Ana Example",
    email: "ana@example.com",
    userId: null,
    userAgent: null,
    ipAddress: null,
  });

const signed = (extra: object) =>
  log("DOCUMENT_RECIPIENT_COMPLETED", {
    recipientId: 1,
    recipientEmail: "ana@example.com",
    recipientName: "Ana Example",
    recipientRole: "SIGNER",
    ...extra,
  });

describe("formatDocumentAuditLogAction", () => {
  it("says which signature disclosure a signer agreed to, how they confirmed, and nothing for one who signed before it was kept", () => {
    expect(
      formatDocumentAuditLogAction(
        signed({ agreedDisclosure: "2026-12-25", confirmedWith: "PASSWORD" }),
      ).description,
    ).toBe(
      "Ana Example signed the document and agreed to the signature disclosure of 2026-12-25, confirmed with their password",
    );
    expect(
      formatDocumentAuditLogAction(signed({ confirmedWith: "PASSKEY", confirmedAtSignIn: true }))
        .description,
    ).toBe("Ana Example signed the document, confirmed with their passkey when signing in");
    expect(formatDocumentAuditLogAction(signed({})).description).toBe(
      "Ana Example signed the document",
    );
  });
});

describe("getAuditLogFileHash", () => {
  it("gives the hash of the file an event is about, and null for an event from before there were hashes", () => {
    expect(getAuditLogFileHash(log("DOCUMENT_CREATED", { title: "Lift", sha256: SHA_256 }))).toBe(
      SHA_256,
    );
    expect(getAuditLogFileHash(log("DOCUMENT_CREATED", { title: "Lift" }))).toBeNull();
    expect(getAuditLogFileHash(signed({}))).toBeNull();
  });
});
