import { describe, expect, it } from "vite-plus/test";

import { DOCUMENT_AUDIT_LOG_TYPE, ZDocumentAuditLogSchema } from "./document-audit-logs.ts";

const completedLog = (confirmedWith?: string) => ({
  id: "audit_log_1",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  envelopeId: "envelope_1",
  type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED,
  data: {
    recipientEmail: "signer@example.com",
    recipientName: "Signer",
    recipientId: 1,
    recipientRole: "SIGNER",
    confirmedWith,
  },
});

describe("ZDocumentAuditLogSchema", () => {
  it("reads how a signature was confirmed, and refuses an unknown way", () => {
    expect(ZDocumentAuditLogSchema.parse(completedLog("PASSKEY"))).toMatchObject({
      data: {
        confirmedWith: "PASSKEY",
      },
    });
    expect(ZDocumentAuditLogSchema.safeParse(completedLog("EMAIL_CODE")).success).toBe(false);
  });

  it("reads a signature by link, which nobody confirmed", () => {
    expect(ZDocumentAuditLogSchema.safeParse(completedLog()).success).toBe(true);
  });
});
