import { describe, expect, it } from "vite-plus/test";

import { toDocumentAuditLog } from "./records";

describe("toDocumentAuditLog", () => {
  it("drops an entry whose data does not match its event type", () => {
    expect(
      toDocumentAuditLog({
        id: "log_1",
        envelopeId: "envelope_1",
        type: "DOCUMENT_OPENED",
        data: '{"unexpected":true}',
        name: null,
        email: null,
        userId: null,
        userAgent: null,
        ipAddress: null,
        createdAt: "2026-01-01T10:00:00.000Z",
      }),
    ).toBeNull();
  });
});
