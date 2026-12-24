import { describe, expect, it } from "vite-plus/test";

import { RecipientRole } from "../records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE } from "../types/document-audit-logs.ts";
import { parseDocumentAuditLogData } from "./document-audit-logs.ts";
import { describeRecordedRole } from "./recorded-recipient-role.ts";

const acted = (
  recipientId: number,
  recipientRole: string,
  type:
    | typeof DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED
    | typeof DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_REJECTED = DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED,
) =>
  parseDocumentAuditLogData({
    id: `log-${recipientId}`,
    envelopeId: "envelope",
    createdAt: new Date("2026-12-01"),
    name: null,
    email: null,
    userId: null,
    userAgent: null,
    ipAddress: null,
    type,
    data: {
      recipientId,
      recipientRole,
      recipientEmail: "a@example.com",
      recipientName: "A",
      reason: "No",
    },
  });

describe("describeRecordedRole", () => {
  it("names someone by the removed role they acted in, not the one they were moved to", () => {
    expect(
      describeRecordedRole({ id: 1, role: RecipientRole.SIGNER }, [acted(1, "APPROVER")]),
    ).toEqual({ roleName: "Approver", signingReason: "I am an approver of this document" });
    expect(
      describeRecordedRole({ id: 1, role: RecipientRole.SIGNER }, [acted(1, "VIEWER")]),
    ).toEqual({ roleName: "Viewer", signingReason: "I am a viewer of this document" });
    expect(
      describeRecordedRole({ id: 1, role: RecipientRole.SIGNER }, [
        acted(1, "ASSISTANT", DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_REJECTED),
      ]),
    ).toEqual({ roleName: "Assistant", signingReason: "I am an assistant of this document" });
  });

  it("uses the current role for someone who acted in it or hasn't acted", () => {
    const signer = {
      roleName: "Signer",
      signingReason: "I am a signer of this document",
    };

    expect(
      describeRecordedRole({ id: 1, role: RecipientRole.SIGNER }, [
        acted(2, "APPROVER"),
        acted(1, "SIGNER"),
      ]),
    ).toEqual(signer);
    expect(
      describeRecordedRole({ id: 1, role: RecipientRole.SIGNER }, [acted(2, "APPROVER")]),
    ).toEqual(signer);
  });
});
