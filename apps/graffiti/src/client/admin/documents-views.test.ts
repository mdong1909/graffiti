import { describe, expect, it } from "vite-plus/test";

import { parseAdminAuditLog } from "./documents-views";

describe("parseAdminAuditLog", () => {
  it("reads an audit log entry back from its JSON text with its date as a Date", () => {
    const auditLog = parseAdminAuditLog(
      JSON.stringify({
        id: "audit_1",
        createdAt: new Date("2026-01-02T03:04:05.000Z"),
        envelopeId: "envelope_1",
        name: "Ada",
        email: "ada@example.com",
        userId: 1,
        userAgent: null,
        ipAddress: "127.0.0.1",
        type: "DOCUMENT_OPENED",
        data: {
          recipientEmail: "ada@example.com",
          recipientName: "Ada",
          recipientId: 1,
          recipientRole: "SIGNER",
          accessAuth: [],
        },
      }),
    );

    expect(auditLog.createdAt).toEqual(new Date("2026-01-02T03:04:05.000Z"));
    expect(auditLog.type).toBe("DOCUMENT_OPENED");
  });

  it("refuses text that is not an audit log entry", () => {
    expect(() =>
      parseAdminAuditLog(
        JSON.stringify({
          id: "audit_1",
          createdAt: "not a date",
        }),
      ),
    ).toThrow();
  });
});
