import { describe, expect, it } from "vite-plus/test";

import { FieldType } from "../records/enums.ts";
import { DOCUMENT_AUDIT_LOG_TYPE, ZDocumentAuditLogSchema } from "./document-audit-logs.ts";

const fieldInsertedLog = (fieldSecurity?: unknown) => ({
  id: "audit_log_1",
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  envelopeId: "envelope_1",
  type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED,
  data: {
    recipientEmail: "signer@example.com",
    recipientName: "Signer",
    recipientId: 1,
    recipientRole: "SIGNER",
    fieldId: "field_1",
    field: {
      type: FieldType.TEXT,
      data: "Hello",
    },
    fieldSecurity,
  },
});

const completedLog = (confirmedWith: string) => ({
  ...fieldInsertedLog(),
  type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_RECIPIENT_COMPLETED,
  data: {
    recipientEmail: "signer@example.com",
    recipientName: "Signer",
    recipientId: 1,
    recipientRole: "SIGNER",
    // Stored by contracts signed while the sender chose how to authenticate.
    actionAuth: "PASSWORD",
    confirmedWith,
  },
});

describe("ZDocumentAuditLogSchema", () => {
  it("keeps the action auth type a field was signed with", () => {
    const log = ZDocumentAuditLogSchema.parse(fieldInsertedLog({ type: "ACCOUNT" }));

    expect(
      log.type === DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED && log.data.fieldSecurity,
    ).toEqual({
      type: "ACCOUNT",
    });
  });

  it("accepts a field inserted without field security", () => {
    const log = ZDocumentAuditLogSchema.parse(fieldInsertedLog());

    expect(
      log.type === DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_INSERTED && log.data.fieldSecurity,
    ).toBeUndefined();
  });

  it("rejects a field security type that is not an action auth type", () => {
    expect(ZDocumentAuditLogSchema.safeParse(fieldInsertedLog({ type: "NONE" })).success).toBe(
      false,
    );
  });

  it("reads how a signature was confirmed, and refuses an unknown way", () => {
    expect(ZDocumentAuditLogSchema.parse(completedLog("PASSKEY"))).toMatchObject({
      data: {
        actionAuth: ["PASSWORD"],
        confirmedWith: "PASSKEY",
      },
    });
    expect(ZDocumentAuditLogSchema.safeParse(completedLog("EMAIL_CODE")).success).toBe(false);
  });

  it.each(["FREE_SIGNATURE", "NUMBER", "RADIO", "DROPDOWN"])(
    "reads old logs of a %s field, a kind that is gone",
    (field) => {
      const uninserted = {
        ...fieldInsertedLog(),
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELD_UNINSERTED,
        data: {
          field,
          fieldId: "field_1",
        },
      };
      const autoInserted = {
        ...fieldInsertedLog(),
        type: DOCUMENT_AUDIT_LOG_TYPE.DOCUMENT_FIELDS_AUTO_INSERTED,
        data: {
          fields: [
            {
              fieldId: "field_1",
              fieldType: field,
              recipientId: 1,
            },
          ],
        },
      };

      expect(ZDocumentAuditLogSchema.parse(uninserted)).toMatchObject(uninserted);
      expect(ZDocumentAuditLogSchema.parse(autoInserted)).toMatchObject(autoInserted);
    },
  );
});
